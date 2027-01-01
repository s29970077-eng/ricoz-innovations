process.env.JWT_SECRET = "harvestiq-booking-routes-test-secret";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const User = require("../models/User");
const Booking = require("../models/Booking");
const Service = require("../models/Service");
const Farmer = require("../models/Farmer");
const ProcessingJob = require("../models/ProcessingJob");
const router = require("../routes/bookingRoutes");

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

function makeCustomer() {
  return {
    _id: new mongoose.Types.ObjectId(),
    name: "Test Customer",
    email: "customer@example.com",
    role: "customer",
    isActive: true,
    assignedModules: [],
    permissions: {}
  };
}

function authHeaders(admin) {
  const token = jwt.sign(
    { id: String(admin._id), role: "admin" },
    process.env.JWT_SECRET
  );

  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json"
  };
}

function customerAuthHeaders(customer) {
  const token = jwt.sign(
    { id: String(customer._id), role: "customer" },
    process.env.JWT_SECRET
  );

  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json"
  };
}

async function startServer(t) {
  const app = express();
  app.use(express.json());
  app.use("/api/bookings", router);

  const server = app.listen(0);
  await new Promise(resolve => server.once("listening", resolve));

  t.after(() => new Promise(resolve => server.close(resolve)));

  return `http://127.0.0.1:${server.address().port}`;
}

function mockAdmin(t, admin) {
  t.mock.method(User, "findById", async id => {
    assert.equal(String(id), String(admin._id));
    return admin;
  });
}

function mockCustomer(t, customer) {
  t.mock.method(User, "findById", async id => {
    assert.equal(String(id), String(customer._id));
    return customer;
  });
}

// =====================================
// ADMIN BOOKING TESTS
// =====================================

test("booking deletion is blocked when processing jobs are linked", async t => {
  const admin = makeAdmin();
  const bookingId = new mongoose.Types.ObjectId();

  mockAdmin(t, admin);

  t.mock.method(ProcessingJob, "exists", async filter => {
    assert.equal(String(filter.booking), String(bookingId));
    return { _id: new mongoose.Types.ObjectId() };
  });

  const deleteMock = t.mock.method(
    Booking,
    "findByIdAndDelete",
    async () => {
      throw new Error("Booking must not be deleted");
    }
  );

  const baseUrl = await startServer(t);

  const response = await fetch(`${baseUrl}/api/bookings/${bookingId}`, {
    method: "DELETE",
    headers: authHeaders(admin)
  });

  const body = await response.json();

  assert.equal(response.status, 409);
  assert.equal(body.success, false);
  assert.match(body.message, /linked processing jobs/i);
  assert.equal(deleteMock.mock.callCount(), 0);
});

test("booking deletion is allowed when no processing jobs are linked", async t => {
  const admin = makeAdmin();
  const bookingId = new mongoose.Types.ObjectId();

  mockAdmin(t, admin);

  t.mock.method(ProcessingJob, "exists", async () => null);

  t.mock.method(Booking, "findByIdAndDelete", async id => {
    assert.equal(String(id), String(bookingId));
    return { _id: bookingId };
  });

  const baseUrl = await startServer(t);

  const response = await fetch(`${baseUrl}/api/bookings/${bookingId}`, {
    method: "DELETE",
    headers: authHeaders(admin)
  });

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.message, "Booking deleted successfully");
});

test("booking update rejects zero quantity", async t => {
  const admin = makeAdmin();
  const bookingId = new mongoose.Types.ObjectId();

  mockAdmin(t, admin);

  const updateMock = t.mock.method(
    Booking,
    "findByIdAndUpdate",
    async () => {
      throw new Error("Invalid update must not reach database");
    }
  );

  const baseUrl = await startServer(t);

  const response = await fetch(`${baseUrl}/api/bookings/${bookingId}`, {
    method: "PUT",
    headers: authHeaders(admin),
    body: JSON.stringify({ quantity: 0 })
  });

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.match(body.message, /greater than zero/i);
  assert.equal(updateMock.mock.callCount(), 0);
});

test("booking update rejects an unsupported status", async t => {
  const admin = makeAdmin();
  const bookingId = new mongoose.Types.ObjectId();

  mockAdmin(t, admin);

  const updateMock = t.mock.method(
    Booking,
    "findByIdAndUpdate",
    async () => {
      throw new Error("Invalid status must not reach database");
    }
  );

  const baseUrl = await startServer(t);

  const response = await fetch(`${baseUrl}/api/bookings/${bookingId}`, {
    method: "PUT",
    headers: authHeaders(admin),
    body: JSON.stringify({ status: "Processing" })
  });

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.match(body.message, /invalid booking status/i);
  assert.equal(updateMock.mock.callCount(), 0);
});

test("booking update rejects an invalid booking ID", async t => {
  const admin = makeAdmin();

  mockAdmin(t, admin);

  const baseUrl = await startServer(t);

  const response = await fetch(`${baseUrl}/api/bookings/invalid-id`, {
    method: "PUT",
    headers: authHeaders(admin),
    body: JSON.stringify({ quantity: 10 })
  });

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.match(body.message, /invalid booking id/i);
});

test("booking processing details cannot change after processing jobs are linked", async t => {
  const admin = makeAdmin();
  const bookingId = new mongoose.Types.ObjectId();

  mockAdmin(t, admin);

  t.mock.method(Booking, "findById", async id => {
    assert.equal(String(id), String(bookingId));
    return { _id: bookingId, customerId: null };
  });

  t.mock.method(ProcessingJob, "exists", async filter => {
    assert.equal(String(filter.booking), String(bookingId));
    return { _id: new mongoose.Types.ObjectId() };
  });

  const updateMock = t.mock.method(
    Booking,
    "findByIdAndUpdate",
    async () => {
      throw new Error("Linked booking must not be updated");
    }
  );

  const baseUrl = await startServer(t);

  const response = await fetch(`${baseUrl}/api/bookings/${bookingId}`, {
    method: "PUT",
    headers: authHeaders(admin),
    body: JSON.stringify({ quantity: 25 })
  });

  const body = await response.json();

  assert.equal(response.status, 409);
  assert.equal(body.success, false);
  assert.match(body.message, /linked processing jobs/i);
  assert.equal(updateMock.mock.callCount(), 0);
});

test("unrelated booking details can change when processing jobs are linked", async t => {
  const admin = makeAdmin();
  const bookingId = new mongoose.Types.ObjectId();

  mockAdmin(t, admin);

  t.mock.method(Booking, "findById", async () => ({
    _id: bookingId
  }));

  const updateMock = t.mock.method(
    Booking,
    "findByIdAndUpdate",
    async (id, updates, options) => {
      assert.equal(String(id), String(bookingId));
      assert.deepEqual(updates, { village: "Updated Village" });
      assert.equal(options.new, true);
      assert.equal(options.runValidators, true);

      return {
        _id: bookingId,
        village: "Updated Village"
      };
    }
  );

  const baseUrl = await startServer(t);

  const response = await fetch(`${baseUrl}/api/bookings/${bookingId}`, {
    method: "PUT",
    headers: authHeaders(admin),
    body: JSON.stringify({ village: "Updated Village" })
  });

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.booking.village, "Updated Village");
  assert.equal(updateMock.mock.callCount(), 1);
});
test("booking update rejects a farmer name that does not match the linked farmer profile", async t => {
  const admin = makeAdmin();
  const bookingId = new mongoose.Types.ObjectId();
  const farmerId = new mongoose.Types.ObjectId();

  mockAdmin(t, admin);

  t.mock.method(Booking, "findById", async () => ({
    _id: bookingId,
    customerId: null,
    farmerId,
    farmer: "Test Farmer"
  }));

  t.mock.method(ProcessingJob, "exists", async () => null);

  t.mock.method(Farmer, "findById", id => {
    assert.equal(String(id), String(farmerId));

    return {
      select: async () => ({
        _id: farmerId,
        name: "Test Farmer"
      })
    };
  });

  const updateMock = t.mock.method(
    Booking,
    "findByIdAndUpdate",
    async () => {
      throw new Error("Mismatched farmer name must not be saved");
    }
  );

  const baseUrl = await startServer(t);

  const response = await fetch(`${baseUrl}/api/bookings/${bookingId}`, {
    method: "PUT",
    headers: authHeaders(admin),
    body: JSON.stringify({ farmer: "Different Farmer" })
  });

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.match(body.message, /farmer name does not match/i);
  assert.equal(updateMock.mock.callCount(), 0);
});
test("booking update uses the selected farmer profile name when farmer ID changes", async t => {
  const admin = makeAdmin();
  const bookingId = new mongoose.Types.ObjectId();
  const oldFarmerId = new mongoose.Types.ObjectId();
  const newFarmerId = new mongoose.Types.ObjectId();

  mockAdmin(t, admin);

  t.mock.method(Booking, "findById", async () => ({
    _id: bookingId,
    customerId: null,
    farmerId: oldFarmerId,
    farmer: "Old Farmer"
  }));

  t.mock.method(ProcessingJob, "exists", async () => null);

  t.mock.method(Farmer, "findById", id => {
    assert.equal(String(id), String(newFarmerId));

    return {
      select: async fields => {
        assert.equal(fields, "_id name");

        return {
          _id: newFarmerId,
          name: "New Farmer"
        };
      }
    };
  });

  const updateMock = t.mock.method(
    Booking,
    "findByIdAndUpdate",
    async (id, updates) => {
      assert.equal(String(id), String(bookingId));
      assert.equal(updates.farmerId, String(newFarmerId));
      assert.equal(updates.farmer, "New Farmer");

      return {
        _id: bookingId,
        farmerId: newFarmerId,
        farmer: "New Farmer"
      };
    }
  );

  const baseUrl = await startServer(t);

  const response = await fetch(`${baseUrl}/api/bookings/${bookingId}`, {
    method: "PUT",
    headers: authHeaders(admin),
    body: JSON.stringify({
      farmerId: String(newFarmerId)
    })
  });

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.booking.farmer, "New Farmer");
  assert.equal(updateMock.mock.callCount(), 1);
});
test("booking update prevents changing a customer booking farmer reference", async t => {
  const admin = makeAdmin();
  const bookingId = new mongoose.Types.ObjectId();
  const customerId = new mongoose.Types.ObjectId();
  const anotherFarmerId = new mongoose.Types.ObjectId();

  mockAdmin(t, admin);

  t.mock.method(Booking, "findById", async () => ({
    _id: bookingId,
    customerId,
    farmerId: customerId,
    farmer: "Test Customer"
  }));

  t.mock.method(ProcessingJob, "exists", async () => null);

  const updateMock = t.mock.method(
    Booking,
    "findByIdAndUpdate",
    async () => {
      throw new Error("Customer booking farmer reference must not change");
    }
  );

  const baseUrl = await startServer(t);

  const response = await fetch(`${baseUrl}/api/bookings/${bookingId}`, {
    method: "PUT",
    headers: authHeaders(admin),
    body: JSON.stringify({
      farmerId: String(anotherFarmerId)
    })
  });

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.match(body.message, /customer booking farmer reference cannot be changed/i);
  assert.equal(updateMock.mock.callCount(), 0);
});

// =====================================
// ADMIN BOOKING CREATION TESTS
// =====================================

test("admin booking creation uses active service catalogue and ignores client pricing", async t => {
  const admin = makeAdmin();
  const farmerId = new mongoose.Types.ObjectId();

  mockAdmin(t, admin);

  t.mock.method(Service, "findOne", query => {
    assert.deepEqual(query, { name: "Cleaning" });

    return {
      collation: async options => {
        assert.deepEqual(options, { locale: "en", strength: 2 });

        return {
          name: "Cleaning",
          unit: "quintal",
          rate: 25,
          status: "Active"
        };
      }
    };
  });

  t.mock.method(Farmer, "findById", id => {
    assert.equal(String(id), String(farmerId));

    return {
      select: async fields => {
       assert.equal(fields, "_id name");
return {
  _id: farmerId,
  name: "Test Farmer"
};
      }
    };
  });

  let createdData;

  t.mock.method(Booking, "create", async data => {
    createdData = data;
    return data;
  });

  const baseUrl = await startServer(t);

  const response = await fetch(`${baseUrl}/api/bookings`, {
    method: "POST",
    headers: authHeaders(admin),
    body: JSON.stringify({
      farmer: "Test Farmer",
      farmerId: String(farmerId),
      service: "Cleaning",
      quantity: 5,
      quantityUnit: "batch",
      rate: 999999,
      village: "Test Village",
      date: "2026-12-28"
    })
  });

  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.success, true);
  assert.equal(createdData.service, "Cleaning");
  assert.equal(createdData.quantityUnit, "quintal");
  assert.equal(createdData.quantity, 5);
  assert.equal(Object.hasOwn(createdData, "rate"), false);
  assert.equal(Object.hasOwn(createdData, "amount"), false);
});

test("admin booking creation rejects inactive services", async t => {
  const admin = makeAdmin();

  mockAdmin(t, admin);

  t.mock.method(Service, "findOne", () => ({
    collation: async () => ({
      name: "Cleaning",
      unit: "kg",
      status: "Inactive"
    })
  }));

  const farmerMock = t.mock.method(
    Farmer,
    "findById",
    async () => {
      throw new Error("Farmer lookup must not happen for inactive services");
    }
  );

  const bookingMock = t.mock.method(
    Booking,
    "create",
    async () => {
      throw new Error("Inactive service booking must not be created");
    }
  );

  const baseUrl = await startServer(t);

  const response = await fetch(`${baseUrl}/api/bookings`, {
    method: "POST",
    headers: authHeaders(admin),
    body: JSON.stringify({
      farmer: "Test Farmer",
      farmerId: String(new mongoose.Types.ObjectId()),
      service: "Cleaning",
      quantity: 5,
      village: "Test Village",
      date: "2026-12-28"
    })
  });

  const body = await response.json();

  assert.equal(response.status, 409);
  assert.equal(body.success, false);
  assert.match(body.message, /not currently available/i);
  assert.equal(farmerMock.mock.callCount(), 0);
  assert.equal(bookingMock.mock.callCount(), 0);
});

// =====================================
// CUSTOMER BOOKING VALIDATION TESTS
// =====================================

test("customer booking rejects a missing idempotency key", async t => {
  const customer = makeCustomer();

  mockCustomer(t, customer);

  const existingBookingMock = t.mock.method(
    Booking,
    "findOne",
    async () => null
  );

  const createMock = t.mock.method(
    Booking,
    "create",
    async () => {
      throw new Error("Booking must not be created");
    }
  );

  const baseUrl = await startServer(t);

  const response = await fetch(`${baseUrl}/api/bookings/customer`, {
    method: "POST",
    headers: customerAuthHeaders(customer),
    body: JSON.stringify({})
  });

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.success, false);
  assert.match(body.message, /idempotency-key/i);
  assert.equal(existingBookingMock.mock.callCount(), 0);
  assert.equal(createMock.mock.callCount(), 0);
});

test("customer booking rejects invalid farm location", async t => {
  const customer = makeCustomer();

  mockCustomer(t, customer);

  const idempotencyKey =
    "123e4567-e89b-42d3-a456-426614174000";

  t.mock.method(Booking, "findOne", async () => null);

  const serviceMock = t.mock.method(
    Service,
    "findOne",
    () => {
      throw new Error("Service lookup must not happen");
    }
  );

  const createMock = t.mock.method(
    Booking,
    "create",
    async () => {
      throw new Error("Booking must not be created");
    }
  );

  const baseUrl = await startServer(t);

  const response = await fetch(`${baseUrl}/api/bookings/customer`, {
    method: "POST",
    headers: {
      ...customerAuthHeaders(customer),
      "Idempotency-Key": idempotencyKey
    },
    body: JSON.stringify({
      service: "Cleaning",
      quantity: 5,
      date: "2026-12-30",
      paymentMethod: "UPI",
      farmLocation: {
        state: "Karnataka",
        district: "Bengaluru",
        village: "Test Village",
        pinCode: "123",
        address: "Test Address",
        landmark: "Near Test Road"
      }
    })
  });

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.success, false);
  assert.match(body.message, /six-digit PIN/i);
  assert.equal(serviceMock.mock.callCount(), 0);
  assert.equal(createMock.mock.callCount(), 0);
});

test("customer duplicate booking request returns existing booking without creating another", async t => {
  const customer = makeCustomer();
  const idempotencyKey =
    "123e4567-e89b-42d3-a456-426614174000";

  const existingBooking = {
    _id: new mongoose.Types.ObjectId(),
    bookingId: "BK-EXISTING-001",
    customerId: customer._id,
    idempotencyKey,
    service: "Cleaning",
    quantity: 5,
    status: "Pending"
  };

  mockCustomer(t, customer);

  const findMock = t.mock.method(
    Booking,
    "findOne",
    async filter => {
      assert.equal(String(filter.customerId), String(customer._id));
      assert.equal(filter.idempotencyKey, idempotencyKey);
      return existingBooking;
    }
  );

  const createMock = t.mock.method(
    Booking,
    "create",
    async () => {
      throw new Error("Duplicate booking must not be created");
    }
  );

  const baseUrl = await startServer(t);

  const response = await fetch(`${baseUrl}/api/bookings/customer`, {
    method: "POST",
    headers: {
      ...customerAuthHeaders(customer),
      "Idempotency-Key": idempotencyKey
    },
    body: JSON.stringify({})
  });

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.duplicate, true);
  assert.equal(body.booking.bookingId, "BK-EXISTING-001");
  assert.equal(findMock.mock.callCount(), 1);
  assert.equal(createMock.mock.callCount(), 0);
});
test("customer can only retrieve their own bookings", async t => {
  const customer = makeCustomer();
  const ownBookings = [
    {
      _id: new mongoose.Types.ObjectId(),
      bookingId: "BK-CUSTOMER-001",
      customerId: customer._id
    }
  ];

  mockCustomer(t, customer);

  const findMock = t.mock.method(Booking, "find", filter => {
    assert.equal(String(filter.customerId), String(customer._id));

    return {
      sort: async sortOrder => {
        assert.deepEqual(sortOrder, { createdAt: -1 });
        return ownBookings;
      }
    };
  });

  const baseUrl = await startServer(t);

  const response = await fetch(
    `${baseUrl}/api/bookings/customer/my-bookings`,
    {
      headers: customerAuthHeaders(customer)
    }
  );

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.count, 1);
  assert.equal(body.bookings[0].bookingId, "BK-CUSTOMER-001");
  assert.equal(findMock.mock.callCount(), 1);
});
test("customer cannot request changes to another customer's booking", async t => {
  const customer = makeCustomer();
  const anotherBookingId = new mongoose.Types.ObjectId();

  mockCustomer(t, customer);

  const findMock = t.mock.method(
    Booking,
    "findOne",
    async filter => {
      assert.equal(String(filter._id), String(anotherBookingId));
      assert.equal(String(filter.customerId), String(customer._id));
      return null;
    }
  );

  const saveMock = t.mock.method(
    Booking.prototype,
    "save",
    async () => {
      throw new Error("Unauthorized booking must not be modified");
    }
  );

  const baseUrl = await startServer(t);

  const response = await fetch(
    `${baseUrl}/api/bookings/customer/${anotherBookingId}/request`,
    {
      method: "POST",
      headers: customerAuthHeaders(customer),
      body: JSON.stringify({
        requestType: "Cancellation",
        message: "Please cancel this booking."
      })
    }
  );

  const body = await response.json();

  assert.equal(response.status, 404);
  assert.equal(body.success, false);
  assert.match(body.message, /not found in your account/i);
  assert.equal(findMock.mock.callCount(), 1);
  assert.equal(saveMock.mock.callCount(), 0);
});
test("customer cannot submit a second request while one is pending", async t => {
  const customer = makeCustomer();
  const bookingId = new mongoose.Types.ObjectId();

  const booking = {
    _id: bookingId,
    customerId: customer._id,
    status: "Pending",
    customerRequests: [
      {
        requestType: "Change",
        message: "Please change my booking date.",
        status: "Pending"
      }
    ],
    save: async () => {
      throw new Error("Duplicate request must not be saved");
    }
  };

  mockCustomer(t, customer);

  const findMock = t.mock.method(
    Booking,
    "findOne",
    async filter => {
      assert.equal(String(filter._id), String(bookingId));
      assert.equal(String(filter.customerId), String(customer._id));
      return booking;
    }
  );

  const baseUrl = await startServer(t);

  const response = await fetch(
    `${baseUrl}/api/bookings/customer/${bookingId}/request`,
    {
      method: "POST",
      headers: customerAuthHeaders(customer),
      body: JSON.stringify({
        requestType: "Cancellation",
        message: "Please cancel my booking."
      })
    }
  );

  const body = await response.json();

  assert.equal(response.status, 409);
  assert.equal(body.success, false);
  assert.match(body.message, /already have a pending request/i);
  assert.equal(findMock.mock.callCount(), 1);
  assert.equal(booking.customerRequests.length, 1);
});

// =====================================
// SERVICE / QUANTITY UNIT UPDATE TESTS
// =====================================

test("booking update adopts the configured unit when changing to an active service", async t => {
  const bookingId = new mongoose.Types.ObjectId();
  const existingBooking = {
    _id: bookingId,
    service: "Cleaning",
    status: "Pending",
    customerId: null
  };

  const { response, updateMock } =
    await setupServiceBookingUpdate(t, {
      bookingId,
      existingBooking,
      lookupName: "Cold Press Oil Extraction",
      selectedService: {
        name: "Cold Press Oil Extraction",
        unit: "quintal",
        status: "Active"
      },
      requestBody: {
        service: "Cold Press Oil Extraction"
      },
      expectedUpdates: {
        service: "Cold Press Oil Extraction",
        quantityUnit: "quintal"
      }
    });

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.booking.quantityUnit, "quintal");
  assert.equal(updateMock.mock.callCount(), 1);
});

test("booking update rejects a service that does not exist", async t => {
  const bookingId = new mongoose.Types.ObjectId();

  const { response, updateMock } =
    await setupServiceBookingUpdate(t, {
      bookingId,
      existingBooking: {
        _id: bookingId,
        service: "Cleaning",
        status: "Pending",
        customerId: null
      },
      lookupName: "Unknown Service",
      selectedService: null,
      requestBody: {
        service: "Unknown Service"
      }
    });

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.match(body.message, /service was not found/i);
  assert.equal(updateMock.mock.callCount(), 0);
});

test("booking update rejects assigning an inactive service", async t => {
  const bookingId = new mongoose.Types.ObjectId();

  const { response, updateMock } =
    await setupServiceBookingUpdate(t, {
      bookingId,
      existingBooking: {
        _id: bookingId,
        service: "Cleaning",
        status: "Pending",
        customerId: null
      },
      lookupName: "Dehydration",
      selectedService: {
        name: "Dehydration",
        unit: "kg",
        status: "Inactive"
      },
      requestBody: {
        service: "Dehydration"
      }
    });

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.match(body.message, /only active services/i);
  assert.equal(updateMock.mock.callCount(), 0);
});

test("booking update rejects a quantity unit that conflicts with the selected service", async t => {
  const bookingId = new mongoose.Types.ObjectId();

  const { response, updateMock } =
    await setupServiceBookingUpdate(t, {
      bookingId,
      existingBooking: {
        _id: bookingId,
        service: "Cleaning",
        status: "Pending",
        customerId: null
      },
      lookupName: "Cold Press Oil Extraction",
      selectedService: {
        name: "Cold Press Oil Extraction",
        unit: "quintal",
        status: "Active"
      },
      requestBody: {
        service: "Cold Press Oil Extraction",
        quantityUnit: "kg"
      }
    });

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.match(body.message, /uses quintal/i);
  assert.equal(updateMock.mock.callCount(), 0);
});

test("booking update validates a unit-only change against the existing service", async t => {
  const bookingId = new mongoose.Types.ObjectId();

  const { response, updateMock } =
    await setupServiceBookingUpdate(t, {
      bookingId,
      existingBooking: {
        _id: bookingId,
        service: "Cleaning",
        status: "Pending",
        customerId: null
      },
      lookupName: "Cleaning",
      selectedService: {
        name: "Cleaning",
        unit: "kg",
        status: "Active"
      },
      requestBody: {
        quantityUnit: "quintal"
      }
    });

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.match(body.message, /uses kg/i);
  assert.equal(updateMock.mock.callCount(), 0);
});

async function setupServiceBookingUpdate(t, options) {
  const admin = makeAdmin();
  mockAdmin(t, admin);

  t.mock.method(Booking, "findById", async id => {
    assert.equal(String(id), String(options.bookingId));
    return options.existingBooking;
  });

  t.mock.method(ProcessingJob, "exists", async filter => {
    assert.equal(String(filter.booking), String(options.bookingId));
    return null;
  });

  t.mock.method(Service, "findOne", async filter => {
    assert.equal(filter.name, options.lookupName);
    return options.selectedService;
  });

  const updateMock = t.mock.method(
    Booking,
    "findByIdAndUpdate",
    async (id, updates, updateOptions) => {
      assert.equal(String(id), String(options.bookingId));

      if (options.expectedUpdates) {
        assert.deepEqual(updates, options.expectedUpdates);
        assert.equal(updateOptions.new, true);
        assert.equal(updateOptions.runValidators, true);
      }

      return {
        ...options.existingBooking,
        ...updates
      };
    }
  );

  const baseUrl = await startServer(t);

  const response = await fetch(
    `${baseUrl}/api/bookings/${options.bookingId}`,
    {
      method: "PUT",
      headers: authHeaders(admin),
      body: JSON.stringify(options.requestBody)
    }
  );

  return { response, updateMock };
}
