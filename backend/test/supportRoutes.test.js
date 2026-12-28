
process.env.JWT_SECRET = "harvestiq-support-test-secret";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const User = require("../models/User");
const SupportTicket = require("../models/SupportTicket");
const router = require("../routes/supportRoutes");

const CUSTOMER_ID = new mongoose.Types.ObjectId();
const OTHER_CUSTOMER_ID = new mongoose.Types.ObjectId();
const STAFF_ID = new mongoose.Types.ObjectId();
const TICKET_ID = new mongoose.Types.ObjectId();

function makeUser(overrides = {}) {
  return {
    _id: CUSTOMER_ID,
    name: "Test Customer",
    email: "customer@example.com",
    role: "customer",
    isActive: true,
    assignedModules: [],
    permissions: {},
    vendorApprovalStatus: null,
    ...overrides
  };
}

function makeToken(user) {
  return jwt.sign(
    { id: String(user._id), role: user.role },
    process.env.JWT_SECRET
  );
}

async function startTestServer(t) {
  const app = express();
  app.use(express.json());
  app.use("/api/support", router);

  const server = app.listen(0);
  await new Promise(resolve => server.once("listening", resolve));

  t.after(() => new Promise(resolve => server.close(resolve)));

  return `http://127.0.0.1:${server.address().port}`;
}

function mockAuthenticatedUser(t, user) {
  t.mock.method(User, "findById", async id => {
    assert.equal(String(id), String(user._id));
    return user;
  });
}

function authHeaders(user) {
  return {
    Authorization: `Bearer ${makeToken(user)}`,
    "Content-Type": "application/json"
  };
}

function makeTicket(overrides = {}) {
  return {
    _id: TICKET_ID,
    ticketNumber: "HIQ-TEST-001",
    customer: CUSTOMER_ID,
    subject: "Booking issue",
    description: "I need help with my booking.",
    category: "Booking",
    priority: "Medium",
    status: "Open",
    assignedTo: null,
    messages: [],
    save: async function () {},
    populate: async function () {
      return this;
    },
    ...overrides
  };
}

test("support routes reject unauthenticated requests", async t => {
  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/support/customer/mine`);

  assert.equal(response.status, 401);
});

test("customer can create a support ticket", async t => {
  const customer = makeUser();
  mockAuthenticatedUser(t, customer);

  t.mock.method(User, "find", async () => []);

  t.mock.method(SupportTicket, "create", async data => {
    assert.equal(data.customer, customer._id);
    assert.equal(data.subject, "Booking issue");
    assert.equal(data.description, "Please help me.");
    assert.equal(data.category, "Booking");
    assert.equal(data.priority, "Medium");
    assert.equal(data.status, "Open");
    assert.equal(data.messages.length, 1);

    return { ...data, _id: TICKET_ID };
  });

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/support/customer`, {
    method: "POST",
    headers: authHeaders(customer),
    body: JSON.stringify({
      subject: " Booking issue ",
      description: " Please help me. ",
      category: "Booking"
    })
  });

  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.success, true);
  assert.equal(body.ticket.subject, "Booking issue");
  assert.equal(body.ticket.priority, "Medium");
});

test("customer cannot choose their own ticket priority", async t => {
  const customer = makeUser();
  mockAuthenticatedUser(t, customer);

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/support/customer`, {
    method: "POST",
    headers: authHeaders(customer),
    body: JSON.stringify({
      subject: "Payment problem",
      description: "Please check my payment.",
      category: "Payment",
      priority: "Urgent"
    })
  });

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.match(body.message, /priority/i);
});

test("customer cannot create a ticket with an invalid category", async t => {
  const customer = makeUser();
  mockAuthenticatedUser(t, customer);

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/support/customer`, {
    method: "POST",
    headers: authHeaders(customer),
    body: JSON.stringify({
      subject: "Other issue",
      description: "Please help me.",
      category: "InvalidCategory"
    })
  });

  assert.equal(response.status, 400);
});

test("customer cannot reply to another customer's ticket", async t => {
  const customer = makeUser();
  mockAuthenticatedUser(t, customer);

  t.mock.method(SupportTicket, "findOne", async query => {
    assert.equal(String(query._id), String(TICKET_ID));
    assert.equal(String(query.customer), String(customer._id));
    return null;
  });

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/support/customer/${TICKET_ID}/replies`,
    {
      method: "POST",
      headers: authHeaders(customer),
      body: JSON.stringify({
        message: "Please update me."
      })
    }
  );

  assert.equal(response.status, 404);
});

test("customer cannot reply to a closed ticket", async t => {
  const customer = makeUser();
  mockAuthenticatedUser(t, customer);

  const ticket = makeTicket({
    customer: customer._id,
    status: "Closed"
  });

  t.mock.method(SupportTicket, "findOne", async () => ticket);

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/support/customer/${TICKET_ID}/replies`,
    {
      method: "POST",
      headers: authHeaders(customer),
      body: JSON.stringify({
        message: "I need another update."
      })
    }
  );

  assert.equal(response.status, 400);
});

test("staff without Support module access cannot view tickets", async t => {
  const staff = makeUser({
    _id: STAFF_ID,
    role: "staff",
    assignedModules: [],
    permissions: {}
  });

  mockAuthenticatedUser(t, staff);

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/support`, {
    headers: authHeaders(staff)
  });

  assert.equal(response.status, 403);
});

test("vendor can create a support ticket", async t => {
  const vendor = makeUser({
    _id: OTHER_CUSTOMER_ID,
    name: "Test Vendor",
    email: "vendor@example.com",
    role: "vendor",
    vendorApprovalStatus: "approved"
  });

  mockAuthenticatedUser(t, vendor);
  t.mock.method(User, "find", async () => []);

  t.mock.method(SupportTicket, "create", async data => {
    assert.equal(data.requesterRole, "vendor");
    assert.equal(String(data.vendor), String(vendor._id));
    assert.equal(data.customer, null);
    assert.equal(data.priority, "Medium");
    assert.equal(data.escalatedToAdmin, false);

    return { ...data, _id: TICKET_ID };
  });

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/support/vendor`, {
    method: "POST",
    headers: authHeaders(vendor),
    body: JSON.stringify({
      subject: "Processing issue",
      description: "I need help with processing.",
      category: "Processing"
    })
  });

  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.success, true);
});

test("vendor can view only their own support tickets", async t => {
  const vendor = makeUser({
    _id: OTHER_CUSTOMER_ID,
    role: "vendor",
    vendorApprovalStatus: "approved"
  });

  mockAuthenticatedUser(t, vendor);

  t.mock.method(SupportTicket, "find", query => {
    assert.equal(String(query.vendor), String(vendor._id));

    return {
      sort() {
        return this;
      },
      populate() {
        return this;
      },
      then(resolve, reject) {
        return Promise.resolve([]).then(resolve, reject);
      }
    };
  });

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/support/vendor/mine`,
    { headers: authHeaders(vendor) }
  );

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.deepEqual(body.tickets, []);
});

test("vendor cannot reply to another vendor's ticket", async t => {
  const vendor = makeUser({
    _id: OTHER_CUSTOMER_ID,
    role: "vendor",
    vendorApprovalStatus: "approved"
  });

  mockAuthenticatedUser(t, vendor);

  t.mock.method(SupportTicket, "findOne", async query => {
    assert.equal(String(query._id), String(TICKET_ID));
    assert.equal(String(query.vendor), String(vendor._id));
    return null;
  });

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/support/vendor/${TICKET_ID}/replies`,
    {
      method: "POST",
      headers: authHeaders(vendor),
      body: JSON.stringify({
        message: "Please update my ticket."
      })
    }
  );

  assert.equal(response.status, 404);
});


function makeSupportStaff(overrides = {}) {
  return makeUser({
    _id: STAFF_ID,
    name: "Support Staff",
    email: "support@example.com",
    role: "staff",
    assignedModules: ["support"],
    permissions: {
      support: {
        view: true,
        edit: true,
        add: true
      }
    },
    ...overrides
  });
}

function mockTicketQuery(t, expectedFilter, tickets = []) {
  t.mock.method(SupportTicket, "find", query => {
    assert.deepEqual(query, expectedFilter);

    return {
      sort() {
        return this;
      },
      populate() {
        return this;
      },
      then(resolve, reject) {
        return Promise.resolve(tickets).then(resolve, reject);
      }
    };
  });
}

test("customer ticket is automatically assigned to eligible Support Staff", async t => {
  const customer = makeUser();
  const staff = makeSupportStaff();

  mockAuthenticatedUser(t, customer);

  t.mock.method(User, "find", async query => {
    assert.equal(query.role, "staff");
    assert.equal(query.isActive, true);
    assert.equal(query.assignedModules, "support");
    return [staff];
  });

  t.mock.method(SupportTicket, "create", async data => {
    assert.equal(String(data.assignedTo), String(staff._id));
    assert.equal(data.escalatedToAdmin, false);

    return { ...data, _id: TICKET_ID };
  });

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/support/customer`, {
    method: "POST",
    headers: authHeaders(customer),
    body: JSON.stringify({
      subject: "Booking issue",
      description: "I need help with my booking.",
      category: "Booking"
    })
  });

  assert.equal(response.status, 201);
  const body = await response.json();
  assert.match(body.message, /assigned to Staff/i);
});

test("Staff with Support access can view the Staff ticket queue", async t => {
  const staff = makeSupportStaff();

  mockAuthenticatedUser(t, staff);
  mockTicketQuery(t, {}, []);

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/support`, {
    headers: authHeaders(staff)
  });

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.deepEqual(body.tickets, []);
});

test("Admin can view only escalated support tickets", async t => {
  const admin = makeUser({
    _id: new mongoose.Types.ObjectId(),
    name: "Test Admin",
    email: "admin@example.com",
    role: "admin"
  });

  mockAuthenticatedUser(t, admin);
  mockTicketQuery(t, { escalatedToAdmin: true }, []);

  const baseUrl = await startTestServer(t);

  const response = await fetch(`${baseUrl}/api/support`, {
    headers: authHeaders(admin)
  });

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.deepEqual(body.tickets, []);
});

test("Staff cannot escalate a ticket without explicit confirmation", async t => {
  const staff = makeSupportStaff();

  mockAuthenticatedUser(t, staff);

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/support/${TICKET_ID}/escalate`,
    {
      method: "POST",
      headers: authHeaders(staff),
      body: JSON.stringify({
        reason: "Requires Admin attention."
      })
    }
  );

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.match(body.message, /confirmation/i);
});

test("Staff can escalate a High priority ticket after confirmation", async t => {
  const staff = makeSupportStaff();

  mockAuthenticatedUser(t, staff);

  const ticket = makeTicket({
    priority: "High",
    status: "Open",
    escalatedToAdmin: false
  });

  t.mock.method(SupportTicket, "findById", async id => {
    assert.equal(String(id), String(TICKET_ID));
    return ticket;
  });

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/support/${TICKET_ID}/escalate`,
    {
      method: "POST",
      headers: authHeaders(staff),
      body: JSON.stringify({
        confirm: true,
        reason: "Requires Admin attention."
      })
    }
  );

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(ticket.escalatedToAdmin, true);
  assert.equal(String(ticket.escalatedBy), String(staff._id));
  assert.equal(ticket.escalationReason, "Requires Admin attention.");
});

test("Admin cannot update a non-escalated ticket", async t => {
  const admin = makeUser({
    _id: new mongoose.Types.ObjectId(),
    role: "admin"
  });

  mockAuthenticatedUser(t, admin);

  t.mock.method(SupportTicket, "findOne", async query => {
    assert.equal(String(query._id), String(TICKET_ID));
    assert.equal(query.escalatedToAdmin, true);
    return null;
  });

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/support/${TICKET_ID}`,
    {
      method: "PATCH",
      headers: authHeaders(admin),
      body: JSON.stringify({
        status: "Resolved"
      })
    }
  );

  assert.equal(response.status, 404);
});

test("Staff reply is saved to the shared ticket and moves it to In Progress", async t => {
  const staff = makeSupportStaff();
  mockAuthenticatedUser(t, staff);

  const ticket = makeTicket({
    status: "Open",
    messages: []
  });

  t.mock.method(SupportTicket, "findOne", async query => {
    assert.equal(String(query._id), String(TICKET_ID));
    assert.equal(query.escalatedToAdmin, undefined);
    return ticket;
  });

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/support/${TICKET_ID}/replies`,
    {
      method: "POST",
      headers: authHeaders(staff),
      body: JSON.stringify({
        message: "We are checking your booking."
      })
    }
  );

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(ticket.messages.length, 1);
  assert.equal(ticket.messages[0].message, "We are checking your booking.");
  assert.equal(ticket.messages[0].senderRole, "staff");
  assert.equal(ticket.status, "In Progress");
});

test("Admin can reply to an escalated ticket", async t => {
  const admin = makeUser({
    _id: new mongoose.Types.ObjectId(),
    name: "Test Admin",
    role: "admin"
  });

  mockAuthenticatedUser(t, admin);

  const ticket = makeTicket({
    escalatedToAdmin: true,
    status: "In Progress",
    messages: []
  });

  t.mock.method(SupportTicket, "findOne", async query => {
    assert.equal(String(query._id), String(TICKET_ID));
    assert.equal(query.escalatedToAdmin, true);
    return ticket;
  });

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/support/${TICKET_ID}/replies`,
    {
      method: "POST",
      headers: authHeaders(admin),
      body: JSON.stringify({
        message: "Admin has reviewed this issue."
      })
    }
  );

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(ticket.messages.length, 1);
  assert.equal(ticket.messages[0].senderRole, "admin");
  assert.equal(
    ticket.messages[0].message,
    "Admin has reviewed this issue."
  );
});

test("Staff can update ticket status on the shared ticket", async t => {
  test("Staff without Support view permission cannot be assigned a ticket", async t => {
  const staff = makeSupportStaff({
    permissions: {
      support: {
        view: false,
        edit: true,
        add: true
      }
    }
  });

  const ticket = makeTicket();

  mockAuthenticatedUser(t, makeSupportStaff());

  t.mock.method(SupportTicket, "findOne", async query => {
    assert.equal(String(query._id), String(TICKET_ID));
    return ticket;
  });

  t.mock.method(User, "findOne", async query => {
    assert.equal(String(query._id), String(staff._id));
    assert.equal(query.isActive, true);
    return staff;
  });

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/support/${TICKET_ID}`,
    {
      method: "PATCH",
      headers: authHeaders(makeSupportStaff()),
      body: JSON.stringify({
        assignedTo: String(staff._id)
      })
    }
  );

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.match(body.message, /view permission/i);
  assert.equal(ticket.assignedTo, null);
});
  const staff = makeSupportStaff();
  mockAuthenticatedUser(t, staff);

  const ticket = makeTicket({
    status: "In Progress"
  });

  t.mock.method(SupportTicket, "findOne", async query => {
    assert.equal(String(query._id), String(TICKET_ID));
    return ticket;
  });

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/support/${TICKET_ID}`,
    {
      method: "PATCH",
      headers: authHeaders(staff),
      body: JSON.stringify({
        status: "Resolved"
      })
    }
  );

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(ticket.status, "Resolved");
});

test("Admin can update the status of an escalated ticket", async t => {
  const admin = makeUser({
    _id: new mongoose.Types.ObjectId(),
    role: "admin"
  });

  mockAuthenticatedUser(t, admin);

  const ticket = makeTicket({
    status: "In Progress",
    escalatedToAdmin: true
  });

  t.mock.method(SupportTicket, "findOne", async query => {
    assert.equal(String(query._id), String(TICKET_ID));
    assert.equal(query.escalatedToAdmin, true);
    return ticket;
  });

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/support/${TICKET_ID}`,
    {
      method: "PATCH",
      headers: authHeaders(admin),
      body: JSON.stringify({
        status: "Resolved"
      })
    }
  );

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(ticket.status, "Resolved");
});

test("Staff/Admin cannot reply to a resolved ticket", async t => {
  const staff = makeSupportStaff();
  mockAuthenticatedUser(t, staff);

  const ticket = makeTicket({
    status: "Resolved",
    messages: []
  });

  t.mock.method(SupportTicket, "findOne", async () => ticket);

  const baseUrl = await startTestServer(t);

  const response = await fetch(
    `${baseUrl}/api/support/${TICKET_ID}/replies`,
    {
      method: "POST",
      headers: authHeaders(staff),
      body: JSON.stringify({
        message: "Another update."
      })
    }
  );

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.match(body.message, /closed for replies/i);
  assert.equal(ticket.messages.length, 0);
});
