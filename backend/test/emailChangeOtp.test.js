process.env.JWT_SECRET = "harvestiq-otp-test-secret";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const router = require("../routes/authRoutes");

const user = {
  _id: "test-user-id",
  email: "old@example.com",
  role: "admin",
  isActive: true
};

async function startTestServer(t) {
  const app = express();
  app.use(express.json());
  app.use("/api/auth", router);

  const server = app.listen(0);
  await new Promise(resolve => server.once("listening", resolve));

  t.after(() => new Promise(resolve => server.close(resolve)));

  return `http://127.0.0.1:${server.address().port}`;
}

function token() {
  return jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: "5m" }
  );
}

test("email change request rejects unauthenticated requests", async t => {
  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/auth/email/change/request`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "new@example.com" })
    }
  );

  assert.equal(response.status, 401);
});

test("email change request rejects invalid email addresses", async t => {
  t.mock.method(User, "findById", async () => user);

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/auth/email/change/request`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token()}`
      },
      body: JSON.stringify({ email: "invalid-email" })
    }
  );

  assert.equal(response.status, 400);
});

test("email change verification rejects invalid OTP formats", async t => {
  t.mock.method(User, "findById", async () => user);

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/auth/email/change/verify`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token()}`
      },
      body: JSON.stringify({ otp: "123" })
    }
  );

  assert.equal(response.status, 400);
});

test("email verification rejects expired OTPs", async t => {
  const otpUser = {
    ...user,
    pendingEmail: "new@example.com",
    emailChangeOtpHash: "a".repeat(64),
    emailChangeOtpExpires: new Date(Date.now() - 1000),
    emailChangeOtpAttempts: 0
  };

  let calls = 0;
  t.mock.method(User, "findById", () => {
    calls++;
    if (calls === 1) return Promise.resolve(user);
    return { select: () => Promise.resolve(otpUser) };
  });

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/auth/email/change/verify`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token()}`
      },
      body: JSON.stringify({ otp: "123456" })
    }
  );

  assert.equal(response.status, 400);
});

test("email verification blocks attempts after the five-attempt limit", async t => {
  const otpUser = {
    ...user,
    pendingEmail: "new@example.com",
    emailChangeOtpHash: "a".repeat(64),
    emailChangeOtpExpires: new Date(Date.now() + 5 * 60 * 1000),
    emailChangeOtpAttempts: 5
  };

  let calls = 0;
  t.mock.method(User, "findById", () => {
    calls++;
    if (calls === 1) return Promise.resolve(user);
    return { select: () => Promise.resolve(otpUser) };
  });

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/auth/email/change/verify`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token()}`
      },
      body: JSON.stringify({ otp: "123456" })
    }
  );

  assert.equal(response.status, 429);
});


const crypto = require("crypto");

test("email verification rejects an incorrect OTP and increments attempts", async t => {
  const otpUser = {
    ...user,
    pendingEmail: "new@example.com",
    emailChangeOtpHash: crypto.createHash("sha256").update("654321").digest("hex"),
    emailChangeOtpExpires: new Date(Date.now() + 5 * 60 * 1000),
    emailChangeOtpAttempts: 0,
    save: async function () {}
  };

  let calls = 0;
  t.mock.method(User, "findById", () => {
    calls++;
    if (calls === 1) return Promise.resolve(user);
    return { select: () => Promise.resolve(otpUser) };
  });

  const baseUrl = await startTestServer(t);
  const response = await fetch(
    `${baseUrl}/api/auth/email/change/verify`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token()}`
      },
      body: JSON.stringify({ otp: "123456" })
    }
  );

  assert.equal(response.status, 400);
  assert.equal(otpUser.emailChangeOtpAttempts, 1);
  assert.equal(otpUser.email, "old@example.com");
});

test("email verification updates the email with a correct OTP", async t => {
  const otp = "123456";
  const otpUser = {
    ...user,
    name: "Test Admin",
    pendingEmail: "new@example.com",
    emailChangeOtpHash: crypto.createHash("sha256").update(otp).digest("hex"),
    emailChangeOtpExpires: new Date(Date.now() + 5 * 60 * 1000),
    emailChangeOtpAttempts: 0,
    save: async function () {}
  };

  let calls = 0;
  t.mock.method(User, "findById", () => {
    calls++;
    if (calls === 1) return Promise.resolve(user);
    return { select: () => Promise.resolve(otpUser) };
  });

  t.mock.method(User, "findOne", async () => null);

  const baseUrl = await startTestServer(t);
  const response = await fetch(
    `${baseUrl}/api/auth/email/change/verify`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token()}`
      },
      body: JSON.stringify({ otp })
    }
  );

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.user.email, "new@example.com");
  assert.equal(otpUser.pendingEmail, null);
  assert.equal(otpUser.emailChangeOtpHash, null);
  assert.equal(otpUser.emailChangeOtpExpires, null);
  assert.equal(otpUser.emailChangeOtpAttempts, 0);
});
