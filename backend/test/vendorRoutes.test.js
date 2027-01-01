process.env.JWT_SECRET = "harvestiq-vendor-route-test-secret";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const User = require("../models/User");
const Booking = require("../models/Booking");
const router = require("../routes/vendorRoutes");

function makeVendor(overrides = {}) {
  return {
    _id: new mongoose.Types.ObjectId(),
    name: "Test Vendor",
    email: "vendor@example.com",
    role: "vendor",
    vendorApprovalStatus: "approved",
    isActive: true,
    createdAt: new Date("2026-12-28T10:00:00Z"),
    ...overrides
  };
}

function authHeaders(user) {
  const token = jwt.sign(
    { id: String(user._id), role: user.role },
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
  app.use("/api/vendor", router);

  const server = app.listen(0);
  await new Promise(resolve => server.once("listening", resolve));

  t.after(() => new Promise(resolve => server.close(resolve)));

  return `http://127.0.0.1:${server.address().port}`;
}

function mockVendor(t, vendor) {
  t.mock.method(User, "findById", async id => {
    assert.equal(String(id), String(vendor._id));
    return vendor;
  });
}

test("vendor profile returns only the authenticated vendor profile", async t => {
  const vendor = makeVendor();
  mockVendor(t, vendor);

  const baseUrl = await startServer(t);
  const response = await fetch(`${baseUrl}/api/vendor/profile`, {
    headers: authHeaders(vendor)
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(String(body.vendor.id), String(vendor._id));
  assert.equal(body.vendor.name, vendor.name);
  assert.equal(body.vendor.email, vendor.email);
  assert.equal(body.vendor.approvalStatus, "approved");
  assert.equal(body.vendor.isActive, true);
  assert.equal(body.vendor.password, undefined);
});

test("vendor bookings query is restricted to the authenticated vendor", async t => {
  const vendor = makeVendor();
  const booking = {
    _id: new mongoose.Types.ObjectId(),
    vendorId: vendor._id,
    bookingId: "BK-VENDOR-001"
  };

  mockVendor(t, vendor);

  let receivedQuery;

  t.mock.method(Booking, "find", query => {
    receivedQuery = query;
    return {
      sort: async sort => {
        assert.deepEqual(sort, { createdAt: -1 });
        return [booking];
      }
    };
  });

  const baseUrl = await startServer(t);
  const response = await fetch(`${baseUrl}/api/vendor/bookings`, {
    headers: authHeaders(vendor)
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.count, 1);
  assert.deepEqual(receivedQuery, { vendorId: vendor._id });
});

test("vendor cannot view another vendor's assigned booking", async t => {
  const vendor = makeVendor();

  mockVendor(t, vendor);

  const bookingId = new mongoose.Types.ObjectId();

  t.mock.method(Booking, "findOne", async query => {
    assert.equal(String(query._id), String(bookingId));
    assert.equal(String(query.vendorId), String(vendor._id));
    return null;
  });

  const baseUrl = await startServer(t);
  const response = await fetch(
    `${baseUrl}/api/vendor/bookings/${bookingId}`,
    { headers: authHeaders(vendor) }
  );

  assert.equal(response.status, 404);
});

test("vendor booking detail rejects invalid booking ID", async t => {
  const vendor = makeVendor();
  mockVendor(t, vendor);

  const baseUrl = await startServer(t);
  const response = await fetch(
    `${baseUrl}/api/vendor/bookings/invalid-id`,
    { headers: authHeaders(vendor) }
  );

  assert.equal(response.status, 400);
});

test("vendor can move an assigned Pending booking to Confirmed", async t => {
  const vendor = makeVendor();
  const bookingId = new mongoose.Types.ObjectId();

  mockVendor(t, vendor);

  const booking = {
    _id: bookingId,
    vendorId: vendor._id,
    status: "Pending",
    save: async function () {
      this.saved = true;
    }
  };

  t.mock.method(Booking, "findOne", async query => {
    assert.equal(String(query._id), String(bookingId));
    assert.equal(String(query.vendorId), String(vendor._id));
    return booking;
  });

  const baseUrl = await startServer(t);
  const response = await fetch(
    `${baseUrl}/api/vendor/bookings/${bookingId}/status`,
    {
      method: "PATCH",
      headers: authHeaders(vendor),
      body: JSON.stringify({ status: "Confirmed" })
    }
  );
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.booking.status, "Confirmed");
  assert.equal(booking.saved, true);
});

test("vendor cannot skip a booking status transition", async t => {
  const vendor = makeVendor();
  const bookingId = new mongoose.Types.ObjectId();

  mockVendor(t, vendor);

  const booking = {
    _id: bookingId,
    vendorId: vendor._id,
    status: "Pending",
    save: async function () {
      throw new Error("Invalid transition must not save");
    }
  };

  t.mock.method(Booking, "findOne", async () => booking);

  const baseUrl = await startServer(t);
  const response = await fetch(
    `${baseUrl}/api/vendor/bookings/${bookingId}/status`,
    {
      method: "PATCH",
      headers: authHeaders(vendor),
      body: JSON.stringify({ status: "Completed" })
    }
  );
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.match(body.message, /only move to Confirmed/i);
});

test("vendor cannot update a booking that is not assigned to them", async t => {
  const vendor = makeVendor();
  const bookingId = new mongoose.Types.ObjectId();

  mockVendor(t, vendor);

  t.mock.method(Booking, "findOne", async () => null);

  const baseUrl = await startServer(t);
  const response = await fetch(
    `${baseUrl}/api/vendor/bookings/${bookingId}/status`,
    {
      method: "PATCH",
      headers: authHeaders(vendor),
      body: JSON.stringify({ status: "Confirmed" })
    }
  );

  assert.equal(response.status, 404);
});

test("vendor cannot update a booking using an invalid status", async t => {
  const vendor = makeVendor();
  mockVendor(t, vendor);

  const baseUrl = await startServer(t);
  const response = await fetch(
    `${baseUrl}/api/vendor/bookings/${new mongoose.Types.ObjectId()}/status`,
    {
      method: "PATCH",
      headers: authHeaders(vendor),
      body: JSON.stringify({ status: "Cancelled" })
    }
  );

  assert.equal(response.status, 400);
});

test("vendor routes reject unauthenticated requests", async t => {
  const baseUrl = await startServer(t);
  const response = await fetch(`${baseUrl}/api/vendor/profile`);

  assert.equal(response.status, 401);
});

test("vendor routes reject unapproved vendors", async t => {
  const vendor = makeVendor({
    vendorApprovalStatus: "pending",
    isActive: false
  });

  mockVendor(t, vendor);

  const baseUrl = await startServer(t);
  const response = await fetch(`${baseUrl}/api/vendor/profile`, {
    headers: authHeaders(vendor)
  });

  assert.equal(response.status, 403);
});

test("vendor routes reject approved but inactive vendors", async t => {
  const vendor = makeVendor({ isActive: false });
  mockVendor(t, vendor);

  const baseUrl = await startServer(t);
  const response = await fetch(`${baseUrl}/api/vendor/profile`, {
    headers: authHeaders(vendor)
  });

  assert.equal(response.status, 403);
});
