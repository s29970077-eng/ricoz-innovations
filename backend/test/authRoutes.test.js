
process.env.JWT_SECRET = "harvestiq-auth-test-secret";

const { test, after } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");

const User = require("../models/User");
const emailService = require("../utils/emailService");

const originalWelcomeEmail = emailService.sendCustomerWelcomeEmail;

emailService.sendCustomerWelcomeEmail = async () => {};

const router = require("../routes/authRoutes");

after(() => {
  emailService.sendCustomerWelcomeEmail = originalWelcomeEmail;
});

async function startTestServer(t, selectedRouter = router) {
  const app = express();
  app.use(express.json());
  app.use("/api/auth", selectedRouter);

  const server = app.listen(0);
  await new Promise(resolve => server.once("listening", resolve));

  t.after(() => new Promise(resolve => server.close(resolve)));

  return `http://127.0.0.1:${server.address().port}`;
}

function mockFindOne(t, result) {
  t.mock.method(User, "findOne", () => ({
    select: async () => result
  }));
}

function makeUser(overrides = {}) {
  return {
    _id: "test-auth-user-id",
    name: "Test User",
    email: "test@example.com",
    role: "customer",
    staffRole: null,
    assignedModules: [],
    permissions: {},
    vendorApprovalStatus: null,
    isActive: true,
    comparePassword: async password => password === "Password123",
    ...overrides
  };
}

test("customer registration succeeds and normalizes email", async t => {
  const createdUser = makeUser();

  emailService.sendCustomerWelcomeEmail = async () => {};

  t.mock.method(User, "findOne", async () => null);
  t.mock.method(User, "create", async data => {
    assert.equal(data.email, "test@example.com");
    assert.equal(data.name, "Test Customer");
    assert.equal(data.role, "customer");
    return createdUser;
  });

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/auth/register/customer`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: " Test Customer ",
      email: " TEST@EXAMPLE.COM ",
      password: "Password123"
    })
  });

  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.success, true);
  assert.equal(body.user.email, "test@example.com");
  assert.equal(body.user.role, "customer");
  assert.ok(body.token);

  const decoded = jwt.verify(body.token, process.env.JWT_SECRET);
  assert.equal(decoded.id, createdUser._id);
  assert.equal(decoded.role, "customer");
});

test("customer registration succeeds when welcome email delivery fails", async t => {
  const createdUser = makeUser();

  emailService.sendCustomerWelcomeEmail = async () => {
    throw new Error("Simulated SMTP failure");
  };

  delete require.cache[require.resolve("../routes/authRoutes")];

  const failureRouter = require("../routes/authRoutes");

  emailService.sendCustomerWelcomeEmail = async () => {};

  t.mock.method(User, "findOne", async () => null);
  t.mock.method(User, "create", async () => createdUser);

  const baseUrl = await startTestServer(t, failureRouter);

  const response = await fetch(`${baseUrl}/api/auth/register/customer`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Test Customer",
      email: "test@example.com",
      password: "Password123"
    })
  });

  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.success, true);
  assert.equal(body.user.email, "test@example.com");
  assert.ok(body.token);

  const decoded = jwt.verify(body.token, process.env.JWT_SECRET);
  assert.equal(decoded.id, createdUser._id);
  assert.equal(decoded.role, "customer");
});

test("customer registration rejects duplicate email", async t => {
  mockFindOne(t, makeUser());

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/auth/register/customer`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Test Customer",
      email: "test@example.com",
      password: "Password123"
    })
  });

  assert.equal(response.status, 409);
});

test("customer registration rejects missing fields", async t => {
  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/auth/register/customer`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "test@example.com",
      password: "Password123"
    })
  });

  assert.equal(response.status, 400);
});

test("customer registration rejects passwords shorter than eight characters", async t => {
  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/auth/register/customer`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Test Customer",
      email: "test@example.com",
      password: "short"
    })
  });

  assert.equal(response.status, 400);
});

test("vendor registration creates a pending inactive account without a token", async t => {
  const vendor = makeUser({
    role: "vendor",
    vendorApprovalStatus: "pending",
    isActive: false
  });

  t.mock.method(User, "findOne", async () => null);
  t.mock.method(User, "create", async data => {
    assert.equal(data.role, "vendor");
    assert.equal(data.vendorApprovalStatus, "pending");
    assert.equal(data.isActive, false);
    return vendor;
  });

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/auth/register/vendor`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Test Vendor",
      email: "vendor@example.com",
      password: "Password123"
    })
  });

  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.success, true);
  assert.equal(body.user.role, "vendor");
  assert.equal(body.user.vendorApprovalStatus, "pending");
  assert.equal(body.user.isActive, false);
  assert.equal(body.token, undefined);
});

test("login succeeds with valid credentials", async t => {
  const user = makeUser();

  mockFindOne(t, user);

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: " TEST@EXAMPLE.COM ",
      password: "Password123"
    })
  });

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.user.email, user.email);
  assert.ok(body.token);

  const decoded = jwt.verify(body.token, process.env.JWT_SECRET);
  assert.equal(decoded.id, user._id);
  assert.equal(decoded.role, "customer");
});

test("login rejects incorrect credentials", async t => {
  mockFindOne(t, makeUser());

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "test@example.com",
      password: "WrongPassword123"
    })
  });

  assert.equal(response.status, 401);
});

test("login blocks vendors awaiting approval", async t => {
  mockFindOne(t, makeUser({
    role: "vendor",
    vendorApprovalStatus: "pending",
    isActive: false
  }));

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "test@example.com",
      password: "Password123"
    })
  });

  assert.equal(response.status, 403);
});

test("login blocks inactive approved accounts", async t => {
  mockFindOne(t, makeUser({
    role: "customer",
    isActive: false
  }));

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "test@example.com",
      password: "Password123"
    })
  });

  assert.equal(response.status, 403);
});

test("login rejects missing credentials", async t => {
  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "test@example.com"
    })
  });

  assert.equal(response.status, 400);
});
