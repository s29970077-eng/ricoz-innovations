process.env.JWT_SECRET = "harvestiq-booking-routes-test-secret";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const User = require("../models/User");
const Booking = require("../models/Booking");
const Service = require("../models/Service");
const Farmer = require("../models/Farmer");
const ProcessingJob = require("../models/ProcessingJob");
const router = require("../routes/bookingRoutes");

function makeAdmin() {
  return {
    _id: new mongoose.Types.ObjectId(),
    name: "Test Admin",
    email: "admin@example.com",
    role: "admin",
    isActive: true,
    assignedModules: [],
    permissions: {}
  };
}

function authHeaders(admin) {
  const token = jwt.sign(
    { id: String(admin._id), role: "admin" },
    process.env.JWT_SECRET
  );

  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json"
  };
}

async function startServer(t) {
  const app = express();
  app.use(express.json());
  app.use("/api/bookings", router);

  const server = app.listen(0);
  await new Promise(resolve => server.once("listening", resolve));

  t.after(() => new Promise(resolve => server.close(resolve)));

  return `http://127.0.0.1:${server.address().port}`;
}

function mockAdmin(t, admin) {
  t.mock.method(User, "findById", async id => {
    assert.equal(String(id), String(admin._id));
    return admin;
  });
}

test("booking deletion is blocked when processing jobs are linked", async t => {
  const admin = makeAdmin();
  const bookingId = new mongoose.Types.ObjectId();

  mockAdmin(t, admin);

  t.mock.method(ProcessingJob, "exists", async filter => {
    assert.equal(String(filter.booking), String(bookingId));
    return { _id: new mongoose.Types.ObjectId() };
  });

  const deleteMock = t.mock.method(
    Booking,
    "findByIdAndDelete",
    async () => {
      throw new Error("Booking must not be deleted");
    }
  );

  const baseUrl = await startServer(t);

  const response = await fetch(`${baseUrl}/api/bookings/${bookingId}`, {
    method: "DELETE",
    headers: authHeaders(admin)
  });

  const body = await response.json();

  assert.equal(response.status, 409);
  assert.equal(body.success, false);
  assert.match(body.message, /linked processing jobs/i);
  assert.equal(deleteMock.mock.callCount(), 0);
});

test("booking deletion is allowed when no processing jobs are linked", async t => {
  const admin = makeAdmin();
  const bookingId = new mongoose.Types.ObjectId();

  mockAdmin(t, admin);

  t.mock.method(ProcessingJob, "exists", async () => null);

  t.mock.method(Booking, "findByIdAndDelete", async id => {
    assert.equal(String(id), String(bookingId));
    return { _id: bookingId };
  });

  const baseUrl = await startServer(t);

  const response = await fetch(`${baseUrl}/api/bookings/${bookingId}`, {
    method: "DELETE",
    headers: authHeaders(admin)
  });

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.message, "Booking deleted successfully");
});

test("booking update rejects zero quantity", async t => {
  const admin = makeAdmin();
  const bookingId = new mongoose.Types.ObjectId();

  mockAdmin(t, admin);

  const updateMock = t.mock.method(
    Booking,
    "findByIdAndUpdate",
    async () => {
      throw new Error("Invalid update must not reach database");
    }
  );

  const baseUrl = await startServer(t);

  const response = await fetch(`${baseUrl}/api/bookings/${bookingId}`, {
    method: "PUT",
    headers: authHeaders(admin),
    body: JSON.stringify({ quantity: 0 })
  });

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.match(body.message, /greater than zero/i);
  assert.equal(updateMock.mock.callCount(), 0);
});

test("booking update rejects an unsupported status", async t => {
  const admin = makeAdmin();
  const bookingId = new mongoose.Types.ObjectId();

  mockAdmin(t, admin);

  const updateMock = t.mock.method(
    Booking,
    "findByIdAndUpdate",
    async () => {
      throw new Error("Invalid status must not reach database");
    }
  );

  const baseUrl = await startServer(t);

  const response = await fetch(`${baseUrl}/api/bookings/${bookingId}`, {
    method: "PUT",
    headers: authHeaders(admin),
    body: JSON.stringify({ status: "Processing" })
  });

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.match(body.message, /invalid booking status/i);
  assert.equal(updateMock.mock.callCount(), 0);
});

test("booking update rejects an invalid booking ID", async t => {
  const admin = makeAdmin();

  mockAdmin(t, admin);

  const baseUrl = await startServer(t);

  const response = await fetch(`${baseUrl}/api/bookings/invalid-id`, {
    method: "PUT",
    headers: authHeaders(admin),
    body: JSON.stringify({ quantity: 10 })
  });

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.match(body.message, /invalid booking id/i);
});

test("booking processing details cannot change after processing jobs are linked", async t => {
  const admin = makeAdmin();
  const bookingId = new mongoose.Types.ObjectId();

  mockAdmin(t, admin);

  t.mock.method(Booking, "findById", async id => {
    assert.equal(String(id), String(bookingId));
    return { _id: bookingId, customerId: null };
  });

  t.mock.method(ProcessingJob, "exists", async filter => {
    assert.equal(String(filter.booking), String(bookingId));
    return { _id: new mongoose.Types.ObjectId() };
  });

  const updateMock = t.mock.method(
    Booking,
    "findByIdAndUpdate",
    async () => {
      throw new Error("Linked booking must not be updated");
    }
  );

  const baseUrl = await startServer(t);

  const response = await fetch(`${baseUrl}/api/bookings/${bookingId}`, {
    method: "PUT",
    headers: authHeaders(admin),
    body: JSON.stringify({ quantity: 25 })
  });

  const body = await response.json();

  assert.equal(response.status, 409);
  assert.equal(body.success, false);
  assert.match(body.message, /linked processing jobs/i);
  assert.equal(updateMock.mock.callCount(), 0);
});

test("unrelated booking details can change when processing jobs are linked", async t => {
  const admin = makeAdmin();
  const bookingId = new mongoose.Types.ObjectId();

  mockAdmin(t, admin);
t.mock.method(Booking, "findById", async () => ({
  _id: bookingId
}));
  const updateMock = t.mock.method(
    Booking,
    "findByIdAndUpdate",
    async (id, updates, options) => {
      assert.equal(String(id), String(bookingId));
      assert.deepEqual(updates, { village: "Updated Village" });
      assert.equal(options.new, true);
      assert.equal(options.runValidators, true);

      return {
        _id: bookingId,
        village: "Updated Village"
      };
    }
  );

  const baseUrl = await startServer(t);

  const response = await fetch(`${baseUrl}/api/bookings/${bookingId}`, {
    method: "PUT",
    headers: authHeaders(admin),
    body: JSON.stringify({ village: "Updated Village" })
  });

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.booking.village, "Updated Village");
  assert.equal(updateMock.mock.callCount(), 1);
});


// Admin/staff booking creation must use the active service catalogue.
test("admin booking creation uses active service catalogue and ignores client pricing", async t => {
  const admin = makeAdmin();
  const farmerId = new mongoose.Types.ObjectId();

  mockAdmin(t, admin);

  t.mock.method(Service, "findOne", query => {
    assert.deepEqual(query, { name: "Cleaning" });
    return {
      collation: async options => {
        assert.deepEqual(options, { locale: "en", strength: 2 });
        return {
          name: "Cleaning",
          unit: "quintal",
          rate: 25,
          status: "Active"
        };
      }
    };
  });

  t.mock.method(Farmer, "findById", id => {
    assert.equal(String(id), String(farmerId));
    return {
      select: async fields => {
        assert.equal(fields, "_id");
        return { _id: farmerId };
      }
    };
  });

  let createdData;
  t.mock.method(Booking, "create", async data => {
    createdData = data;
    return data;
  });

  const baseUrl = await startServer(t);
  const response = await fetch(`${baseUrl}/api/bookings`, {
    method: "POST",
    headers: authHeaders(admin),
    body: JSON.stringify({
      farmer: "Test Farmer",
      farmerId: String(farmerId),
      service: "Cleaning",
      quantity: 5,
      quantityUnit: "batch",
      rate: 999999,
      village: "Test Village",
      date: "2026-12-28"
    })
  });

  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.success, true);
  assert.equal(createdData.service, "Cleaning");
  assert.equal(createdData.quantityUnit, "quintal");
  assert.equal(createdData.quantity, 5);
  assert.equal(Object.hasOwn(createdData, "rate"), false);
  assert.equal(Object.hasOwn(createdData, "amount"), false);
});

test("admin booking creation rejects inactive services", async t => {
  const admin = makeAdmin();
  mockAdmin(t, admin);

  t.mock.method(Service, "findOne", () => ({
    collation: async () => ({
      name: "Cleaning",
      unit: "kg",
      status: "Inactive"
    })
  }));

  const farmerMock = t.mock.method(Farmer, "findById", async () => {
    throw new Error("Farmer lookup must not happen for inactive services");
  });

  const bookingMock = t.mock.method(Booking, "create", async () => {
    throw new Error("Inactive service booking must not be created");
  });

  const baseUrl = await startServer(t);
  const response = await fetch(`${baseUrl}/api/bookings`, {
    method: "POST",
    headers: authHeaders(admin),
    body: JSON.stringify({
      farmer: "Test Farmer",
      farmerId: String(new mongoose.Types.ObjectId()),
      service: "Cleaning",
      quantity: 5,
      village: "Test Village",
      date: "2026-12-28"
    })
  });

  const body = await response.json();

  assert.equal(response.status, 409);
  assert.equal(body.success, false);
  assert.match(body.message, /not currently available/i);
  assert.equal(farmerMock.mock.callCount(), 0);
  assert.equal(bookingMock.mock.callCount(), 0);
});
