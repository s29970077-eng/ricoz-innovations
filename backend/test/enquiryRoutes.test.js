process.env.JWT_SECRET = "harvestiq-enquiry-test-secret";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const User = require("../models/User");
const WebsiteEnquiry = require("../models/WebsiteEnquiry");
const router = require("../routes/enquiryRoutes");

const USER_ID = new mongoose.Types.ObjectId();

function makeAdmin() {
  return {
    _id: USER_ID,
    name: "Enquiry Test Admin",
    email: "admin@example.com",
    role: "admin",
    isActive: true,
    assignedModules: [],
    permissions: {}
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

function mockAuthenticatedUser(t, user) {
  t.mock.method(User, "findById", async () => user);
}

async function startTestServer(t) {
  const app = express();
  app.use(express.json());
  app.use("/api/enquiries", router);

  const server = app.listen(0);
  await new Promise(resolve => server.once("listening", resolve));

  t.after(() => new Promise(resolve => server.close(resolve)));

  return `http://127.0.0.1:${server.address().port}`;
}

test("public enquiry endpoint accepts a valid submission", async t => {
  const enquiryId = new mongoose.Types.ObjectId();

  t.mock.method(WebsiteEnquiry, "create", async data => {
    assert.equal(data.fullName, "Test Visitor");
    assert.equal(data.email, "visitor@example.com");
    assert.equal(data.subject, "Service enquiry");
    return { _id: enquiryId };
  });

  const baseUrl = await startTestServer(t);
  const response = await fetch(`${baseUrl}/api/enquiries`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fullName: " Test Visitor ",
      email: " VISITOR@example.com ",
      phone: "9876543210",
      subject: "Service enquiry",
      message: "I would like to know more about your services."
    })
  });

  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.success, true);
  assert.equal(body.enquiryId, String(enquiryId));
});

test("public enquiry endpoint rejects an invalid email", async t => {
  const baseUrl = await startTestServer(t);
  const response = await fetch(`${baseUrl}/api/enquiries`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fullName: "Test Visitor",
      email: "not-an-email",
      subject: "Service enquiry",
      message: "I would like to know more about your services."
    })
  });

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.match(body.message, /valid email/i);
});

test("private enquiry listing rejects unauthenticated requests", async t => {
  const baseUrl = await startTestServer(t);
  const response = await fetch(`${baseUrl}/api/enquiries`);

  assert.equal(response.status, 401);
});

test("Admin can list private enquiries", async t => {
  const admin = makeAdmin();
  mockAuthenticatedUser(t, admin);

  const record = {
    _id: new mongoose.Types.ObjectId(),
    fullName: "Test Visitor",
    email: "visitor@example.com",
    subject: "Service enquiry",
    status: "new"
  };

  t.mock.method(WebsiteEnquiry, "find", () => ({
    select() {
      return this;
    },
    populate() {
      return this;
    },
    sort() {
      return this;
    },
    lean: async () => [record]
  }));

  const baseUrl = await startTestServer(t);
  const response = await fetch(`${baseUrl}/api/enquiries`, {
    headers: authHeaders(admin)
  });

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.count, 1);
  assert.equal(body.enquiries[0].email, "visitor@example.com");
});

test("staff without Website CMS assignment cannot list enquiries", async t => {
  const staff = {
    ...makeAdmin(),
    role: "staff",
    assignedModules: [],
    permissions: {}
  };

  mockAuthenticatedUser(t, staff);

  const baseUrl = await startTestServer(t);
  const response = await fetch(`${baseUrl}/api/enquiries`, {
    headers: authHeaders(staff)
  });

  assert.equal(response.status, 403);
});

test("public enquiry endpoint rejects a name that is too short", async t => {
  const baseUrl = await startTestServer(t);
  const response = await fetch(`${baseUrl}/api/enquiries`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fullName: "A",
      email: "visitor@example.com",
      subject: "Service enquiry",
      message: "I would like to know more about your services."
    })
  });

  assert.equal(response.status, 400);
  assert.match((await response.json()).message, /name/i);
});

test("public enquiry endpoint rejects a message that is too short", async t => {
  const baseUrl = await startTestServer(t);
  const response = await fetch(`${baseUrl}/api/enquiries`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fullName: "Test Visitor",
      email: "visitor@example.com",
      subject: "Service enquiry",
      message: "Short"
    })
  });

  assert.equal(response.status, 400);
  assert.match((await response.json()).message, /message/i);
});

test("Admin enquiry listing rejects an invalid status filter", async t => {
  const admin = makeAdmin();
  mockAuthenticatedUser(t, admin);

  const baseUrl = await startTestServer(t);
  const response = await fetch(
    `${baseUrl}/api/enquiries?status=invalid`,
    { headers: authHeaders(admin) }
  );

  assert.equal(response.status, 400);
  assert.match((await response.json()).message, /invalid enquiry status/i);
});
