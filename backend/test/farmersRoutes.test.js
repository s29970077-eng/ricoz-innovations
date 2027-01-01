process.env.JWT_SECRET = "harvestiq-farmer-test-secret";


const { test } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const User = require("../models/User");
const Farmer = require("../models/Farmer");
const Booking = require("../models/Booking");
const ProcessingJob = require("../models/ProcessingJob");
const router = require("../routes/farmersRoutes");

const ADMIN_ID = new mongoose.Types.ObjectId();
const FARMER_ID = new mongoose.Types.ObjectId();

const admin = {
  _id: ADMIN_ID,
  name: "Test Admin",
  email: "admin@example.com",
  role: "admin",
  isActive: true,
  assignedModules: [],
  permissions: {}
};

function authHeaders() {
  const token = jwt.sign(
    { id: String(ADMIN_ID), role: "admin" },
    process.env.JWT_SECRET
  );

  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json"
  };
}

function mockAdmin(t) {
  t.mock.method(User, "findById", async () => admin);
}

async function startTestServer(t) {
  const app = express();
  app.use(express.json());
  app.use("/api/farmers", router);

  const server = app.listen(0);
  await new Promise(resolve => server.once("listening", resolve));

  t.after(() => new Promise(resolve => server.close(resolve)));

  return `http://127.0.0.1:${server.address().port}`;
}

test("farmer routes reject unauthenticated requests", async t => {
  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/farmers`);

  assert.equal(response.status, 401);
});

test("admin can view the farmer list", async t => {
  mockAdmin(t);

  const farmers = [
    { _id: FARMER_ID, name: "Test Farmer" }
  ];

  t.mock.method(Farmer, "find", () => ({
    sort: async () => farmers
  }));

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/farmers`, {
    headers: authHeaders()
  });

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.count, 1);
  assert.equal(body.farmers[0].name, "Test Farmer");
});

test("creating a farmer rejects missing required fields", async t => {
  mockAdmin(t);

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/farmers`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({
      phone: "9876543210",
      village: "Test Village"
    })
  });

  assert.equal(response.status, 400);
});

test("creating a farmer rejects negative land size", async t => {
  mockAdmin(t);

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/farmers`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({
      name: "Test Farmer",
      phone: "9876543210",
      village: "Test Village",
      landSize: -5
    })
  });

  assert.equal(response.status, 400);
});

test("creating a farmer rejects invalid crops", async t => {
  mockAdmin(t);

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/farmers`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({
      name: "Test Farmer",
      phone: "9876543210",
      village: "Test Village",
      crops: ["Rice", ""]
    })
  });

  assert.equal(response.status, 400);
});

test("creating a farmer rejects an invalid status", async t => {
  mockAdmin(t);

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/farmers`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({
      name: "Test Farmer",
      phone: "9876543210",
      village: "Test Village",
      status: "Pending"
    })
  });

  assert.equal(response.status, 400);
});

test("creating a farmer rejects a duplicate phone number", async t => {
  mockAdmin(t);

  t.mock.method(Farmer, "findOne", async () => ({
    _id: FARMER_ID,
    phone: "9876543210"
  }));

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/farmers`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({
      name: "Another Farmer",
      phone: "9876543210",
      village: "Test Village"
    })
  });

  assert.equal(response.status, 409);
});

test("creating a farmer successfully saves normalized details", async t => {
  mockAdmin(t);

  t.mock.method(Farmer, "findOne", async () => null);

  t.mock.method(Farmer, "create", async data => ({
    _id: FARMER_ID,
    ...data
  }));

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/farmers`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({
      name: "  Test Farmer  ",
      phone: " 9876543210 ",
      village: " Test Village ",
      crops: [" Rice ", "Maize"],
      landSize: 2,
      estimatedQuantity: 500
    })
  });

  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.success, true);
  assert.equal(body.farmer.name, "Test Farmer");
  assert.equal(body.farmer.phone, "9876543210");
  assert.deepEqual(body.farmer.crops, ["Rice", "Maize"]);
});

test("updating a farmer rejects an invalid farmer ID", async t => {
  mockAdmin(t);

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/farmers/invalid-id`,
    {
      method: "PUT",
      headers: authHeaders(),
      body: JSON.stringify({ name: "Updated Farmer" })
    }
  );

  assert.equal(response.status, 400);
});

test("updating a farmer rejects negative estimated quantity", async t => {
  mockAdmin(t);

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/farmers/${FARMER_ID}`,
    {
      method: "PUT",
      headers: authHeaders(),
      body: JSON.stringify({ estimatedQuantity: -100 })
    }
  );

  assert.equal(response.status, 400);
});

test("deleting a farmer linked to a booking is blocked", async t => {
  mockAdmin(t);

  const farmer = {
    _id: FARMER_ID,
    deleteOne: async () => {
      throw new Error("Farmer should not be deleted");
    }
  };

  t.mock.method(Farmer, "findById", async () => farmer);
  t.mock.method(Booking, "findOne", async () => ({
    _id: new mongoose.Types.ObjectId()
  }));
  t.mock.method(ProcessingJob, "findOne", async () => null);

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/farmers/${FARMER_ID}`,
    {
      method: "DELETE",
      headers: authHeaders()
    }
  );

  assert.equal(response.status, 409);
});

test("deleting a farmer linked to a processing job is blocked", async t => {
  mockAdmin(t);

  const farmer = {
    _id: FARMER_ID,
    deleteOne: async () => {
      throw new Error("Farmer should not be deleted");
    }
  };

  t.mock.method(Farmer, "findById", async () => farmer);
  t.mock.method(Booking, "findOne", async () => null);
  t.mock.method(ProcessingJob, "findOne", async () => ({
    _id: new mongoose.Types.ObjectId()
  }));

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/farmers/${FARMER_ID}`,
    {
      method: "DELETE",
      headers: authHeaders()
    }
  );

  assert.equal(response.status, 409);
});
