
process.env.JWT_SECRET = "harvestiq-service-test-secret";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const User = require("../models/User");
const Service = require("../models/Service");
const Booking = require("../models/Booking");
const Notification = require("../models/Notification");
const NotificationPreference = require("../models/NotificationPreference");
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

test("customer sees only approved service rates and retains the last approved rate during pending or rejected proposals", async t => {
  const customer = makeUser({
    _id: CUSTOMER_ID,
    role: "customer"
  });

  mockAuthenticatedUser(t, customer);

  let receivedQuery;

  const services = [
    {
      id: "SRV001",
      name: "Unapproved Service",
      rate: 80,
      unit: "kg",
      status: "Active",
      pricingApprovalStatus: "unverified",
      approvedRate: null,
      approvedUnit: null
    },
    {
      id: "SRV002",
      name: "Pending Proposal",
      rate: 100,
      unit: "kg",
      status: "Active",
      pricingApprovalStatus: "pending",
      approvedRate: 100,
      approvedUnit: "kg",
      proposedRate: 125
    },
    {
      id: "SRV003",
      name: "Rejected Proposal",
      rate: 100,
      unit: "kg",
      status: "Active",
      pricingApprovalStatus: "rejected",
      approvedRate: 100,
      approvedUnit: "kg"
    },
    {
      id: "SRV004",
      name: "Approved Service",
      rate: 125,
      unit: "kg",
      status: "Active",
      pricingApprovalStatus: "approved",
      approvedRate: 125,
      approvedUnit: "kg"
    }
  ];

  t.mock.method(Service, "find", query => {
    receivedQuery = query;

    return {
      select() {
        return this;
      },
      sort: async () => services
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

  assert.equal(body.services.length, 4);

  const unapproved = body.services.find(
    service => service.id === "SRV001"
  );

  const pending = body.services.find(
    service => service.id === "SRV002"
  );

  const rejected = body.services.find(
    service => service.id === "SRV003"
  );

  const approved = body.services.find(
    service => service.id === "SRV004"
  );

  assert.equal(unapproved.rate, null);

  assert.equal(pending.rate, 100);
  assert.equal(pending.unit, "kg");
  assert.equal(pending.pricingApprovalStatus, "pending");

  assert.equal(rejected.rate, 100);
  assert.equal(rejected.unit, "kg");
  assert.equal(rejected.pricingApprovalStatus, "rejected");

  assert.equal(approved.rate, 125);
  assert.equal(approved.unit, "kg");
  assert.equal(approved.pricingApprovalStatus, "approved");
});

test("legacy services without pricing approval fields do not expose unverified operational rates", async t => {
  const customer = makeUser({
    _id: CUSTOMER_ID,
    role: "customer"
  });

  mockAuthenticatedUser(t, customer);

  const legacyServices = [
    {
      id: "SRV005",
      name: "Legacy Cleaning",
      rate: 75,
      unit: "kg",
      status: "Active"
    }
  ];

  t.mock.method(Service, "find", () => ({
    select() {
      return this;
    },
    sort: async () => legacyServices
  }));

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/services/active`, {
    headers: authHeaders(customer)
  });

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.services.length, 1);
  assert.equal(body.services[0].rate, null);
  assert.equal(body.services[0].pricingApprovalStatus, "unverified");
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

test("direct service rate updates are blocked by pricing approval", async t => {
  const admin = makeUser();
  mockAuthenticatedUser(t, admin);

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/services/SRV123`, {
    method: "PUT",
    headers: authHeaders(admin),
    body: JSON.stringify({ rate: -50 })
  });

  const body = await response.json();

  assert.equal(response.status, 403);
  assert.match(body.message, /pricing proposal/i);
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

test("pricing proposal requires Super Admin approval before changing live rate", async t => {
  const admin = makeUser();
  mockAuthenticatedUser(t, admin);

  const service = {
    id: "SRV123",
    name: "Cold Press Oil Extraction",
    description: "Oil extraction",
    rate: 100,
    unit: "kg",
    status: "Active",
    pricingApprovalStatus: "unverified",
    proposedRate: null,
    proposedUnit: null,
    approvedRate: null,
    approvedUnit: null,
    rateLocked: false,
    save: async function () {
      return this;
    }
  };

  t.mock.method(Service, "findOne", async () => service);

  // No linked customers in this test.
  t.mock.method(Booking, "distinct", async () => []);

  const baseUrl = await startTestServer(t);

  const proposalResponse = await fetch(
    `${baseUrl}/api/services/SRV123/pricing/proposal`,
    {
      method: "POST",
      headers: authHeaders(admin),
      body: JSON.stringify({
        rate: 125,
        unit: "kg"
      })
    }
  );

  assert.equal(proposalResponse.status, 200);
  assert.equal(service.rate, 100);
  assert.equal(service.proposedRate, 125);
  assert.equal(service.pricingApprovalStatus, "pending");

  const approvalResponse = await fetch(
    `${baseUrl}/api/services/SRV123/pricing/approve`,
    {
      method: "POST",
      headers: authHeaders(admin),
      body: JSON.stringify({})
    }
  );

  const approvalBody = await approvalResponse.json();

  assert.equal(approvalResponse.status, 200);
  assert.equal(approvalBody.success, true);
  assert.equal(service.rate, 125);
  assert.equal(service.approvedRate, 125);
  assert.equal(service.approvedUnit, "kg");
  assert.equal(service.pricingApprovalStatus, "approved");
  assert.equal(service.rateLocked, true);
  assert.equal(service.proposedRate, null);
});
