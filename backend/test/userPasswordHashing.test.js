const { test } = require("node:test");
const assert = require("node:assert/strict");
const User = require("../models/User");

const passwordHook = User.schema.s.hooks._pres
  .get("save")
  .find(hook => hook.fn.toString().includes("bcrypt.hash"));

assert.ok(passwordHook, "Actual bcrypt password save hook must exist");

test("User hashes plaintext password with the actual save hook", async () => {
  const user = {
    password: "HarvestIQ-Test-123",
    isModified: field => field === "password"
  };

  await passwordHook.fn.call(user);

  assert.notEqual(user.password, "HarvestIQ-Test-123");
  assert.match(user.password, /^\$2[aby]\$/);
});

test("User password comparison accepts correct password and rejects incorrect password", async () => {
  const user = {
    password: "HarvestIQ-Test-123",
    isModified: field => field === "password"
  };

  await passwordHook.fn.call(user);

  const comparePassword = User.schema.methods.comparePassword;

  assert.equal(
    await comparePassword.call(user, "HarvestIQ-Test-123"),
    true
  );

  assert.equal(
    await comparePassword.call(user, "WrongPassword123"),
    false
  );
});

test("User does not rehash password when password is unchanged", async () => {
  const user = {
    password: "existing-password-hash",
    isModified: () => false
  };

  await passwordHook.fn.call(user);

  assert.equal(user.password, "existing-password-hash");
});

test("User JSON serialization removes password", () => {
  const transform = User.schema.get("toJSON").transform;
  const document = {};
  const result = {
    name: "Test User",
    email: "test@example.com",
    password: "$2b$12$examplehash"
  };

  transform(document, result);

  assert.equal(result.password, undefined);
  assert.equal(result.name, "Test User");
});
