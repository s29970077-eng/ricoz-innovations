
process.env.JWT_SECRET = "harvestiq-processing-test-secret";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const User = require("../models/User");
const Unit = require("../models/Unit");
const Booking = require("../models/Booking");
const ProcessingJob = require("../models/ProcessingJob");
const router = require("../routes/processingRoutes");

function makeUser() {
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
  app.use("/api/processing", router);

  const server = app.listen(0);
  await new Promise(resolve => server.once("listening", resolve));

  t.after(() => new Promise(resolve => server.close(resolve)));

  return `http://127.0.0.1:${server.address().port}`;
}

async function updateProcessingStatus(
  t,
  {
    unitOverrides = {},
    jobOverrides = {},
    conflict = null,
    status = "In Progress"
  } = {}
) {
  const admin = makeUser();
  const jobId = new mongoose.Types.ObjectId();
  const unitId = new mongoose.Types.ObjectId();
  const bookingId = new mongoose.Types.ObjectId();

  const job = {
    _id: jobId,
    unit: unitId,
    booking: bookingId,
    serviceType: "Cold Press Oil Extraction",
    status: "Pending",
    ...jobOverrides
  };

  const unit = {
    _id: unitId,
    services: ["Cold Press Oil Extraction"],
    status: "Available",
    assignedBooking: null,
    ...unitOverrides
  };

  t.mock.method(User, "findById", async id => {
    assert.equal(String(id), String(admin._id));
    return admin;
  });

  t.mock.method(ProcessingJob, "findById", async id => {
    assert.equal(String(id), String(jobId));
    return job;
  });
  t.mock.method(Booking, "findById", async id => ({
  _id: id,
  customerId: null
}));

  t.mock.method(Unit, "findById", async id => {
    assert.equal(String(id), String(unitId));
    return unit;
  });

  t.mock.method(ProcessingJob, "findOne", async () => conflict);

  t.mock.method(
    ProcessingJob,
    "findByIdAndUpdate",
    async (id, update) => ({
      ...job,
      ...update.$set
    })
  );

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/processing/${jobId}/status`,
    {
      method: "PATCH",
      headers: authHeaders(admin),
      body: JSON.stringify({ status })
    }
  );

  return {
    response,
    body: await response.json()
  };
}

// --------------------------------------------------
// UNIT ASSIGNMENT TESTS
// --------------------------------------------------

test("processing status rejects a unit that does not support the service", async t => {
  const { response, body } = await updateProcessingStatus(t, {
    unitOverrides: {
      services: ["Cleaning"]
    }
  });

  assert.equal(response.status, 400);
  assert.match(body.message, /does not support/i);
});

test("processing status rejects a unit that is On Route", async t => {
  const { response, body } = await updateProcessingStatus(t, {
    unitOverrides: {
      status: "On Route"
    }
  });

  assert.equal(response.status, 409);
  assert.match(body.message, /not available/i);
});

test("processing status rejects a unit reserved by another active job", async t => {
  const { response, body } = await updateProcessingStatus(t, {
    conflict: {
      _id: new mongoose.Types.ObjectId(),
      status: "In Progress"
    }
  });

  assert.equal(response.status, 409);
  assert.match(body.message, /already reserved/i);
});

test("processing status allows an Assigned unit for its matching booking", async t => {
  const bookingId = new mongoose.Types.ObjectId();

  const { response, body } = await updateProcessingStatus(t, {
    jobOverrides: {
      booking: bookingId
    },
    unitOverrides: {
      status: "Assigned",
      assignedBooking: bookingId
    }
  });

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.job.status, "In Progress");
});

test("processing status allows the current In Progress job to keep its Processing unit", async t => {
  const { response, body } = await updateProcessingStatus(t, {
    jobOverrides: {
      status: "In Progress"
    },
    unitOverrides: {
      status: "Processing"
    }
  });

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.job.status, "In Progress");
});

test("processing status allows a compatible Available unit", async t => {
  const { response, body } = await updateProcessingStatus(t);

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.job.status, "In Progress");
});

test("processing status rejects an Assigned unit linked to a different booking", async t => {
  const { response, body } = await updateProcessingStatus(t, {
    unitOverrides: {
      status: "Assigned",
      assignedBooking: new mongoose.Types.ObjectId()
    }
  });

  assert.equal(response.status, 409);
  assert.match(body.message, /not available/i);
});

// --------------------------------------------------
// PROCESSING STATUS LIFECYCLE TESTS
// --------------------------------------------------

test("processing status rejects Pending directly to Completed", async t => {
  const { response, body } = await updateProcessingStatus(t, {
    status: "Completed"
  });

  assert.equal(response.status, 409);
  assert.match(body.message, /cannot change/i);
});

test("processing status rejects reopening a Completed job", async t => {
  const { response, body } = await updateProcessingStatus(t, {
    jobOverrides: {
      status: "Completed"
    },
    status: "In Progress"
  });

  assert.equal(response.status, 409);
  assert.match(body.message, /cannot change/i);
});

test("processing status rejects reopening a Cancelled job", async t => {
  const { response, body } = await updateProcessingStatus(t, {
    jobOverrides: {
      status: "Cancelled"
    },
    status: "Pending"
  });

  assert.equal(response.status, 409);
  assert.match(body.message, /cannot change/i);
});

test("processing status allows Pending to Cancelled", async t => {
  const { response, body } = await updateProcessingStatus(t, {
    status: "Cancelled"
  });

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.job.status, "Cancelled");
});

test("processing status allows In Progress to Completed and sets completion date", async t => {
  const { response, body } = await updateProcessingStatus(t, {
    jobOverrides: {
      status: "In Progress"
    },
    status: "Completed"
  });

  assert.equal(response.status, 200);
  assert.equal(body.job.status, "Completed");
  assert.ok(body.job.completionDate);

  assert.ok(
    !Number.isNaN(new Date(body.job.completionDate).getTime())
  );
});

test("processing status preserves the existing completion date", async t => {
  const completionDate = new Date("2026-12-20T10:00:00.000Z");

  const { response, body } = await updateProcessingStatus(t, {
    jobOverrides: {
      status: "Completed",
      completionDate
    },
    status: "Completed"
  });

  assert.equal(response.status, 200);
  assert.equal(body.job.status, "Completed");

  assert.equal(
    new Date(body.job.completionDate).toISOString(),
    completionDate.toISOString()
  );
});

// --------------------------------------------------
// PROCESSING JOB DELETION TEST HELPER
// --------------------------------------------------

async function deleteProcessingJobRequest(t, existingJob = true) {
  const admin = makeUser();
  const jobId = new mongoose.Types.ObjectId();

  const job = existingJob
    ? {
        _id: jobId,
        status: "Pending"
      }
    : null;

  let deleteCalled = false;

  t.mock.method(User, "findById", async () => admin);

  t.mock.method(ProcessingJob, "findById", async id => {
    assert.equal(String(id), String(jobId));
    return job;
  });

  t.mock.method(ProcessingJob, "findByIdAndDelete", async () => {
    deleteCalled = true;
    return job;
  });

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/processing/${jobId}`,
    {
      method: "DELETE",
      headers: authHeaders(admin)
    }
  );

  return {
    response,
    body: await response.json(),
    deleteCalled
  };
}

// --------------------------------------------------
// PROCESSING JOB DELETION TESTS
// --------------------------------------------------

test("processing job deletion is blocked to preserve processing history", async t => {
  const { response, body, deleteCalled } =
    await deleteProcessingJobRequest(t, true);

  assert.equal(response.status, 409);
  assert.equal(body.success, false);
  assert.match(body.message, /cannot be deleted/i);
  assert.equal(deleteCalled, false);
});

test("processing job deletion returns 404 when the job does not exist", async t => {
  const { response, body, deleteCalled } =
    await deleteProcessingJobRequest(t, false);

  assert.equal(response.status, 404);
  assert.equal(body.success, false);
  assert.match(body.message, /not found/i);
  assert.equal(deleteCalled, false);
});

// --------------------------------------------------
// FARMER IDENTITY REGRESSION TESTS
// --------------------------------------------------

test("processing job creation rejects a farmer name that differs from the linked booking", async t => {
  const admin = makeUser();
  const bookingId = new mongoose.Types.ObjectId();

  const booking = {
    _id: bookingId,
    farmer: "Canonical Farmer",
    farmerId: null,
    service: "Cold Press Oil Extraction",
    crop: "Groundnut",
    quantity: 100,
    quantityUnit: "kg"
  };

  t.mock.method(User, "findById", async () => admin);
  t.mock.method(Booking, "findById", async id => {
    assert.equal(String(id), String(bookingId));
    return booking;
  });

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/processing`, {
    method: "POST",
    headers: authHeaders(admin),
    body: JSON.stringify({
      booking: String(bookingId),
      farmer: "Different Farmer"
    })
  });

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.match(body.message, /Farmer name must match the linked booking/i);
});

test("processing job update rejects a farmer name that differs from the linked booking", async t => {
  const admin = makeUser();
  const jobId = new mongoose.Types.ObjectId();
  const bookingId = new mongoose.Types.ObjectId();

  const job = {
    _id: jobId,
    booking: bookingId,
    farmer: "Canonical Farmer",
    farmerId: null,
    status: "Pending"
  };

  const booking = {
    _id: bookingId,
    farmer: "Canonical Farmer",
    farmerId: null
  };

  t.mock.method(User, "findById", async () => admin);
  t.mock.method(ProcessingJob, "findById", async id => {
    assert.equal(String(id), String(jobId));
    return job;
  });
  t.mock.method(Booking, "findById", async id => {
    assert.equal(String(id), String(bookingId));
    return booking;
  });

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/processing/${jobId}`,
    {
      method: "PUT",
      headers: authHeaders(admin),
      body: JSON.stringify({
        farmer: "Different Farmer"
      })
    }
  );

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.match(body.message, /Farmer name must match the linked booking/i);
});