
process.env.JWT_SECRET = "harvestiq-service-test-secret";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const User = require("../models/User");
const Service = require("../models/Service");
const router = require("../routes/serviceRoutes");

const ADMIN_ID = new mongoose.Types.ObjectId();
const CUSTOMER_ID = new mongoose.Types.ObjectId();
const STAFF_ID = new mongoose.Types.ObjectId();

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

async function startTestServer(t) {
  const app = express();
  app.use(express.json());
  app.use("/api/services", router);

  const server = app.listen(0);
  await new Promise(resolve => server.once("listening", resolve));

  t.after(() => new Promise(resolve => server.close(resolve)));

  return `http://127.0.0.1:${server.address().port}`;
}

test("service management routes reject unauthenticated requests", async t => {
  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/services`);

  assert.equal(response.status, 401);
});

test("admin can view all services", async t => {
  const admin = makeUser();
  mockAuthenticatedUser(t, admin);

  t.mock.method(Service, "find", () => ({
    sort: async () => []
  }));

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/services`, {
    headers: authHeaders(admin)
  });

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.count, 0);
  assert.deepEqual(body.services, []);
});

test("customer can view Active and Upcoming services", async t => {
  const customer = makeUser({
    _id: CUSTOMER_ID,
    role: "customer"
  });

  mockAuthenticatedUser(t, customer);

  let receivedQuery;

  t.mock.method(Service, "find", query => {
    receivedQuery = query;

    return {
      select() {
        return this;
      },
      sort: async () => []
    };
  });

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/services/active`, {
    headers: authHeaders(customer)
  });

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.deepEqual(receivedQuery, {
    status: { $in: ["Active", "Upcoming"] }
  });
  assert.deepEqual(body.services, []);
});

test("customer cannot access service management routes", async t => {
  const customer = makeUser({
    _id: CUSTOMER_ID,
    role: "customer"
  });

  mockAuthenticatedUser(t, customer);

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/services`, {
    headers: authHeaders(customer)
  });

  assert.equal(response.status, 403);
});

test("creating a service rejects a missing name", async t => {
  const admin = makeUser();
  mockAuthenticatedUser(t, admin);

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/services`, {
    method: "POST",
    headers: authHeaders(admin),
    body: JSON.stringify({ rate: 100 })
  });

  assert.equal(response.status, 400);
});

test("creating a service rejects a negative rate", async t => {
  const admin = makeUser();
  mockAuthenticatedUser(t, admin);

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/services`, {
    method: "POST",
    headers: authHeaders(admin),
    body: JSON.stringify({
      name: "Test Cleaning",
      rate: -10
    })
  });

  assert.equal(response.status, 400);
});

test("creating a service rejects an invalid unit", async t => {
  const admin = makeUser();
  mockAuthenticatedUser(t, admin);

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/services`, {
    method: "POST",
    headers: authHeaders(admin),
    body: JSON.stringify({
      name: "Test Cleaning",
      rate: 100,
      unit: "litres"
    })
  });

  assert.equal(response.status, 400);
});

test("creating a service rejects an invalid status", async t => {
  const admin = makeUser();
  mockAuthenticatedUser(t, admin);

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/services`, {
    method: "POST",
    headers: authHeaders(admin),
    body: JSON.stringify({
      name: "Test Cleaning",
      rate: 100,
      status: "Pending"
    })
  });

  assert.equal(response.status, 400);
});

test("creating a service rejects a non-text description", async t => {
  const admin = makeUser();
  mockAuthenticatedUser(t, admin);

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/services`, {
    method: "POST",
    headers: authHeaders(admin),
    body: JSON.stringify({
      name: "Test Cleaning",
      rate: 100,
      description: 123
    })
  });

  assert.equal(response.status, 400);
});

test("updating a service rejects an invalid service ID", async t => {
  const admin = makeUser();
  mockAuthenticatedUser(t, admin);

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/services/invalid-id`, {
    method: "PUT",
    headers: authHeaders(admin),
    body: JSON.stringify({ rate: 100 })
  });

  assert.equal(response.status, 400);
});

test("updating a service rejects a negative rate", async t => {
  const admin = makeUser();
  mockAuthenticatedUser(t, admin);

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/services/SRV123`, {
    method: "PUT",
    headers: authHeaders(admin),
    body: JSON.stringify({ rate: -50 })
  });

  assert.equal(response.status, 400);
});

test("deleting the core Cold Press Oil Extraction service is blocked", async t => {
  const admin = makeUser();
  mockAuthenticatedUser(t, admin);

  t.mock.method(Service, "findOne", async () => ({
    id: "SRV123",
    name: "Cold Press Oil Extraction"
  }));

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/services/SRV123`, {
    method: "DELETE",
    headers: authHeaders(admin)
  });

  const body = await response.json();

  assert.equal(response.status, 403);
  assert.match(body.message, /cannot be deleted/i);
});

test("staff without Services module assignment cannot view services", async t => {
  const staff = makeUser({
    _id: STAFF_ID,
    role: "staff",
    assignedModules: [],
    permissions: {}
  });

  mockAuthenticatedUser(t, staff);

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/services`, {
    headers: authHeaders(staff)
  });

  assert.equal(response.status, 403);
});
