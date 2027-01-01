process.env.JWT_SECRET = "harvestiq-admin-vendor-test-secret";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const User = require("../models/User");
const router = require("../routes/adminRoutes");

const ADMIN_ID = new mongoose.Types.ObjectId();
const VENDOR_ID = new mongoose.Types.ObjectId();

function makeUser(overrides = {}) {
  return {
    _id: ADMIN_ID,
    name: "Test Admin",
    email: "admin@example.com",
    role: "admin",
    isActive: true,
    assignedModules: [],
    permissions: {},
    ...overrides
  };
}

function makeVendor(overrides = {}) {
  return {
    _id: VENDOR_ID,
    name: "Test Vendor",
    email: "vendor@example.com",
    role: "vendor",
    vendorApprovalStatus: "pending",
    isActive: false,
    staffRole: null,
    assignedModules: [],
    permissions: {},
    createdAt: new Date("2026-12-28T10:00:00Z"),
    save: async function () {},
    ...overrides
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
  t.mock.method(User, "findById", async id => {
    assert.equal(String(id), String(user._id));
    return user;
  });
}

async function startTestServer(t) {
  const app = express();
  app.use(express.json());
  app.use("/api/admin", router);

  const server = app.listen(0);
  await new Promise(resolve => server.once("listening", resolve));

  t.after(() => new Promise(resolve => server.close(resolve)));

  return `http://127.0.0.1:${server.address().port}`;
}

test("vendor management rejects unauthenticated requests", async t => {
  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/admin/vendors`);

  assert.equal(response.status, 401);
});

test("vendor management rejects non-admin users", async t => {
  const staff = makeUser({
    role: "staff",
    _id: new mongoose.Types.ObjectId()
  });

  mockAuthenticatedUser(t, staff);

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/admin/vendors`, {
    headers: authHeaders(staff)
  });

  assert.equal(response.status, 403);
});

test("admin can list vendors with approval and account status", async t => {
  const admin = makeUser();
  const vendor = makeVendor();

  mockAuthenticatedUser(t, admin);

  let receivedQuery;

  t.mock.method(User, "find", query => {
    receivedQuery = query;
    return {
      sort: async sort => {
        assert.deepEqual(sort, { createdAt: -1 });
        return [vendor];
      }
    };
  });

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/admin/vendors`, {
    headers: authHeaders(admin)
  });

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.deepEqual(receivedQuery, { role: "vendor" });
  assert.equal(body.vendors.length, 1);
  assert.equal(body.vendors[0].vendorApprovalStatus, "pending");
  assert.equal(body.vendors[0].isActive, false);
  assert.equal(body.vendors[0].email, vendor.email);
});

test("admin can list only pending vendors", async t => {
  const admin = makeUser();
  const vendor = makeVendor();

  mockAuthenticatedUser(t, admin);

  let receivedQuery;

  t.mock.method(User, "find", query => {
    receivedQuery = query;
    return {
      sort: async () => [vendor]
    };
  });

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/admin/vendors/pending`,
    { headers: authHeaders(admin) }
  );

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(receivedQuery, {
    role: "vendor",
    vendorApprovalStatus: "pending"
  });
  assert.equal(body.vendors.length, 1);
  assert.equal(body.vendors[0].vendorApprovalStatus, "pending");
});

test("admin approval activates a vendor account", async t => {
  const admin = makeUser();
  const vendor = makeVendor();

  mockAuthenticatedUser(t, admin);

  t.mock.method(User, "findOne", async query => {
    assert.deepEqual(query, {
      _id: String(VENDOR_ID),
      role: "vendor"
    });
    return vendor;
  });

  let saveCalled = false;
  vendor.save = async () => {
    saveCalled = true;
  };

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/admin/vendors/${VENDOR_ID}/approve`,
    {
      method: "PATCH",
      headers: authHeaders(admin)
    }
  );

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(saveCalled, true);
  assert.equal(vendor.vendorApprovalStatus, "approved");
  assert.equal(vendor.isActive, true);
  assert.equal(body.vendor.vendorApprovalStatus, "approved");
});

test("vendor approval rejects an invalid vendor ID", async t => {
  const admin = makeUser();
  mockAuthenticatedUser(t, admin);

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/admin/vendors/not-a-valid-id/approve`,
    {
      method: "PATCH",
      headers: authHeaders(admin)
    }
  );

  assert.equal(response.status, 400);
});

test("admin rejection marks vendor rejected and inactive", async t => {
  const admin = makeUser();
  const vendor = makeVendor({
    vendorApprovalStatus: "rejected",
    isActive: false
  });

  mockAuthenticatedUser(t, admin);

  t.mock.method(User, "findOneAndUpdate", async (query, update, options) => {
    assert.deepEqual(query, {
      _id: String(VENDOR_ID),
      role: "vendor"
    });
    assert.deepEqual(update, {
      $set: {
        vendorApprovalStatus: "rejected",
        isActive: false
      }
    });
    assert.equal(options.new, true);
    assert.equal(options.runValidators, true);
    return vendor;
  });

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/admin/vendors/${VENDOR_ID}/reject`,
    {
      method: "PATCH",
      headers: authHeaders(admin)
    }
  );

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.vendor.vendorApprovalStatus, "rejected");
  assert.equal(body.vendor.isActive, false);
});

test("vendor status endpoint rejects non-boolean isActive values", async t => {
  const admin = makeUser();
  mockAuthenticatedUser(t, admin);

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/admin/vendors/${VENDOR_ID}/status`,
    {
      method: "PATCH",
      headers: authHeaders(admin),
      body: JSON.stringify({ isActive: "false" })
    }
  );

  assert.equal(response.status, 400);
});

test("admin can deactivate an approved vendor", async t => {
  const admin = makeUser();
  const vendor = makeVendor({
    vendorApprovalStatus: "approved",
    isActive: false
  });

  mockAuthenticatedUser(t, admin);

  t.mock.method(User, "findOneAndUpdate", async (query, update) => {
    assert.deepEqual(query, {
      _id: String(VENDOR_ID),
      role: "vendor",
      vendorApprovalStatus: "approved"
    });
    assert.deepEqual(update, {
      $set: { isActive: false }
    });
    return vendor;
  });

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/admin/vendors/${VENDOR_ID}/status`,
    {
      method: "PATCH",
      headers: authHeaders(admin),
      body: JSON.stringify({ isActive: false })
    }
  );

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.vendor.isActive, false);
});

test("available vendor list filters for approved active accounts", async t => {
  const admin = makeUser();
  const vendor = {
    _id: VENDOR_ID,
    name: "Approved Vendor",
    email: "approved@example.com"
  };

  mockAuthenticatedUser(t, admin);

  let receivedQuery;

  t.mock.method(User, "find", query => {
    receivedQuery = query;

    return {
      select(fields) {
        assert.equal(fields, "name email");
        return this;
      },
      sort: async sort => {
        assert.deepEqual(sort, { name: 1 });
        return [vendor];
      }
    };
  });

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/admin/vendors/available`,
    { headers: authHeaders(admin) }
  );

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.deepEqual(receivedQuery, {
    role: "vendor",
    vendorApprovalStatus: "approved",
    isActive: true
  });
  assert.equal(body.count, 1);
  assert.equal(body.vendors[0].name, "Approved Vendor");
});

test("approved vendor status endpoint does not update pending accounts", async t => {
  const admin = makeUser();
  mockAuthenticatedUser(t, admin);

  t.mock.method(User, "findOneAndUpdate", async query => {
    assert.equal(query.vendorApprovalStatus, "approved");
    return null;
  });

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/admin/vendors/${VENDOR_ID}/status`,
    {
      method: "PATCH",
      headers: authHeaders(admin),
      body: JSON.stringify({ isActive: true })
    }
  );

  assert.equal(response.status, 404);
});

const Booking = require("../models/Booking");

const ASSIGNMENT_BOOKING_ID = new mongoose.Types.ObjectId();
const ASSIGNMENT_VENDOR_ID = new mongoose.Types.ObjectId();

function assignmentAdmin() {
  return {
    _id: ADMIN_ID,
    name: "Test Admin",
    email: "admin@example.com",
    role: "admin",
    isActive: true,
    assignedModules: [],
    permissions: {}
  };
}

function assignmentVendor(overrides = {}) {
  return {
    _id: ASSIGNMENT_VENDOR_ID,
    name: "Approved Vendor",
    email: "approved@example.com",
    role: "vendor",
    vendorApprovalStatus: "approved",
    isActive: true,
    ...overrides
  };
}

async function assignmentRequest(t, path, options = {}) {
  const admin = assignmentAdmin();

  t.mock.method(User, "findById", async id => {
    assert.equal(String(id), String(admin._id));
    return admin;
  });

  const baseUrl = await startTestServer(t);

  return fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      ...authHeaders(admin),
      ...(options.headers || {})
    }
  });
}

test("admin assigns a Pending booking to an approved active vendor", async t => {
  const vendor = assignmentVendor();
  const booking = {
    _id: ASSIGNMENT_BOOKING_ID,
    status: "Pending",
    vendorId: vendor._id
  };

  t.mock.method(User, "findOne", async query => {
    assert.deepEqual(query, {
      _id: String(ASSIGNMENT_VENDOR_ID),
      role: "vendor",
      vendorApprovalStatus: "approved",
      isActive: true
    });
    return vendor;
  });

  t.mock.method(Booking, "findOneAndUpdate", async (query, update, options) => {
    assert.deepEqual(query, {
      _id: String(ASSIGNMENT_BOOKING_ID),
      status: { $in: ["Pending", "Confirmed"] }
    });
    assert.deepEqual(update, {
      $set: { vendorId: vendor._id }
    });
    assert.equal(options.new, true);
    assert.equal(options.runValidators, true);
    return booking;
  });

  const response = await assignmentRequest(
    t,
    `/api/admin/bookings/${ASSIGNMENT_BOOKING_ID}/assign`,
    {
      method: "PATCH",
      body: JSON.stringify({ vendorId: String(ASSIGNMENT_VENDOR_ID) })
    }
  );

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(String(body.booking.vendorId), String(vendor._id));
  assert.equal(String(body.vendor.id), String(vendor._id));
  assert.equal(body.vendor.name, vendor.name);
});

test("admin cannot assign a booking to an unapproved or inactive vendor", async t => {
  t.mock.method(User, "findOne", async () => null);

  const bookingUpdate = t.mock.method(
    Booking,
    "findOneAndUpdate",
    async () => assert.fail("Booking must not be updated")
  );

  const response = await assignmentRequest(
    t,
    `/api/admin/bookings/${ASSIGNMENT_BOOKING_ID}/assign`,
    {
      method: "PATCH",
      body: JSON.stringify({ vendorId: String(ASSIGNMENT_VENDOR_ID) })
    }
  );

  const body = await response.json();

  assert.equal(response.status, 404);
  assert.match(body.message, /approved and active vendor/i);
  assert.equal(bookingUpdate.mock.callCount(), 0);
});

test("vendor assignment rejects an invalid booking ID", async t => {
  const response = await assignmentRequest(
    t,
    "/api/admin/bookings/not-a-valid-id/assign",
    {
      method: "PATCH",
      body: JSON.stringify({ vendorId: String(ASSIGNMENT_VENDOR_ID) })
    }
  );

  assert.equal(response.status, 400);
});

test("vendor assignment rejects an invalid vendor ID", async t => {
  const response = await assignmentRequest(
    t,
    `/api/admin/bookings/${ASSIGNMENT_BOOKING_ID}/assign`,
    {
      method: "PATCH",
      body: JSON.stringify({ vendorId: "invalid-vendor-id" })
    }
  );

  assert.equal(response.status, 400);
});

test("vendor assignment returns 404 when the booking does not exist", async t => {
  t.mock.method(User, "findOne", async () => assignmentVendor());
  t.mock.method(Booking, "findOneAndUpdate", async () => null);
  t.mock.method(Booking, "findById", async () => null);

  const response = await assignmentRequest(
    t,
    `/api/admin/bookings/${ASSIGNMENT_BOOKING_ID}/assign`,
    {
      method: "PATCH",
      body: JSON.stringify({ vendorId: String(ASSIGNMENT_VENDOR_ID) })
    }
  );

  assert.equal(response.status, 404);
});

test("vendor reassignment is blocked for bookings outside Pending and Confirmed", async t => {
  t.mock.method(User, "findOne", async () => assignmentVendor());

  t.mock.method(Booking, "findOneAndUpdate", async () => null);
  t.mock.method(Booking, "findById", async () => ({
    _id: ASSIGNMENT_BOOKING_ID,
    status: "In Progress"
  }));

  const response = await assignmentRequest(
    t,
    `/api/admin/bookings/${ASSIGNMENT_BOOKING_ID}/assign`,
    {
      method: "PATCH",
      body: JSON.stringify({ vendorId: String(ASSIGNMENT_VENDOR_ID) })
    }
  );

  const body = await response.json();

  assert.equal(response.status, 409);
  assert.match(body.message, /In Progress/);
});

test("admin can assign a Confirmed booking to an approved active vendor", async t => {
  const vendor = assignmentVendor();
  const booking = {
    _id: ASSIGNMENT_BOOKING_ID,
    status: "Confirmed",
    vendorId: vendor._id
  };

  t.mock.method(User, "findOne", async () => vendor);
  t.mock.method(Booking, "findOneAndUpdate", async query => {
    assert.deepEqual(query.status, {
      $in: ["Pending", "Confirmed"]
    });
    return booking;
  });

  const response = await assignmentRequest(
    t,
    `/api/admin/bookings/${ASSIGNMENT_BOOKING_ID}/assign`,
    {
      method: "PATCH",
      body: JSON.stringify({ vendorId: String(ASSIGNMENT_VENDOR_ID) })
    }
  );

  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.success, true);
  assert.equal(body.booking.status, "Confirmed");
});

const STAFF_TEST_ID = new mongoose.Types.ObjectId();

function staffAdmin() {
  return makeUser({
    _id: new mongoose.Types.ObjectId()
  });
}

async function staffAdminRequest(t, path, options = {}) {
  const admin = staffAdmin();
  mockAuthenticatedUser(t, admin);
  const baseUrl = await startTestServer(t);

  return fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      ...authHeaders(admin),
      ...(options.headers || {})
    }
  });
}

test("staff creation enforces staff role and designation permission limits", async t => {
  let createdData;

  t.mock.method(User, "findOne", async () => null);

  t.mock.method(User, "create", async data => {
    createdData = data;
    return {
      _id: STAFF_TEST_ID,
      ...data,
      createdAt: new Date()
    };
  });

  const response = await staffAdminRequest(t, "/api/admin/staff", {
    method: "POST",
    body: JSON.stringify({
      name: "Test Staff",
      email: "staff@example.com",
      password: "SecurePass123",
      role: "admin",
      staffRole: "Manager",
      assignedModules: ["units", "support", "payments"],
      permissions: {
        units: { edit: true, delete: true },
        support: { view: true, add: true, edit: true, delete: true },
        payments: { view: false }
      }
    })
  });

  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.success, true);
  assert.equal(createdData.role, "staff");
  assert.equal(createdData.staffRole, "Manager");
  assert.deepEqual(createdData.permissions.units, {
    view: true, add: false, edit: false, delete: false
  });
  assert.deepEqual(createdData.permissions.support, {
    view: true, add: true, edit: true, delete: false
  });
  assert.equal(createdData.permissions.payments.view, false);
});

test("staff creation rejects invalid modules without creating an account", async t => {
  const createMock = t.mock.method(User, "create", async () => {
    assert.fail("Invalid modules must not create a staff account");
  });

  const response = await staffAdminRequest(t, "/api/admin/staff", {
    method: "POST",
    body: JSON.stringify({
      name: "Test Staff",
      email: "staff@example.com",
      password: "SecurePass123",
      staffRole: "Manager",
      assignedModules: ["admin"]
    })
  });

  assert.equal(response.status, 400);
  assert.equal(createMock.mock.callCount(), 0);
});

test("staff profile update cannot change account role, password or active status", async t => {
  const staff = {
    _id: STAFF_TEST_ID,
    name: "Original Name",
    email: "staff@example.com",
    role: "staff",
    staffRole: "Viewer",
    assignedModules: ["farmers"],
    permissions: {},
    isActive: true,
    save: async function () {}
  };

  t.mock.method(User, "findOne", async query => {
    assert.deepEqual(query, {
      _id: String(STAFF_TEST_ID),
      role: "staff"
    });
    return staff;
  });

  const response = await staffAdminRequest(
    t,
    `/api/admin/staff/${STAFF_TEST_ID}`,
    {
      method: "PATCH",
      body: JSON.stringify({
        name: "Updated Staff",
        role: "admin",
        password: "ChangedPass123",
        isActive: false
      })
    }
  );

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(staff.name, "Updated Staff");
  assert.equal(staff.role, "staff");
  assert.equal(staff.isActive, true);
  assert.equal(staff.password, undefined);
});

test("staff permission update cannot grant support delete permission", async t => {
  const staff = {
    _id: STAFF_TEST_ID,
    role: "staff",
    staffRole: "Manager",
    assignedModules: ["support"],
    permissions: {
      support: { view: false, add: false, edit: false, delete: false }
    },
    save: async function () {}
  };

  t.mock.method(User, "findOne", async () => staff);

  const response = await staffAdminRequest(
    t,
    `/api/admin/staff/${STAFF_TEST_ID}/permissions`,
    {
      method: "PATCH",
      body: JSON.stringify({
        permissions: {
          support: {
            view: true,
            add: true,
            edit: true,
            delete: true
          }
        }
      })
    }
  );

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(staff.permissions.support.view, true);
  assert.equal(staff.permissions.support.add, true);
  assert.equal(staff.permissions.support.edit, true);
  assert.equal(staff.permissions.support.delete, false);
});

test("staff status and deletion operations cannot target admin accounts", async t => {
  const statusMock = t.mock.method(
    User,
    "findOneAndUpdate",
    async query => {
      assert.equal(query.role, "staff");
      return null;
    }
  );

  const statusResponse = await staffAdminRequest(
    t,
    `/api/admin/staff/${STAFF_TEST_ID}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ isActive: false })
    }
  );

  assert.equal(statusResponse.status, 404);
  assert.equal(statusMock.mock.callCount(), 1);

  const deleteMock = t.mock.method(User, "findOneAndDelete", async query => {
    assert.deepEqual(query, {
      _id: String(STAFF_TEST_ID),
      role: "staff"
    });
    return null;
  });

  const deleteResponse = await staffAdminRequest(
    t,
    `/api/admin/staff/${STAFF_TEST_ID}`,
    { method: "DELETE" }
  );

  assert.equal(deleteResponse.status, 404);
  assert.equal(deleteMock.mock.callCount(), 1);
});
