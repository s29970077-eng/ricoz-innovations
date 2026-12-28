
const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const { once } = require("node:events");

const User = require("../models/User");
const aiAssistantRoutes = require("../routes/aiAssistantRoutes");

process.env.JWT_SECRET ||= "harvestiq-ai-test-secret";
process.env.OPENAI_MODEL ||= "test-model";

function restoreEnv(t, key) {
  const originalValue = process.env[key];

  t.after(() => {
    if (originalValue === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = originalValue;
    }
  });
}

function setTestEnv(t, key, value) {
  restoreEnv(t, key);
  process.env[key] = value;
}

async function startServer(t, options = {}) {
  const role = options.role || "admin";
  const authenticated = options.authenticated !== false;

  const user = {
    _id: "507f1f77bcf86cd799439011",
    name: "Test User",
    email: "test@harvestiq.com",
    role,
    isActive: true,
    vendorApprovalStatus: role === "vendor" ? "approved" : null
  };

  let token;

  if (authenticated) {
    t.mock.method(User, "findById", async () => user);

    token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET
    );
  }

  const app = express();

  app.set("trust proxy", 1);
  app.use(express.json());
  app.use("/api/ai-assistant", aiAssistantRoutes);

  const server = app.listen(0);
  await once(server, "listening");

  t.after(async () => {
    server.closeAllConnections?.();

    await new Promise((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error);
        else resolve();
      });
    });
  });

  const address = server.address();

  return {
    url: `http://127.0.0.1:${address.port}/api/ai-assistant`,
    token
  };
}

const nativeFetch = globalThis.fetch;

async function postMessage(
  url,
  token,
  messages = [{ role: "user", content: "Hello" }],
  options = {}
) {
  return nativeFetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.ip ? { "X-Forwarded-For": options.ip } : {})
    },
    body: JSON.stringify({ messages })
  });
}

test("AI Assistant rejects unauthenticated requests", async (t) => {
  const { url } = await startServer(t, { authenticated: false });

  const response = await postMessage(url, null);

  assert.equal(response.status, 401);
});

test("AI Assistant enforces its request rate limit", async (t) => {
  configureCloudflare(t);

  const { url, token } = await startServer(t);
  const options = { ip: "198.51.100.42" };

  // Mock Cloudflare so this test never makes real API requests.
  t.mock.method(globalThis, "fetch", async () =>
    cloudflareResponse("Test response")
  );

  for (let index = 0; index < 12; index += 1) {
    const response = await postMessage(
      url,
      token,
      undefined,
      options
    );

    assert.equal(response.status, 200);
  }

  const limitedResponse = await postMessage(
    url,
    token,
    undefined,
    options
  );

  const data = await limitedResponse.json();

  assert.equal(limitedResponse.status, 429);
  assert.equal(data.success, false);
  assert.match(data.message, /too many assistant requests/i);
});

test("AI Assistant returns 503 when OpenAI API key is missing", async (t) => {
  restoreEnv(t, "OPENAI_API_KEY");
  delete process.env.OPENAI_API_KEY;

  const { url, token } = await startServer(t);
  const response = await postMessage(url, token);
  const data = await response.json();

  assert.equal(response.status, 503);
  assert.equal(data.success, false);
});

test("AI Assistant returns 503 when OpenAI model is missing", async (t) => {
  setTestEnv(t, "OPENAI_API_KEY", "test-api-key");

  restoreEnv(t, "OPENAI_MODEL");
  delete process.env.OPENAI_MODEL;

  const { url, token } = await startServer(t);
  const response = await postMessage(url, token);
  const data = await response.json();

  assert.equal(response.status, 503);
  assert.equal(data.success, false);
});

test("AI Assistant rejects unsupported account roles", async (t) => {
  setTestEnv(t, "OPENAI_API_KEY", "test-api-key");

  const { url, token } = await startServer(t, {
    role: "unknown"
  });

  const response = await postMessage(url, token);
  const data = await response.json();

  assert.equal(response.status, 403);
  assert.equal(data.success, false);
});

test("AI Assistant rejects invalid message formats", async (t) => {
  setTestEnv(t, "OPENAI_API_KEY", "test-api-key");

  const { url, token } = await startServer(t);

  const response = await postMessage(url, token, [
    { role: "user", content: "   " }
  ]);

  const data = await response.json();

  assert.equal(response.status, 400);
  assert.equal(data.success, false);
});

test("AI Assistant rejects conversations containing more than 10 messages", async (t) => {
  setTestEnv(t, "OPENAI_API_KEY", "test-api-key");

  const { url, token } = await startServer(t);

  const messages = Array.from({ length: 11 }, (_, index) => ({
    role: index % 2 === 0 ? "user" : "assistant",
    content: "Test message"
  }));

  const response = await postMessage(url, token, messages);
  const data = await response.json();

  assert.equal(response.status, 400);
  assert.equal(data.success, false);
});

test("AI Assistant requires the latest message to be from the user", async (t) => {
  setTestEnv(t, "OPENAI_API_KEY", "test-api-key");

  const { url, token } = await startServer(t);

  const response = await postMessage(url, token, [
    { role: "user", content: "Hello" },
    { role: "assistant", content: "Hi there" }
  ]);

  const data = await response.json();

  assert.equal(response.status, 400);
  assert.equal(data.success, false);
});

test("AI Assistant sends a role-specific request and returns the answer", async (t) => {
  setTestEnv(t, "OPENAI_API_KEY", "test-api-key");
  setTestEnv(t, "OPENAI_MODEL", "test-model");

  const { url, token } = await startServer(t, {
    role: "customer"
  });

  let capturedUrl;
  let capturedOptions;

  t.mock.method(globalThis, "fetch", async (requestUrl, options) => {
    capturedUrl = requestUrl;
    capturedOptions = options;

    return new Response(
      JSON.stringify({
        output: [
          {
            type: "message",
            content: [
              {
                type: "output_text",
                text: "Welcome to HarvestIQ!"
              }
            ]
          }
        ]
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" }
      }
    );
  });

  const response = await postMessage(url, token, [
    { role: "user", content: "Tell me about HarvestIQ." }
  ]);

  const data = await response.json();
  const requestBody = JSON.parse(capturedOptions.body);

  assert.equal(response.status, 200);
  assert.equal(data.success, true);
  assert.equal(data.answer, "Welcome to HarvestIQ!");

  assert.equal(capturedUrl, "https://api.openai.com/v1/responses");
  assert.equal(requestBody.model, "test-model");
  assert.equal(requestBody.tools.length, 0);
  assert.equal(requestBody.max_output_tokens, 500);
  assert.match(requestBody.instructions, /customer/i);
  assert.equal(requestBody.input[0].content, "Tell me about HarvestIQ.");
  assert.equal(
    capturedOptions.headers.Authorization,
    "Bearer test-api-key"
  );
});

test("AI Assistant handles OpenAI API errors safely", async (t) => {
  setTestEnv(t, "OPENAI_API_KEY", "test-api-key");

  const { url, token } = await startServer(t);

  t.mock.method(globalThis, "fetch", async () => {
    return new Response(
      JSON.stringify({
        error: { message: "Internal provider error" }
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" }
      }
    );
  });

  const response = await postMessage(url, token);
  const data = await response.json();

  assert.equal(response.status, 502);
  assert.equal(data.success, false);
  assert.doesNotMatch(JSON.stringify(data), /Internal provider error/);
});

test("AI Assistant handles OpenAI request timeouts", async (t) => {
  setTestEnv(t, "OPENAI_API_KEY", "test-api-key");

  const { url, token } = await startServer(t);

  t.mock.method(globalThis, "fetch", async () => {
    const error = new Error("Request timed out");
    error.name = "TimeoutError";
    throw error;
  });

  const response = await postMessage(url, token);
  const data = await response.json();

  assert.equal(response.status, 504);
  assert.equal(data.success, false);
  assert.match(data.message, /too long/i);
});
