process.env.JWT_SECRET = "harvestiq-cms-test-secret";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const User = require("../models/User");
const WebsiteContent = require("../models/WebsiteContent");
const router = require("../routes/websiteCMSRoutes");

const USER_ID = new mongoose.Types.ObjectId();

function makeUser(overrides = {}) {
  return {
    _id: USER_ID,
    name: "CMS Test User",
    email: "cms@example.com",
    role: "admin",
    isActive: true,
    assignedModules: [],
    permissions: {},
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
  t.mock.method(User, "findById", async () => user);
}

async function startTestServer(t) {
  const app = express();
  app.use(express.json());
  app.use("/api/website-cms", router);

  const server = app.listen(0);
  await new Promise(resolve => server.once("listening", resolve));

  t.after(() => new Promise(resolve => server.close(resolve)));

  return `http://127.0.0.1:${server.address().port}`;
}

test("public CMS endpoint returns only published records", async t => {
  const record = {
    _id: "test-record",
    type: "page",
    slug: "about",
    title: "About HarvestIQ",
    excerpt: "About our services",
    content: "Published content",
    sections: [],
    publishedAt: new Date()
  };

  t.mock.method(WebsiteContent, "find", query => {
    assert.deepEqual(query, { status: "published" });

    return {
      select() {
        return this;
      },
      sort() {
        return this;
      },
      lean: async () => [record]
    };
  });

  const baseUrl = await startTestServer(t);
  const response = await fetch(`${baseUrl}/api/website-cms/public`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.count, 1);
  assert.equal(body.records[0].slug, "about");
});

test("public CMS endpoint rejects an invalid content type", async t => {
  const baseUrl = await startTestServer(t);
  const response = await fetch(
    `${baseUrl}/api/website-cms/public?type=invalid`
  );
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.match(body.message, /invalid cms content type/i);
});

test("CMS management endpoints reject unauthenticated requests", async t => {
  const baseUrl = await startTestServer(t);
  const response = await fetch(`${baseUrl}/api/website-cms`);

  assert.equal(response.status, 401);
});

test("staff without Website CMS assignment cannot manage CMS records", async t => {
  const staff = makeUser({
    role: "staff",
    assignedModules: [],
    permissions: {}
  });

  mockAuthenticatedUser(t, staff);

  const baseUrl = await startTestServer(t);
  const response = await fetch(`${baseUrl}/api/website-cms`, {
    headers: authHeaders(staff)
  });

  assert.equal(response.status, 403);
});
