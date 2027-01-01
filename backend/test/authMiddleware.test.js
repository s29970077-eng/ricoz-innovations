
require("dotenv").config();

process.env.JWT_SECRET =
  process.env.JWT_SECRET || "harvestiq-middleware-test-secret";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const {
  protect,
  adminOnly,
  allowRoles,
  moduleAccess,
  modulePermission,
  permissionForRequest
} = require("../middleware/authMiddleware");

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    }
  };
}

function createRequest(overrides = {}) {
  return {
    headers: {},
    method: "GET",
    user: null,
    ...overrides
  };
}

function createNext() {
  let called = false;
  const next = () => {
    called = true;
  };
  next.called = () => called;
  return next;
}

function makeToken(id = "test-user-id", role = "customer") {
  return jwt.sign(
    { id, role },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );
}

function makeExpiredToken() {
  return jwt.sign(
    { id: "test-user-id", role: "customer" },
    process.env.JWT_SECRET,
    { expiresIn: -1 }
  );
}

test("protect rejects missing authorization", async (t) => {
  const req = createRequest();
  const res = createResponse();
  const next = createNext();

  await protect(req, res, next);

  assert.equal(res.statusCode, 401);
  assert.equal(next.called(), false);
});

test("protect rejects invalid JWT", async (t) => {
  const req = createRequest({
    headers: { authorization: "Bearer invalid-token" }
  });
  const res = createResponse();
  const next = createNext();

  await protect(req, res, next);

  assert.equal(res.statusCode, 401);
  assert.equal(next.called(), false);
});

test("protect rejects expired JWT", async (t) => {
  const req = createRequest({
    headers: {
      authorization: `Bearer ${makeExpiredToken()}`
    }
  });
  const res = createResponse();
  const next = createNext();

  await protect(req, res, next);

  assert.equal(res.statusCode, 401);
  assert.equal(res.body.success, false);
  assert.equal(res.body.message, "Invalid or expired token");
  assert.equal(next.called(), false);
});

test("protect accepts active authenticated user", async (t) => {
  const user = {
    _id: "test-user-id",
    role: "customer",
    isActive: true
  };

  t.mock.method(User, "findById", async () => user);

  const req = createRequest({
    headers: { authorization: `Bearer ${makeToken()}` }
  });
  const res = createResponse();
  const next = createNext();

  await protect(req, res, next);

  assert.equal(next.called(), true);
  assert.equal(req.user, user);
});

test("protect rejects inactive account", async (t) => {
  t.mock.method(User, "findById", async () => ({
    _id: "test-user-id",
    role: "customer",
    isActive: false
  }));

  const req = createRequest({
    headers: { authorization: `Bearer ${makeToken()}` }
  });
  const res = createResponse();
  const next = createNext();

  await protect(req, res, next);

  assert.equal(res.statusCode, 403);
  assert.equal(next.called(), false);
});

test("protect rejects vendor awaiting approval", async (t) => {
  t.mock.method(User, "findById", async () => ({
    _id: "test-vendor-id",
    role: "vendor",
    vendorApprovalStatus: "pending",
    isActive: true
  }));

  const req = createRequest({
    headers: {
      authorization: `Bearer ${makeToken("test-vendor-id", "vendor")}`
    }
  });
  const res = createResponse();
  const next = createNext();

  await protect(req, res, next);

  assert.equal(res.statusCode, 403);
  assert.equal(next.called(), false);
});

test("adminOnly accepts admin", () => {
  const req = createRequest({
    user: { role: "admin" }
  });
  const res = createResponse();
  const next = createNext();

  adminOnly(req, res, next);

  assert.equal(next.called(), true);
});

test("adminOnly rejects staff", () => {
  const req = createRequest({
    user: { role: "staff" }
  });
  const res = createResponse();
  const next = createNext();

  adminOnly(req, res, next);

  assert.equal(res.statusCode, 403);
  assert.equal(next.called(), false);
});

test("allowRoles accepts customer", () => {
  const req = createRequest({
    user: { role: "customer" }
  });
  const res = createResponse();
  const next = createNext();

  allowRoles("customer")(req, res, next);

  assert.equal(next.called(), true);
});

test("allowRoles rejects vendor from customer portal", () => {
  const req = createRequest({
    user: { role: "vendor" }
  });
  const res = createResponse();
  const next = createNext();

  allowRoles("customer")(req, res, next);

  assert.equal(res.statusCode, 403);
  assert.equal(next.called(), false);
});

test("moduleAccess rejects unassigned module", () => {
  const req = createRequest({
    user: {
      role: "staff",
      assignedModules: ["farmers"]
    }
  });
  const res = createResponse();
  const next = createNext();

  moduleAccess("payments")(req, res, next);

  assert.equal(res.statusCode, 403);
  assert.equal(next.called(), false);
});

test("moduleAccess allows admin", () => {
  const req = createRequest({
    user: { role: "admin" }
  });
  const res = createResponse();
  const next = createNext();

  moduleAccess("payments")(req, res, next);

  assert.equal(next.called(), true);
});

test("modulePermission accepts granted view permission", () => {
  const req = createRequest({
    user: {
      role: "staff",
      assignedModules: ["farmers"],
      permissions: {
        farmers: {
          view: true,
          add: false,
          edit: false,
          delete: false
        }
      }
    }
  });
  const res = createResponse();
  const next = createNext();

  modulePermission("farmers", "view")(req, res, next);

  assert.equal(next.called(), true);
});

test("modulePermission rejects ungranted delete permission", () => {
  const req = createRequest({
    user: {
      role: "staff",
      assignedModules: ["farmers"],
      permissions: {
        farmers: {
          view: true,
          add: true,
          edit: false,
          delete: false
        }
      }
    }
  });
  const res = createResponse();
  const next = createNext();

  modulePermission("farmers", "delete")(req, res, next);

  assert.equal(res.statusCode, 403);
  assert.equal(next.called(), false);
});

test("modulePermission supports Map permissions", () => {
  const req = createRequest({
    user: {
      role: "staff",
      assignedModules: ["payments"],
      permissions: new Map([
        ["payments", { view: true, add: false, edit: false, delete: false }]
      ])
    }
  });
  const res = createResponse();
  const next = createNext();

  modulePermission("payments", "view")(req, res, next);

  assert.equal(next.called(), true);
});

test("permissionForRequest maps POST to add", () => {
  const req = createRequest({
    method: "POST",
    user: {
      role: "staff",
      assignedModules: ["farmers"],
      permissions: {
        farmers: {
          view: false,
          add: true,
          edit: false,
          delete: false
        }
      }
    }
  });
  const res = createResponse();
  const next = createNext();

  permissionForRequest("farmers")(req, res, next);

  assert.equal(next.called(), true);
});

test("permissionForRequest rejects unsupported method", () => {
  const req = createRequest({
    method: "TRACE",
    user: {
      role: "staff",
      assignedModules: ["farmers"]
    }
  });
  const res = createResponse();
  const next = createNext();

  permissionForRequest("farmers")(req, res, next);

  assert.equal(res.statusCode, 405);
  assert.equal(next.called(), false);
});

test("modulePermission allows admin without staff permissions", () => {
  const req = createRequest({
    user: { role: "admin" }
  });
  const res = createResponse();
  const next = createNext();

  modulePermission("payments", "delete")(req, res, next);

  assert.equal(next.called(), true);
});

test("modulePermission rejects staff without assigned module", () => {
  const req = createRequest({
    user: {
      role: "staff",
      assignedModules: [],
      permissions: {
        payments: { view: true }
      }
    }
  });
  const res = createResponse();
  const next = createNext();

  modulePermission("payments", "view")(req, res, next);

  assert.equal(res.statusCode, 403);
  assert.equal(next.called(), false);
});

test("modulePermission rejects staff without requested action", () => {
  const req = createRequest({
    user: {
      role: "staff",
      assignedModules: ["payments"],
      permissions: {
        payments: { view: true, add: false, edit: false, delete: false }
      }
    }
  });
  const res = createResponse();
  const next = createNext();

  modulePermission("payments", "edit")(req, res, next);

  assert.equal(res.statusCode, 403);
  assert.equal(next.called(), false);
});

test("modulePermission rejects invalid action", () => {
  const req = createRequest({
    user: { role: "staff", assignedModules: ["payments"] }
  });
  const res = createResponse();
  const next = createNext();

  modulePermission("payments", "approve")(req, res, next);

  assert.equal(res.statusCode, 400);
  assert.equal(next.called(), false);
});

for (const [method, action] of [
  ["GET", "view"],
  ["HEAD", "view"],
  ["PUT", "edit"],
  ["PATCH", "edit"],
  ["DELETE", "delete"]
]) {
  test(`permissionForRequest maps ${method} to ${action}`, () => {
    const req = createRequest({
      method,
      user: {
        role: "staff",
        assignedModules: ["payments"],
        permissions: {
          payments: {
            view: action === "view",
            add: false,
            edit: action === "edit",
            delete: action === "delete"
          }
        }
      }
    });
    const res = createResponse();
    const next = createNext();

    permissionForRequest("payments")(req, res, next);

    assert.equal(next.called(), true);
  });
}


test("protect uses current database role instead of stale JWT role", async (t) => {
  const user = {
    _id: "test-user-id",
    role: "staff",
    isActive: true
  };

  t.mock.method(User, "findById", async () => user);

  const req = createRequest({
    headers: { authorization: `Bearer ${makeToken("test-user-id", "admin")}` }
  });
  const res = createResponse();
  const next = createNext();

  await protect(req, res, next);

  assert.equal(next.called(), true);
  assert.equal(req.user.role, "staff");

  const adminNext = createNext();
  adminOnly(req, res, adminNext);

  assert.equal(res.statusCode, 403);
  assert.equal(adminNext.called(), false);
});
