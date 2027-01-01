
process.env.JWT_SECRET = "harvestiq-careers-test-secret";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");

const User = require("../models/User");
const JobOpening = require("../models/JobOpening");
const JobApplication = require("../models/JobApplication");
const router = require("../routes/careerRoutes");

const JOB_ID = "6a1234567890123456789012";
const APPLICATION_ID = "6a1234567890123456789013";

async function startTestServer(t) {
  const app = express();
  app.use(express.json());
  app.use("/api/careers", router);

  const server = app.listen(0);
  await new Promise(resolve => server.once("listening", resolve));

  t.after(() => new Promise(resolve => server.close(resolve)));

  return {
    url: `http://127.0.0.1:${server.address().port}`
  };
}

function makeCareerUser(overrides = {}) {
  return {
    _id: JOB_ID,
    name: "Test Administrator",
    email: "admin@example.com",
    role: "admin",
    isActive: true,
    assignedModules: [],
    permissions: {},
    ...overrides
  };
}

function careerAuthHeaders(user) {
  const token = jwt.sign(
    { id: String(user._id), role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );

  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json"
  };
}

// =====================================
// PUBLIC CAREERS TESTS
// =====================================

test("public Careers endpoint returns only open job listings", async t => {
  const job = {
    _id: JOB_ID,
    title: "Software Developer",
    slug: "software-developer",
    status: "open"
  };

  t.mock.method(JobOpening, "find", query => {
    assert.equal(query.status, "open");

    return {
      select() {
        return this;
      },
      sort() {
        return this;
      },
      lean: async () => [job]
    };
  });

  const server = await startTestServer(t);
  const response = await fetch(`${server.url}/api/careers/jobs`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.count, 1);
  assert.equal(body.jobs[0].title, "Software Developer");
});

test("application endpoint rejects an invalid job ID", async t => {
  const server = await startTestServer(t);

  const response = await fetch(
    `${server.url}/api/careers/jobs/invalid-id/applications`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: "Test Applicant",
        email: "applicant@example.com",
        phone: "9876543210"
      })
    }
  );

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.success, false);
});

test("valid applicant receives confirmation without personal details", async t => {
  t.mock.method(JobOpening, "findOne", query => {
    assert.equal(String(query._id), JOB_ID);
    assert.equal(query.status, "open");

    return {
      select: async () => ({ _id: JOB_ID })
    };
  });

  t.mock.method(JobApplication, "create", async data => {
    assert.equal(data.fullName, "Test Applicant");
    assert.equal(data.email, "applicant@example.com");
    assert.equal(data.phone, "9876543210");
    assert.equal(data.status, undefined);

    return { _id: "application-reference-123" };
  });

  const server = await startTestServer(t);

  const response = await fetch(
    `${server.url}/api/careers/jobs/${JOB_ID}/applications`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: " Test Applicant ",
        email: " APPLICANT@example.com ",
        phone: "9876543210",
        location: "Bengaluru",
        coverLetter: "I am interested in this opportunity."
      })
    }
  );

  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.success, true);
  assert.ok(body.reference);
  assert.equal(JSON.stringify(body).includes("applicant@example.com"), false);
  assert.equal(JSON.stringify(body).includes("9876543210"), false);
});

// =====================================
// UNAUTHENTICATED ACCESS TESTS
// =====================================

test("internal applications endpoint rejects unauthenticated visitors", async t => {
  const server = await startTestServer(t);

  const response = await fetch(
    `${server.url}/api/careers/applications`
  );

  assert.equal(response.status, 401);
});

test("job management endpoint rejects unauthenticated visitors", async t => {
  const server = await startTestServer(t);

  const response = await fetch(
    `${server.url}/api/careers/jobs/manage`
  );

  assert.equal(response.status, 401);
});

test("vacancy creation rejects unauthenticated visitors", async t => {
  const server = await startTestServer(t);

  const response = await fetch(`${server.url}/api/careers/jobs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({})
  });

  assert.equal(response.status, 401);
});

test("vacancy update rejects unauthenticated visitors", async t => {
  const server = await startTestServer(t);

  const response = await fetch(
    `${server.url}/api/careers/jobs/invalid-id`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "closed" })
    }
  );

  assert.equal(response.status, 401);
});

test("vacancy deletion rejects unauthenticated visitors", async t => {
  const server = await startTestServer(t);

  const response = await fetch(
    `${server.url}/api/careers/jobs/invalid-id`,
    { method: "DELETE" }
  );

  assert.equal(response.status, 401);
});

test("application detail endpoint rejects unauthenticated visitors", async t => {
  const server = await startTestServer(t);

  const response = await fetch(
    `${server.url}/api/careers/applications/${APPLICATION_ID}`
  );

  assert.equal(response.status, 401);
});

test("application status endpoint rejects unauthenticated visitors", async t => {
  const server = await startTestServer(t);

  const response = await fetch(
    `${server.url}/api/careers/applications/${APPLICATION_ID}/status`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "shortlisted" })
    }
  );

  assert.equal(response.status, 401);
});

// =====================================
// AUTHENTICATED ADMIN / STAFF TESTS
// =====================================

test("administrator can access recruitment vacancy management", async t => {
  const admin = makeCareerUser();

  t.mock.method(User, "findById", async () => admin);

  t.mock.method(JobOpening, "find", () => ({
    sort() {
      return this;
    },
    lean: async () => [{
      _id: JOB_ID,
      title: "Test Developer",
      status: "draft"
    }]
  }));

  const server = await startTestServer(t);

  const response = await fetch(
    `${server.url}/api/careers/jobs/manage`,
    { headers: careerAuthHeaders(admin) }
  );

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.jobs.length, 1);
});

test("staff with Website CMS view permission can access vacancies", async t => {
  const staff = makeCareerUser({
    role: "staff",
    staffRole: "Manager",
    assignedModules: ["websiteCMS"],
    permissions: {
      websiteCMS: {
        view: true,
        add: true,
        edit: true,
        delete: false
      }
    }
  });

  t.mock.method(User, "findById", async () => staff);

  t.mock.method(JobOpening, "find", () => ({
    sort() {
      return this;
    },
    lean: async () => []
  }));

  const server = await startTestServer(t);

  const response = await fetch(
    `${server.url}/api/careers/jobs/manage`,
    { headers: careerAuthHeaders(staff) }
  );

  assert.equal(response.status, 200);
});

test("staff without Website CMS assignment cannot access vacancies", async t => {
  const staff = makeCareerUser({
    role: "staff",
    assignedModules: [],
    permissions: {}
  });

  t.mock.method(User, "findById", async () => staff);

  const server = await startTestServer(t);

  const response = await fetch(
    `${server.url}/api/careers/jobs/manage`,
    { headers: careerAuthHeaders(staff) }
  );

  assert.equal(response.status, 403);
});

test("administrator can create a recruitment vacancy", async t => {
  const admin = makeCareerUser();

  t.mock.method(User, "findById", async () => admin);

  t.mock.method(JobOpening, "create", async data => {
    assert.equal(data.title, "Agricultural Operations Executive");
    assert.equal(data.status, "draft");
    assert.equal(String(data.createdBy), String(admin._id));

    return {
      _id: JOB_ID,
      ...data
    };
  });

  const server = await startTestServer(t);

  const response = await fetch(
    `${server.url}/api/careers/jobs`,
    {
      method: "POST",
      headers: careerAuthHeaders(admin),
      body: JSON.stringify({
        title: "Agricultural Operations Executive",
        description: "Support mobile agricultural processing operations.",
        status: "draft",
        employmentType: "Full-time",
        requirements: ["Communication skills"]
      })
    }
  );

  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.success, true);
  assert.equal(body.job.title, "Agricultural Operations Executive");
});

test("administrator can update a vacancy", async t => {
  const admin = makeCareerUser();
  t.mock.method(User, "findById", async () => admin);

  t.mock.method(JobOpening, "findByIdAndUpdate", async (id, update) => {
    assert.equal(id, JOB_ID);
    assert.equal(update.$set.status, "closed");
    assert.equal(String(update.$set.updatedBy), String(admin._id));

    return {
      _id: JOB_ID,
      title: "Test Developer",
      status: "closed"
    };
  });

  const server = await startTestServer(t);

  const response = await fetch(
    `${server.url}/api/careers/jobs/${JOB_ID}`,
    {
      method: "PATCH",
      headers: careerAuthHeaders(admin),
      body: JSON.stringify({ status: "closed" })
    }
  );

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.job.status, "closed");
});

test("vacancy with applications cannot be deleted", async t => {
  const admin = makeCareerUser();
  t.mock.method(User, "findById", async () => admin);

  t.mock.method(JobApplication, "countDocuments", async query => {
    assert.equal(query.job, JOB_ID);
    return 2;
  });

  const deleteMock = t.mock.method(
    JobOpening,
    "findByIdAndDelete",
    async () => {
      throw new Error("Deletion should not be attempted");
    }
  );

  const server = await startTestServer(t);

  const response = await fetch(
    `${server.url}/api/careers/jobs/${JOB_ID}`,
    {
      method: "DELETE",
      headers: careerAuthHeaders(admin)
    }
  );

  const body = await response.json();

  assert.equal(response.status, 409);
  assert.equal(body.success, false);
  assert.equal(deleteMock.mock.callCount(), 0);
});

test("staff without delete permission cannot delete vacancies", async t => {
  const staff = makeCareerUser({
    role: "staff",
    assignedModules: ["websiteCMS"],
    permissions: {
      websiteCMS: {
        view: true,
        add: true,
        edit: true,
        delete: false
      }
    }
  });

  t.mock.method(User, "findById", async () => staff);

  const server = await startTestServer(t);

  const response = await fetch(
    `${server.url}/api/careers/jobs/${JOB_ID}`,
    {
      method: "DELETE",
      headers: careerAuthHeaders(staff)
    }
  );

  assert.equal(response.status, 403);
});

test("administrator can view recruitment applications", async t => {
  const admin = makeCareerUser();
  t.mock.method(User, "findById", async () => admin);

  const application = {
    _id: APPLICATION_ID,
    fullName: "Test Applicant",
    status: "received"
  };

  t.mock.method(JobApplication, "find", query => {
    assert.deepEqual(query, {});

    return {
      select() {
        return this;
      },
      populate() {
        return this;
      },
      sort() {
        return this;
      },
      lean: async () => [application]
    };
  });

  const server = await startTestServer(t);

  const response = await fetch(
    `${server.url}/api/careers/applications`,
    { headers: careerAuthHeaders(admin) }
  );

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.count, 1);
  assert.equal(body.applications[0].fullName, "Test Applicant");
});

test("administrator can view an individual application", async t => {
  const admin = makeCareerUser();
  t.mock.method(User, "findById", async () => admin);

  const application = {
    _id: APPLICATION_ID,
    fullName: "Test Applicant",
    status: "received"
  };

  t.mock.method(JobApplication, "findById", id => {
    assert.equal(id, APPLICATION_ID);

    return {
      populate() {
        return this;
      },
      lean: async () => application
    };
  });

  const server = await startTestServer(t);

  const response = await fetch(
    `${server.url}/api/careers/applications/${APPLICATION_ID}`,
    { headers: careerAuthHeaders(admin) }
  );

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.application.fullName, "Test Applicant");
});

test("administrator can update applicant status and internal notes", async t => {
  const admin = makeCareerUser();
  t.mock.method(User, "findById", async () => admin);

  const updatedApplication = {
    _id: APPLICATION_ID,
    status: "shortlisted",
    internalNotes: "Interview round to be scheduled."
  };

  t.mock.method(JobApplication, "findByIdAndUpdate", (id, update) => {
    assert.equal(id, APPLICATION_ID);
    assert.equal(update.$set.status, "shortlisted");
    assert.equal(
      update.$set.internalNotes,
      "Interview round to be scheduled."
    );
    assert.equal(String(update.$set.reviewedBy), String(admin._id));
    assert.ok(update.$set.reviewedAt instanceof Date);

    return {
      populate: async () => updatedApplication
    };
  });

  const server = await startTestServer(t);

  const response = await fetch(
    `${server.url}/api/careers/applications/${APPLICATION_ID}/status`,
    {
      method: "PATCH",
      headers: careerAuthHeaders(admin),
      body: JSON.stringify({
        status: "shortlisted",
        internalNotes: "Interview round to be scheduled."
      })
    }
  );

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.application.status, "shortlisted");
  assert.equal(
    body.application.internalNotes,
    "Interview round to be scheduled."
  );
});

// =====================================
// CAREERS VALIDATION TESTS
// =====================================

async function authenticatedAdminServer(t) {
  const admin = makeCareerUser();
  t.mock.method(User, "findById", async () => admin);
  const server = await startTestServer(t);
  return { ...server, admin, headers: careerAuthHeaders(admin) };
}

test("rejects vacancy with empty title", async t => {
  const { url, headers } = await authenticatedAdminServer(t);
  const response = await fetch(`${url}/api/careers/jobs`, {
    method: "POST", headers,
    body: JSON.stringify({ title: " ", description: "Valid description" })
  });
  assert.equal(response.status, 400);
});

test("rejects vacancy with title exceeding 200 characters", async t => {
  const { url, headers } = await authenticatedAdminServer(t);
  const response = await fetch(`${url}/api/careers/jobs`, {
    method: "POST", headers,
    body: JSON.stringify({ title: "A".repeat(201), description: "Valid description" })
  });
  assert.equal(response.status, 400);
});

test("rejects vacancy with empty description", async t => {
  const { url, headers } = await authenticatedAdminServer(t);
  const response = await fetch(`${url}/api/careers/jobs`, {
    method: "POST", headers,
    body: JSON.stringify({ title: "Valid title", description: " " })
  });
  assert.equal(response.status, 400);
});

test("rejects vacancy with description exceeding 15000 characters", async t => {
  const { url, headers } = await authenticatedAdminServer(t);
  const response = await fetch(`${url}/api/careers/jobs`, {
    method: "POST", headers,
    body: JSON.stringify({ title: "Valid title", description: "A".repeat(15001) })
  });
  assert.equal(response.status, 400);
});

test("rejects invalid employment type", async t => {
  const { url, headers } = await authenticatedAdminServer(t);
  const response = await fetch(`${url}/api/careers/jobs`, {
    method: "POST", headers,
    body: JSON.stringify({ title: "Valid title", description: "Valid description", employmentType: "Permanent" })
  });
  assert.equal(response.status, 400);
});

test("rejects invalid job status", async t => {
  const { url, headers } = await authenticatedAdminServer(t);
  const response = await fetch(`${url}/api/careers/jobs`, {
    method: "POST", headers,
    body: JSON.stringify({ title: "Valid title", description: "Valid description", status: "published" })
  });
  assert.equal(response.status, 400);
});

test("rejects invalid application deadline", async t => {
  const { url, headers } = await authenticatedAdminServer(t);
  const response = await fetch(`${url}/api/careers/jobs`, {
    method: "POST", headers,
    body: JSON.stringify({ title: "Valid title", description: "Valid description", applicationDeadline: "not-a-date" })
  });
  assert.equal(response.status, 400);
});

test("rejects requirements that are not an array", async t => {
  const { url, headers } = await authenticatedAdminServer(t);
  const response = await fetch(`${url}/api/careers/jobs`, {
    method: "POST", headers,
    body: JSON.stringify({ title: "Valid title", description: "Valid description", requirements: "Communication" })
  });
  assert.equal(response.status, 400);
});

test("rejects empty vacancy update", async t => {
  const { url, headers } = await authenticatedAdminServer(t);
  const response = await fetch(`${url}/api/careers/jobs/${JOB_ID}`, {
    method: "PATCH", headers, body: JSON.stringify({})
  });
  assert.equal(response.status, 400);
});

test("rejects invalid slug in vacancy update", async t => {
  const { url, headers } = await authenticatedAdminServer(t);
  const response = await fetch(`${url}/api/careers/jobs/${JOB_ID}`, {
    method: "PATCH", headers,
    body: JSON.stringify({ slug: "---" })
  });
  assert.equal(response.status, 400);
});

test("rejects invalid deadline in vacancy update", async t => {
  const { url, headers } = await authenticatedAdminServer(t);
  const response = await fetch(`${url}/api/careers/jobs/${JOB_ID}`, {
    method: "PATCH", headers,
    body: JSON.stringify({ applicationDeadline: "invalid-date" })
  });
  assert.equal(response.status, 400);
});

test("rejects invalid job filter when listing applications", async t => {
  const { url, headers } = await authenticatedAdminServer(t);
  const response = await fetch(`${url}/api/careers/applications?job=invalid-id`, {
    headers
  });
  assert.equal(response.status, 400);
});
