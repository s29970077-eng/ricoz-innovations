
process.env.JWT_SECRET = "harvestiq-payment-test-secret";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const User = require("../models/User");
const Payment = require("../models/Payment");
const Invoice = require("../models/Invoice");
const invoiceService = require("../invoiceService");
const router = require("../routes/paymentRoutes");

function makeAdmin() {
  return {
    _id: new mongoose.Types.ObjectId(),
    name: "Test Admin",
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

async function startTestServer(t) {
  const app = express();
  app.use(express.json());
  app.use("/api/payments", router);

  const server = app.listen(0);
  await new Promise(resolve => server.once("listening", resolve));

  t.after(() => new Promise(resolve => server.close(resolve)));

  return `http://127.0.0.1:${server.address().port}`;
}

async function makeRequest(t, path, options = {}) {
  const admin = makeAdmin();

  t.mock.method(User, "findById", async id => {
    assert.equal(String(id), String(admin._id));
    return admin;
  });

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      ...authHeaders(admin),
      ...(options.headers || {})
    }
  });

  return {
    response,
    body: await response.json()
  };
}

function makePayment(overrides = {}) {
  return {
    _id: new mongoose.Types.ObjectId(),
    amount: 500,
    status: "Pending",
    paymentMethod: "UPI",
    paymentDate: null,
    ...overrides
  };
}

function mockInvoiceSync(t) {
  t.mock.method(
    invoiceService,
    "syncInvoiceForPayment",
    async () => ({
      success: true,
      skipped: true,
      message: "Invoice synchronization mocked for route test."
    })
  );
}

// =====================================
// AMOUNT VALIDATION
// =====================================

test("payment creation rejects zero amount", async t => {
  const { response, body } = await makeRequest(t, "/api/payments", {
    method: "POST",
    body: JSON.stringify({ amount: 0 })
  });

  assert.equal(response.status, 400);
  assert.match(body.message, /greater than zero/i);
});

test("payment creation rejects negative amount", async t => {
  const { response } = await makeRequest(t, "/api/payments", {
    method: "POST",
    body: JSON.stringify({ amount: -10 })
  });

  assert.equal(response.status, 400);
});

test("payment creation rejects invalid amount text", async t => {
  const { response } = await makeRequest(t, "/api/payments", {
    method: "POST",
    body: JSON.stringify({ amount: "invalid" })
  });

  assert.equal(response.status, 400);
});

// =====================================
// STATUS PROTECTION
// =====================================

test("payment PUT rejects direct status changes", async t => {
  const paymentId = new mongoose.Types.ObjectId();

  const { response, body } = await makeRequest(
    t,
    `/api/payments/${paymentId}`,
    {
      method: "PUT",
      body: JSON.stringify({ status: "Completed" })
    }
  );

  assert.equal(response.status, 400);
  assert.match(body.message, /dedicated status endpoint/i);
});

test("Pending payment can transition to Completed", async t => {
  const payment = makePayment();
  let savedUpdate;

  mockInvoiceSync(t);

  t.mock.method(Payment, "findById", async id => {
    assert.equal(String(id), String(payment._id));
    return payment;
  });

  t.mock.method(Payment, "findByIdAndUpdate", async (id, update) => {
    savedUpdate = update;
    return { ...payment, ...update.$set };
  });

  const { response, body } = await makeRequest(
    t,
    `/api/payments/${payment._id}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status: "Completed" })
    }
  );

  assert.equal(response.status, 200);
  assert.equal(body.payment.status, "Completed");
  assert.ok(savedUpdate.$set.paymentDate instanceof Date);
});

test("Pending payment can transition to Failed", async t => {
  const payment = makePayment();

  mockInvoiceSync(t);

  t.mock.method(Payment, "findById", async () => payment);

  t.mock.method(Payment, "findByIdAndUpdate", async (id, update) => ({
    ...payment,
    ...update.$set
  }));

  const { response, body } = await makeRequest(
    t,
    `/api/payments/${payment._id}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status: "Failed" })
    }
  );

  assert.equal(response.status, 200);
  assert.equal(body.payment.status, "Failed");
});

test("Completed payment cannot transition back to Pending", async t => {
  const payment = makePayment({ status: "Completed" });

  t.mock.method(Payment, "findById", async () => payment);

  const { response, body } = await makeRequest(
    t,
    `/api/payments/${payment._id}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status: "Pending" })
    }
  );

  assert.equal(response.status, 409);
  assert.match(body.message, /invalid payment status transition/i);
});

test("Completed payment can transition to Refunded", async t => {
  const originalDate = new Date("2026-12-20T10:00:00.000Z");
  const payment = makePayment({
    status: "Completed",
    paymentDate: originalDate
  });

  let savedUpdate;

  mockInvoiceSync(t);

  t.mock.method(Payment, "findById", async () => payment);

  t.mock.method(Payment, "findByIdAndUpdate", async (id, update) => {
    savedUpdate = update;
    return { ...payment, ...update.$set };
  });

  const { response, body } = await makeRequest(
    t,
    `/api/payments/${payment._id}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status: "Refunded" })
    }
  );

  assert.equal(response.status, 200);
  assert.equal(body.payment.status, "Refunded");
  assert.equal(savedUpdate.$set.paymentDate, undefined);
});

test("repeating the current status does not overwrite payment date", async t => {
  const originalDate = new Date("2026-12-20T10:00:00.000Z");
  const payment = makePayment({
    status: "Completed",
    paymentDate: originalDate
  });

  t.mock.method(Payment, "findById", async id => {
    assert.equal(String(id), String(payment._id));
    return payment;
  });

  const { response, body } = await makeRequest(
    t,
    `/api/payments/${payment._id}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status: "Completed" })
    }
  );

  assert.equal(response.status, 200);
  assert.equal(body.payment.paymentDate, originalDate.toISOString());
});

// =====================================
// PAYMENT HISTORY PROTECTION
// =====================================

test("payment records cannot be physically deleted", async t => {
  const payment = makePayment();

  t.mock.method(Payment, "findById", async () => payment);

  t.mock.method(Invoice, "findOne", () => ({
    select: async () => null
  }));

  const { response, body } = await makeRequest(
    t,
    `/api/payments/${payment._id}`,
    { method: "DELETE" }
  );

  assert.equal(response.status, 409);
  assert.match(body.message, /financial history must be preserved/i);
});

test("delete returns 404 for a missing payment", async t => {
  const paymentId = new mongoose.Types.ObjectId();

  t.mock.method(Payment, "findById", async () => null);

  const { response, body } = await makeRequest(
    t,
    `/api/payments/${paymentId}`,
    { method: "DELETE" }
  );

  assert.equal(response.status, 404);
  assert.match(body.message, /not found/i);
});

// =====================================
// RAZORPAY STATUS PROTECTION
// =====================================

for (const targetStatus of ["Completed", "Failed", "Refunded"]) {
  test(`Razorpay payment cannot be manually changed to ${targetStatus}`, async t => {
    const payment = makePayment({
      gateway: "Razorpay",
      gatewayOrderId: "order_test_123",
      status: "Pending"
    });

    t.mock.method(Payment, "findById", async () => payment);

    const updateSpy = t.mock.method(
      Payment,
      "findByIdAndUpdate",
      async () => {
        throw new Error("Razorpay payment must not be manually updated.");
      }
    );

    const { response, body } = await makeRequest(
      t,
      `/api/payments/${payment._id}/status`,
      {
        method: "PATCH",
        body: JSON.stringify({ status: targetStatus })
      }
    );

    assert.equal(response.status, 403);
    assert.match(body.message, /server-side gateway verification/i);
    assert.equal(updateSpy.mock.calls.length, 0);
  });
}
