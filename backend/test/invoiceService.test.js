const { test } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const Invoice = require("../models/Invoice");
const User = require("../models/User");
const Booking = require("../models/Booking");
const { syncInvoiceForPayment } = require("../invoiceService");

function makeId() {
  return new mongoose.Types.ObjectId();
}

function makePayment(overrides = {}) {
  return {
    _id: makeId(),
    customer: makeId(),
    booking: null,
    amount: 500,
    currency: "INR",
    paymentMethod: "UPI",
    transactionId: "TXN-TEST-001",
    status: "Completed",
    paymentDate: new Date("2026-12-28T10:00:00Z"),
    ...overrides
  };
}

function mockCustomer(t, customer) {
  t.mock.method(User, "findById", () => ({
    select: async () => customer
  }));
}

test("rejects a missing payment record", async () => {
  const result = await syncInvoiceForPayment(null);

  assert.equal(result.success, false);
  assert.match(result.message, /valid payment/i);
});

test("does not create an invoice for a Pending payment", async t => {
  const payment = makePayment({ status: "Pending" });

  t.mock.method(Invoice, "findOne", async () => null);
  const updateMock = t.mock.method(
    Invoice,
    "findOneAndUpdate",
    async () => {
      throw new Error("Invoice must not be created");
    }
  );

  const result = await syncInvoiceForPayment(payment);

  assert.equal(result.success, true);
  assert.equal(result.skipped, true);
  assert.equal(updateMock.mock.callCount(), 0);
});

test("creates a completed payment invoice with customer and booking details", async t => {
  const customerId = makeId();
  const bookingId = makeId();

  const customer = {
    _id: customerId,
    name: "Test Customer",
    email: "customer@example.com"
  };

  const booking = {
    _id: bookingId,
    bookingId: "BK-TEST-001",
    service: "Cold Press Oil Extraction"
  };

  const payment = makePayment({
    customer: customerId,
    booking: bookingId
  });

  mockCustomer(t, customer);
  t.mock.method(Invoice, "findOne", async () => null);
  t.mock.method(Booking, "findById", async id => {
    assert.equal(String(id), String(bookingId));
    return booking;
  });

  const savedInvoice = { _id: makeId() };

  const updateMock = t.mock.method(
    Invoice,
    "findOneAndUpdate",
    async (filter, update, options) => {
      assert.equal(String(filter.payment), String(payment._id));
      assert.equal(update.$set.invoiceNumber, `HI-INV-${String(payment._id).toUpperCase()}`);
      assert.equal(String(update.$set.customer), String(customerId));
      assert.equal(String(update.$set.booking), String(bookingId));
      assert.equal(update.$set.bookingId, "BK-TEST-001");
      assert.equal(update.$set.service, "Cold Press Oil Extraction");
      assert.equal(update.$set.customerName, "Test Customer");
      assert.equal(update.$set.customerEmail, "customer@example.com");
      assert.equal(update.$set.amount, 500);
      assert.equal(update.$set.status, "Paid");
      assert.equal(update.$set.reference, "TXN-TEST-001");
      assert.equal(update.$setOnInsert.issueDate, payment.paymentDate);
      assert.equal(options.upsert, true);
      assert.equal(options.new, true);
      return savedInvoice;
    }
  );

  const result = await syncInvoiceForPayment(payment);

  assert.equal(result.success, true);
  assert.equal(result.created, true);
  assert.equal(result.invoice, savedInvoice);
  assert.equal(updateMock.mock.callCount(), 1);
});

test("updates an existing invoice without changing its invoice number", async t => {
  const customerId = makeId();
  const payment = makePayment({
    customer: customerId,
    status: "Refunded"
  });

  const existingInvoice = {
    _id: makeId(),
    invoiceNumber: "HI-INV-ORIGINAL",
    customer: customerId
  };

  const customer = {
    _id: customerId,
    name: "Test Customer",
    email: "customer@example.com"
  };

  mockCustomer(t, customer);
  t.mock.method(Invoice, "findOne", async () => existingInvoice);

  const updatedInvoice = { ...existingInvoice, status: "Refunded" };

  const updateMock = t.mock.method(
    Invoice,
    "findOneAndUpdate",
    async (filter, update) => {
      assert.equal(update.$set.invoiceNumber, "HI-INV-ORIGINAL");
      assert.equal(update.$set.status, "Refunded");
      assert.equal(String(filter.payment), String(payment._id));
      return updatedInvoice;
    }
  );

  const result = await syncInvoiceForPayment(payment);

  assert.equal(result.success, true);
  assert.equal(result.created, false);
  assert.equal(result.invoice, updatedInvoice);
  assert.equal(updateMock.mock.callCount(), 1);
});

test("does not create an invoice when the customer is missing", async t => {
  const payment = makePayment({ customer: null });

  t.mock.method(Invoice, "findOne", async () => null);

  const updateMock = t.mock.method(
    Invoice,
    "findOneAndUpdate",
    async () => {
      throw new Error("Invoice must not be created");
    }
  );

  const result = await syncInvoiceForPayment(payment);

  assert.equal(result.success, false);
  assert.match(result.message, /not linked to a customer/i);
  assert.equal(updateMock.mock.callCount(), 0);
});

test("returns a safe failure when invoice persistence fails", async t => {
  const payment = makePayment();

  mockCustomer(t, {
    _id: payment.customer,
    name: "Test Customer",
    email: "customer@example.com"
  });

  t.mock.method(Invoice, "findOne", async () => null);
  t.mock.method(Invoice, "findOneAndUpdate", async () => {
    throw new Error("Simulated database error");
  });

  const originalError = console.error;
  t.mock.method(console, "error", () => {});

  const result = await syncInvoiceForPayment(payment);

  assert.equal(result.success, false);
  assert.match(result.message, /payment was saved/i);
});
