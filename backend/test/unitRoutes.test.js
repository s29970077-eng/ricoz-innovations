
process.env.JWT_SECRET = "harvestiq-unit-test-secret";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const User = require("../models/User");
const Unit = require("../models/Unit");
const ProcessingJob = require("../models/ProcessingJob");
const router = require("../routes/unitRoutes");

const ADMIN_ID = new mongoose.Types.ObjectId();
const STAFF_ID = new mongoose.Types.ObjectId();
const UNIT_ID = new mongoose.Types.ObjectId();
const VENDOR_ID = new mongoose.Types.ObjectId();

function makeUser(overrides = {}) {
  return {
    _id: ADMIN_ID,
    name: "Test Admin",
    email: "admin@example.com",
    role: "admin",
    isActive: true,
    assignedModules: [],
    permissions: {},
    ...overrides
  };
}

function makeToken(user) {
  return jwt.sign(
    { id: String(user._id), role: user.role },
    process.env.JWT_SECRET
  );
}

function authHeaders(user) {
  return {
    Authorization: `Bearer ${makeToken(user)}`,
    "Content-Type": "application/json"
  };
}

function mockAuthenticatedUser(t, user) {
  t.mock.method(User, "findById", async id => {
    assert.equal(String(id), String(user._id));
    return user;
  });
}

function mockActiveProcessingJobs(t, status) {
  t.mock.method(ProcessingJob, "find", () => ({
    select: async () => [{ status }]
  }));
}

async function startTestServer(t) {
  const app = express();
  app.use(express.json());
  app.use("/api/units", router);

  const server = app.listen(0);
  await new Promise(resolve => server.once("listening", resolve));

  t.after(() => new Promise(resolve => server.close(resolve)));

  return `http://127.0.0.1:${server.address().port}`;
}

// =====================================
// AUTHENTICATION AND ACCESS TESTS
// =====================================

test("unit routes reject unauthenticated requests", async t => {
  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/units`);

  assert.equal(response.status, 401);
});

test("admin can view mobile units", async t => {
  const admin = makeUser();
  mockAuthenticatedUser(t, admin);

  t.mock.method(Unit, "find", () => ({
    populate() {
      return this;
    },
    sort: async () => []
  }));

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/units`, {
    headers: authHeaders(admin)
  });

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.count, 0);
  assert.deepEqual(body.units, []);
});

test("invalid unit ID is rejected", async t => {
  const admin = makeUser();
  mockAuthenticatedUser(t, admin);

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/units/invalid-id`, {
    headers: authHeaders(admin)
  });

  assert.equal(response.status, 400);
});

// =====================================
// UNIT CREATION VALIDATION TESTS
// =====================================

test("creating a unit rejects negative capacity", async t => {
  const admin = makeUser();
  mockAuthenticatedUser(t, admin);

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/units`, {
    method: "POST",
    headers: authHeaders(admin),
    body: JSON.stringify({
      name: "Test Processing Unit",
      vehicleNumber: "KA01AB1234",
      capacity: -10
    })
  });

  assert.equal(response.status, 400);
});

test("creating a unit rejects an invalid capacity unit", async t => {
  const admin = makeUser();
  mockAuthenticatedUser(t, admin);

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/units`, {
    method: "POST",
    headers: authHeaders(admin),
    body: JSON.stringify({
      name: "Test Processing Unit",
      vehicleNumber: "KA01AB1235",
      capacityUnit: "litres"
    })
  });

  assert.equal(response.status, 400);
});

test("creating a unit rejects an invalid service", async t => {
  const admin = makeUser();
  mockAuthenticatedUser(t, admin);

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/units`, {
    method: "POST",
    headers: authHeaders(admin),
    body: JSON.stringify({
      name: "Test Processing Unit",
      vehicleNumber: "KA01AB1236",
      services: ["Invalid Service"]
    })
  });

  assert.equal(response.status, 400);
});

test("creating a unit rejects an invalid status", async t => {
  const admin = makeUser();
  mockAuthenticatedUser(t, admin);

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/units`, {
    method: "POST",
    headers: authHeaders(admin),
    body: JSON.stringify({
      name: "Test Processing Unit",
      vehicleNumber: "KA01AB1237",
      status: "Broken"
    })
  });

  assert.equal(response.status, 400);
});

test("creating a unit rejects out-of-range latitude", async t => {
  const admin = makeUser();
  mockAuthenticatedUser(t, admin);

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/units`, {
    method: "POST",
    headers: authHeaders(admin),
    body: JSON.stringify({
      name: "Test Processing Unit",
      vehicleNumber: "KA01AB1238",
      currentLocation: {
        village: "Test Village",
        latitude: 120,
        longitude: 75
      }
    })
  });

  assert.equal(response.status, 400);
});

// =====================================
// STAFF PERMISSION TESTS
// =====================================

test("staff without Units module assignment cannot view units", async t => {
  const staff = makeUser({
    _id: STAFF_ID,
    role: "staff",
    assignedModules: [],
    permissions: {}
  });

  mockAuthenticatedUser(t, staff);

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/units`, {
    headers: authHeaders(staff)
  });

  assert.equal(response.status, 403);
});

test("staff with Units assignment but no view permission is denied", async t => {
  const staff = makeUser({
    _id: STAFF_ID,
    role: "staff",
    assignedModules: ["units"],
    permissions: {
      units: {
        view: false
      }
    }
  });

  mockAuthenticatedUser(t, staff);

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/units`, {
    headers: authHeaders(staff)
  });

  assert.equal(response.status, 403);
});

// =====================================
// ACTIVE PROCESSING SAFEGUARD TESTS
// =====================================

test(
  "unit PUT rejects an incompatible status change during Pending processing",
  async t => {
    const admin = makeUser();
    mockAuthenticatedUser(t, admin);

    const existingUnit = {
      _id: UNIT_ID,
      status: "Assigned"
    };

    t.mock.method(Unit, "findById", () => ({
      select: async () => existingUnit
    }));

    mockActiveProcessingJobs(t, "Pending");

    const baseUrl = await startTestServer(t);

    const response = await fetch(
      `${baseUrl}/api/units/${UNIT_ID}`,
      {
        method: "PUT",
        headers: authHeaders(admin),
        body: JSON.stringify({
          status: "Maintenance"
        })
      }
    );

    const body = await response.json();

    assert.equal(response.status, 409);
    assert.equal(body.success, false);
    assert.match(body.message, /active processing/i);
  }
);

test(
  "unit PATCH rejects an incompatible status change during In Progress processing",
  async t => {
    const admin = makeUser();
    mockAuthenticatedUser(t, admin);

    const existingUnit = {
      _id: UNIT_ID,
      status: "Processing"
    };

    t.mock.method(Unit, "findById", async () => existingUnit);

    mockActiveProcessingJobs(t, "In Progress");

    const baseUrl = await startTestServer(t);

    const response = await fetch(
      `${baseUrl}/api/units/${UNIT_ID}/status`,
      {
        method: "PATCH",
        headers: authHeaders(admin),
        body: JSON.stringify({
          status: "On Route"
        })
      }
    );

    const body = await response.json();

    assert.equal(response.status, 409);
    assert.equal(body.success, false);
    assert.match(body.message, /active processing/i);
  }
);

test(
  "unit assignment cannot be changed while a Pending processing job exists",
  async t => {
    const admin = makeUser();
    mockAuthenticatedUser(t, admin);

    const existingUnit = {
      _id: UNIT_ID,
      status: "Assigned",
      assignedVendor: VENDOR_ID,
      assignedBooking: null,
      save: async () => {
        assert.fail("Unit must not be saved after blocked reassignment.");
      }
    };

    t.mock.method(Unit, "findById", async () => existingUnit);

    mockActiveProcessingJobs(t, "Pending");

    const baseUrl = await startTestServer(t);

    const response = await fetch(
      `${baseUrl}/api/units/${UNIT_ID}/assign`,
      {
        method: "PATCH",
        headers: authHeaders(admin),
        body: JSON.stringify({
          vendorId: null
        })
      }
    );

    const body = await response.json();

    assert.equal(response.status, 409);
    assert.equal(body.success, false);
    assert.match(body.message, /pending or in-progress/i);
  }
);
