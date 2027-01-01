process.env.JWT_SECRET = "harvestiq-customer-razorpay-test-secret";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const User = require("../models/User");
const Booking = require("../models/Booking");
const Payment = require("../models/Payment");
const razorpayGateway = require("../razorpayGateway");
const invoiceService = require("../invoiceService");
const notificationService = require("../notificationService");
const Notification = require("../models/Notification");
const NotificationPreference = require("../models/NotificationPreference");
const router = require("../routes/customerRoutes");

function makeCustomer() {
  return {
    _id: new mongoose.Types.ObjectId(),
    name: "Test Customer",
    email: "customer@example.com",
    role: "customer",
    isActive: true
  };
}

function makeBooking(customerId, overrides = {}) {
  return {
    _id: new mongoose.Types.ObjectId(),
    customerId,
    bookingId: "BK-TEST-1001",
    farmer: "Test Farmer",
    totalAmount: 500,
    pricePerUnit: 100,
    priceUnit: "kg",
    currency: "INR",
    paymentStatus: "Pending",
    status: "Pending",
    ...overrides
  };
}

async function startRequest(t, customer, path, body) {
  t.mock.method(User, "findById", async id => {
    assert.equal(String(id), String(customer._id));
    return customer;
  });

  const app = express();
  app.use(express.json());
  app.use("/api/customer", router);

  const server = app.listen(0);
  await new Promise(resolve => server.once("listening", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));

  const token = jwt.sign(
    { id: String(customer._id), role: "customer" },
    process.env.JWT_SECRET
  );

  const response = await fetch(
    `http://127.0.0.1:${server.address().port}${path}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    }
  );

  return {
    response,
    body: await response.json()
  };
}

const orderPath = "/api/customer/payments/razorpay/order";

// =====================================
// BOOKING OWNERSHIP
// =====================================

test("Razorpay order rejects a booking not found for this customer", async t => {
  const customer = makeCustomer();
  const bookingId = new mongoose.Types.ObjectId();

  t.mock.method(Booking, "findOne", async filter => {
    assert.equal(String(filter._id), String(bookingId));
    assert.equal(String(filter.customerId), String(customer._id));
    return null;
  });

  const { response, body } = await startRequest(
    t,
    customer,
    orderPath,
    { bookingId: String(bookingId) }
  );

  assert.equal(response.status, 404);
  assert.match(body.message, /booking not found/i);
});

// =====================================
// APPROVED PRICE VALIDATION
// =====================================

test("Razorpay order rejects booking without approved price snapshot", async t => {
  const customer = makeCustomer();
  const booking = makeBooking(customer._id, {
    totalAmount: null,
    pricePerUnit: null,
    priceUnit: null
  });

  t.mock.method(Booking, "findOne", async () => booking);

  const paymentLookup = t.mock.method(Payment, "findOne", async () => {
    throw new Error("Payment lookup must not happen for invalid pricing");
  });

  const { response, body } = await startRequest(
    t,
    customer,
    orderPath,
    { bookingId: String(booking._id) }
  );

  assert.equal(response.status, 400);
  assert.match(body.message, /approved pricing/i);
  assert.equal(paymentLookup.mock.calls.length, 0);
});

// =====================================
// GATEWAY CONFIGURATION
// =====================================

test("Razorpay order returns 503 when gateway credentials are unavailable", async t => {
  const customer = makeCustomer();
  const booking = makeBooking(customer._id);

  t.mock.method(Booking, "findOne", async () => booking);
  t.mock.method(Payment, "findOne", async () => null);
  t.mock.method(razorpayGateway, "getRazorpayClient", () => null);
  t.mock.method(razorpayGateway, "getRazorpayKeyId", () => "");

  const paymentCreate = t.mock.method(Payment, "create", async () => {
    throw new Error("Payment record must not be created");
  });

  const { response, body } = await startRequest(
    t,
    customer,
    orderPath,
    { bookingId: String(booking._id) }
  );

  assert.equal(response.status, 503);
  assert.match(body.message, /not configured/i);
  assert.equal(paymentCreate.mock.calls.length, 0);
});

// =====================================
// SUCCESSFUL MOCKED ORDER CREATION
// =====================================

test("Razorpay order uses saved booking amount and creates pending payment", async t => {
  const customer = makeCustomer();
  const booking = makeBooking(customer._id);
  let savedPayment;

  t.mock.method(Booking, "findOne", async filter => {
    assert.equal(String(filter._id), String(booking._id));
    assert.equal(String(filter.customerId), String(customer._id));
    return booking;
  });

  t.mock.method(Payment, "findOne", async () => null);

  t.mock.method(razorpayGateway, "getRazorpayKeyId", () => "rzp_test_public");

  t.mock.method(razorpayGateway, "getRazorpayClient", () => ({
    orders: {
      create: async orderData => {
        assert.equal(orderData.amount, 50000);
        assert.equal(orderData.currency, "INR");
        assert.equal(orderData.notes.bookingId, String(booking._id));

        return {
          id: "order_test_123",
          amount: 50000,
          currency: "INR"
        };
      }
    }
  }));

  t.mock.method(Payment, "create", async data => {
    savedPayment = data;
    return {
      _id: new mongoose.Types.ObjectId(),
      ...data
    };
  });

  const { response, body } = await startRequest(
    t,
    customer,
    orderPath,
    {
      bookingId: String(booking._id),
      amount: 1
    }
  );

  assert.equal(response.status, 201);
  assert.equal(body.success, true);
  assert.equal(body.keyId, "rzp_test_public");
  assert.equal(body.order.id, "order_test_123");
  assert.equal(body.order.amount, 50000);
  assert.equal(savedPayment.amount, 500);
  assert.equal(savedPayment.gateway, "Razorpay");
  assert.equal(savedPayment.gatewayOrderId, "order_test_123");
  assert.equal(savedPayment.status, "Pending");
  assert.equal(savedPayment.gatewaySignatureVerified, false);
  assert.equal(String(savedPayment.customer), String(customer._id));
  assert.equal(String(savedPayment.booking), String(booking._id));
});

// =====================================
// RAZORPAY PAYMENT VERIFICATION
// =====================================

const verifyPath = "/api/customer/payments/razorpay/verify";

function makePayment(customer, booking, overrides = {}) {
  return {
    _id: new mongoose.Types.ObjectId(),
    gateway: "Razorpay",
    gatewayOrderId: "order_test_verify_123",
    gatewayPaymentId: "",
    gatewaySignatureVerified: false,
    booking: booking._id,
    customer: customer._id,
    amount: 500,
    currency: "INR",
    status: "Pending",
    ...overrides
  };
}

function makeVerifyBody() {
  return {
    razorpay_order_id: "order_test_verify_123",
    razorpay_payment_id: "pay_test_verify_123",
    razorpay_signature: "a".repeat(64)
  };
}

test("Razorpay verification rejects an invalid signature without fetching gateway payment", async t => {
  const customer = makeCustomer();
  const booking = makeBooking(customer._id);
  const payment = makePayment(customer, booking);

  t.mock.method(Payment, "findOne", async () => payment);
  t.mock.method(razorpayGateway, "getRazorpayClient", () => ({
    payments: {
      fetch: async () => {
        throw new Error("Gateway payment must not be fetched");
      }
    }
  }));

  t.mock.method(
    razorpayGateway,
    "verifyPaymentSignature",
    () => false
  );

  const { response, body } = await startRequest(
    t,
    customer,
    verifyPath,
    makeVerifyBody()
  );

  assert.equal(response.status, 400);
  assert.match(body.message, /signature verification failed/i);
});

test("Razorpay verification rejects a payment that is not captured", async t => {
  const customer = makeCustomer();
  const booking = makeBooking(customer._id);
  const payment = makePayment(customer, booking);

  t.mock.method(Payment, "findOne", async () => payment);

  t.mock.method(razorpayGateway, "getRazorpayClient", () => ({
    payments: {
      fetch: async () => ({
        id: "pay_test_verify_123",
        order_id: "order_test_verify_123",
        amount: 50000,
        currency: "INR",
        status: "authorized"
      })
    }
  }));

  t.mock.method(
    razorpayGateway,
    "verifyPaymentSignature",
    () => true
  );

  const paymentUpdate = t.mock.method(
    Payment,
    "findOneAndUpdate",
    async () => {
      throw new Error("Uncaptured payment must not be completed");
    }
  );

  const { response, body } = await startRequest(
    t,
    customer,
    verifyPath,
    makeVerifyBody()
  );

  assert.equal(response.status, 409);
  assert.match(body.message, /not been captured/i);
  assert.equal(paymentUpdate.mock.calls.length, 0);
});

test("Razorpay verification completes captured payment and updates booking", async t => {
  const customer = makeCustomer();
  const booking = makeBooking(customer._id);
  const payment = makePayment(customer, booking);

  const completedPayment = {
    ...payment,
    status: "Completed",
    gatewayPaymentId: "pay_test_verify_123",
    gatewaySignatureVerified: true,
    transactionId: "pay_test_verify_123"
  };

  const paidBooking = {
    ...booking,
    paymentStatus: "Paid"
  };

  t.mock.method(Payment, "findOne", async () => payment);

  t.mock.method(razorpayGateway, "getRazorpayClient", () => ({
    payments: {
      fetch: async id => {
        assert.equal(id, "pay_test_verify_123");
        return {
          id: "pay_test_verify_123",
          order_id: "order_test_verify_123",
          amount: 50000,
          currency: "INR",
          status: "captured",
          created_at: 1798710000
        };
      }
    }
  }));

  t.mock.method(
    razorpayGateway,
    "verifyPaymentSignature",
    () => true
  );

  t.mock.method(Booking, "findOne", async filter => {
    assert.equal(String(filter._id), String(booking._id));
    assert.equal(String(filter.customerId), String(customer._id));
    return booking;
  });

  const paymentUpdate = t.mock.method(
    Payment,
    "findOneAndUpdate",
    async filter => {
      assert.equal(filter.status, "Pending");
      return completedPayment;
    }
  );

  const bookingUpdate = t.mock.method(
    Booking,
    "findOneAndUpdate",
    async filter => {
      assert.equal(String(filter._id), String(booking._id));
      return paidBooking;
    }
  );

  const invoiceSync = t.mock.method(
    invoiceService,
    "syncInvoiceForPayment",
    async () => ({ success: true })
  );

  t.mock.method(NotificationPreference, "findOne", () => ({
    lean: async () => null
  }));

  const notification = t.mock.method(
    Notification,
    "create",
    async data => ({ _id: new mongoose.Types.ObjectId(), ...data })
  );

  const { response, body } = await startRequest(
    t,
    customer,
    verifyPath,
    makeVerifyBody()
  );

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.payment.status, "Completed");
  assert.equal(body.booking.paymentStatus, "Paid");

  assert.equal(paymentUpdate.mock.calls.length, 1);
  assert.equal(bookingUpdate.mock.calls.length, 1);
  assert.equal(invoiceSync.mock.calls.length, 1);
  assert.equal(notification.mock.calls.length, 1);
  assert.equal(notification.mock.calls[0].arguments[0].type, "payment");

  assert.equal(
    invoiceSync.mock.calls[0].arguments[0],
    completedPayment
  );
});


