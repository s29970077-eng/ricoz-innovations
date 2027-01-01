process.env.JWT_SECRET = "harvestiq-password-reset-test-secret";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const crypto = require("crypto");

const User = require("../models/User");
const emailService = require("../utils/emailService");

let capturePasswordResetEmail = null;

emailService.sendPasswordResetEmail = async (email, name, token) => {
  if (capturePasswordResetEmail) {
    capturePasswordResetEmail(email, name, token);
  }
};

const router = require("../routes/authRoutes");

async function startServer(t) {
  const app = express();
  app.use(express.json());
  app.use("/api/auth", router);

  const server = app.listen(0);
  await new Promise(resolve => server.once("listening", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));

  return `http://127.0.0.1:${server.address().port}`;
}

function makeUser(overrides = {}) {
  return {
    _id: "password-reset-test-user",
    name: "Test Customer",
    email: "test@example.com",
    passwordResetTokenHash: null,
    passwordResetExpires: null,
    password: "old-password-hash",
    save: async () => {},
    ...overrides
  };
}

test("forgot password stores only a SHA-256 token hash and emails the raw token", async t => {
  const user = makeUser();
  let emailedToken = null;
  let saved = false;

  t.mock.method(User, "findOne", async ({ email }) => {
    assert.equal(email, "test@example.com");
    return user;
  });

  t.mock.method(user, "save", async () => {
    saved = true;
  });

  capturePasswordResetEmail = (email, name, token) => {
    assert.equal(email, user.email);
    assert.equal(name, user.name);
    emailedToken = token;
  };

  const baseUrl = await startServer(t);
  const response = await fetch(`${baseUrl}/api/auth/forgot-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: " TEST@EXAMPLE.COM " })
  });

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(saved, true);
  assert.match(emailedToken, /^[a-f0-9]{64}$/);

  const expectedHash = crypto.createHash("sha256").update(emailedToken).digest("hex");
  assert.equal(user.passwordResetTokenHash, expectedHash);
  assert.ok(user.passwordResetExpires instanceof Date);
  assert.ok(user.passwordResetExpires > new Date());
  assert.ok(user.passwordResetExpires <= new Date(Date.now() + 16 * 60 * 1000));
});

test("forgot password returns the same generic response for unknown emails", async t => {
  t.mock.method(User, "findOne", async () => null);

  const baseUrl = await startServer(t);
  const response = await fetch(`${baseUrl}/api/auth/forgot-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "unknown@example.com" })
  });

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.match(body.message, /If an account exists/);
});

test("forgot password rejects malformed email addresses", async t => {
  const baseUrl = await startServer(t);
  const response = await fetch(`${baseUrl}/api/auth/forgot-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "not-an-email" })
  });

  assert.equal(response.status, 400);
});

test("reset password updates password and clears the one-time token", async t => {
  const token = "a".repeat(64);
  const expectedHash = crypto.createHash("sha256").update(token).digest("hex");
  const user = makeUser({
    passwordResetTokenHash: expectedHash,
    passwordResetExpires: new Date(Date.now() + 10 * 60 * 1000)
  });

  let saved = false;

  t.mock.method(User, "findOne", query => {
    assert.equal(query.passwordResetTokenHash, expectedHash);
    assert.ok(query.passwordResetExpires.$gt instanceof Date);
    return {
      select: async fields => {
        assert.match(fields, /passwordResetTokenHash/);
        return user;
      }
    };
  });

  t.mock.method(user, "save", async () => {
    saved = true;
  });

  const baseUrl = await startServer(t);
  const response = await fetch(`${baseUrl}/api/auth/reset-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, password: "NewPassword123" })
  });

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(user.password, "NewPassword123");
  assert.equal(user.passwordResetTokenHash, null);
  assert.equal(user.passwordResetExpires, null);
  assert.equal(saved, true);
});

test("reset password rejects invalid or expired tokens", async t => {
  t.mock.method(User, "findOne", () => ({
    select: async () => null
  }));

  const baseUrl = await startServer(t);
  const response = await fetch(`${baseUrl}/api/auth/reset-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      token: "b".repeat(64),
      password: "NewPassword123"
    })
  });

  assert.equal(response.status, 400);
});

test("reset password rejects short passwords and malformed tokens", async t => {
  const baseUrl = await startServer(t);

  const shortPassword = await fetch(`${baseUrl}/api/auth/reset-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      token: "c".repeat(64),
      password: "short"
    })
  });

  assert.equal(shortPassword.status, 400);

  const malformedToken = await fetch(`${baseUrl}/api/auth/reset-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      token: "invalid",
      password: "NewPassword123"
    })
  });

  assert.equal(malformedToken.status, 400);
});

