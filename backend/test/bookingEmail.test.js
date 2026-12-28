
process.env.JWT_SECRET = "harvestiq-booking-test-secret";
process.env.EMAIL_USER = "test@harvestiq.example";
process.env.EMAIL_APP_PASSWORD = "test-password";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const nodemailer = require("nodemailer");

const User = require("../models/User");
const Booking = require("../models/Booking");
const Service = require("../models/Service");

const router = require("../routes/bookingRoutes");

const customer = {
  _id: "customer-test-id",
  name: "Test Customer",
  email: "customer@example.com",
  role: "customer",
  isActive: true,
  toString() {
    return this._id;
  }
};

const idempotencyKey = "123e4567-e89b-42d3-a456-426614174000";

const booking = {
  bookingId: "BK-EMAIL-TEST-001",
  customerId: customer._id,
  idempotencyKey,
  farmer: customer.name,
  farmerId: customer._id,
  service: "Cold Press Oil Extraction",
  quantity: 6,
  quantityUnit: "kg",
  crop: "Groundnut",
  village: "Test Village",
  date: "2026-12-27",
  status: "Pending"
};

const farmLocation = {
  farmName: "Test Farm",
  state: "Karnataka",
  district: "Bengaluru Urban",
  village: "Test Village",
  pinCode: "560001",
  address: "Test Farm Address",
  landmark: "Near Test Market"
};

async function startServer(t) {
  const app = express();
  app.use(express.json());
  app.use("/api/bookings", router);

  const server = app.listen(0);

  await new Promise(resolve => server.once("listening", resolve));

  t.after(() => new Promise(resolve => server.close(resolve)));

  return `http://127.0.0.1:${server.address().port}`;
}

function authToken() {
  return jwt.sign(
    { id: customer._id, role: "customer" },
    process.env.JWT_SECRET,
    { expiresIn: "5m" }
  );
}

function mockCommonDependencies(t, emailBehavior) {
  t.mock.method(User, "findById", async () => customer);

  t.mock.method(Service, "findOne", () => ({
    collation: async () => ({
      name: "Cold Press Oil Extraction",
      status: "Active",
      unit: "kg"
    })
  }));

  const sentEmails = [];

  t.mock.method(nodemailer, "createTransport", () => ({
    sendMail: async message => {
      sentEmails.push(message);

      if (emailBehavior === "fail") {
        throw new Error("Simulated SMTP failure");
      }

      return {
        messageId: "test-message-id",
        accepted: [message.to],
        rejected: []
      };
    }
  }));

  return sentEmails;
}

async function submitBooking(baseUrl) {
  return fetch(`${baseUrl}/api/bookings/customer`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${authToken()}`,
      "Idempotency-Key": idempotencyKey
    },
    body: JSON.stringify({
      service: booking.service,
      quantity: booking.quantity,
      crop: booking.crop,
      village: booking.village,
      date: booking.date,
      paymentMethod: "Cash on Delivery",
      farmLocation: {
        ...farmLocation
      }
    })
  });
}

test("customer booking sends one confirmation email with booking details", async t => {
  const sentEmails = mockCommonDependencies(t, "success");

  t.mock.method(Booking, "findOne", async () => null);
  t.mock.method(Booking, "create", async () => booking);

  const baseUrl = await startServer(t);
  const response = await submitBooking(baseUrl);
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.success, true);
  assert.equal(body.duplicate, false);
  assert.equal(sentEmails.length, 1);

  const email = sentEmails[0];

  assert.equal(email.to, customer.email);
  assert.match(email.subject, /BK-EMAIL-TEST-001/);
  assert.match(email.text, /Cold Press Oil Extraction/);
  assert.match(email.text, /6 kg/);
  assert.match(email.text, /Test Village/);
  assert.match(email.text, /2026-12-27/);
  assert.match(email.text, /Pending/);
});

test("booking remains successful when confirmation email delivery fails", async t => {
  const sentEmails = mockCommonDependencies(t, "fail");

  t.mock.method(Booking, "findOne", async () => null);
  t.mock.method(Booking, "create", async () => booking);

  const baseUrl = await startServer(t);
  const response = await submitBooking(baseUrl);
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.success, true);
  assert.equal(body.booking.bookingId, booking.bookingId);
  assert.equal(sentEmails.length, 1);
});

test("duplicate booking retry does not create another booking or send another email", async t => {
  const sentEmails = mockCommonDependencies(t, "success");

  t.mock.method(Booking, "findOne", async () => booking);

  const createMock = t.mock.method(
    Booking,
    "create",
    async () => booking
  );

  const baseUrl = await startServer(t);
  const response = await submitBooking(baseUrl);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.duplicate, true);
  assert.equal(createMock.mock.callCount(), 0);
  assert.equal(sentEmails.length, 0);
});
