
const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const { once } = require("node:events");

const User = require("../models/User");
const aiAssistantRoutes = require("../routes/aiAssistantRoutes");

process.env.JWT_SECRET ||= "harvestiq-ai-test-secret";

const nativeFetch = globalThis.fetch;
let requestIpCounter = 1;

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

function configureCloudflare(t, options = {}) {
  setTestEnv(t, "CLOUDFLARE_ACCOUNT_ID", options.accountId || "test-account-id");
  setTestEnv(t, "CLOUDFLARE_API_TOKEN", options.apiToken || "test-cloudflare-token");

  if (options.model !== undefined) {
    setTestEnv(t, "CLOUDFLARE_MODEL", options.model);
  } else if (options.clearModel) {
    restoreEnv(t, "CLOUDFLARE_MODEL");
    delete process.env.CLOUDFLARE_MODEL;
  }
}

async function startServer(t, options = {}) {
  const role = options.role || "customer";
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

async function postMessage(
  url,
  token,
  messages = [{ role: "user", content: "Hello" }],
  options = {}
) {
  const ip =
    options.ip || `198.51.100.${requestIpCounter++}`;

  return nativeFetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      "X-Forwarded-For": ip
    },
    body: JSON.stringify({ messages })
  });
}

function cloudflareResponse(
  content,
  finishReason = "stop",
  options = {}
) {
  return new Response(
    JSON.stringify({
      choices: [
        {
          finish_reason: finishReason,
          message: {
            content,
            ...(options.messageFields || {})
          }
        }
      ],
      usage: {
        completion_tokens: 100
      }
    }),
    {
      status: options.status || 200,
      headers: { "Content-Type": "application/json" }
    }
  );
}

test("AI Assistant rejects unauthenticated requests", async (t) => {
  configureCloudflare(t);

  const { url } = await startServer(t, {
    authenticated: false
  });

  const response = await postMessage(url, null);

  assert.equal(response.status, 401);
});

test("AI Assistant rejects non-customer account roles", async (t) => {
  configureCloudflare(t);

  const { url, token } = await startServer(t, {
    role: "admin"
  });

  const response = await postMessage(url, token);
  const data = await response.json();

  assert.equal(response.status, 403);
  assert.equal(data.success, false);
});

test("AI Assistant rejects vendor accounts", async (t) => {
  configureCloudflare(t);

  const { url, token } = await startServer(t, {
    role: "vendor"
  });

  const response = await postMessage(url, token);

  assert.equal(response.status, 403);
});

test("AI Assistant returns 503 when Cloudflare account ID is missing", async (t) => {
  restoreEnv(t, "CLOUDFLARE_ACCOUNT_ID");
  delete process.env.CLOUDFLARE_ACCOUNT_ID;
  setTestEnv(t, "CLOUDFLARE_API_TOKEN", "test-token");

  const { url, token } = await startServer(t);
  const response = await postMessage(url, token);
  const data = await response.json();

  assert.equal(response.status, 503);
  assert.equal(data.success, false);
});

test("AI Assistant returns 503 when Cloudflare API token is missing", async (t) => {
  setTestEnv(t, "CLOUDFLARE_ACCOUNT_ID", "test-account");
  restoreEnv(t, "CLOUDFLARE_API_TOKEN");
  delete process.env.CLOUDFLARE_API_TOKEN;

  const { url, token } = await startServer(t);
  const response = await postMessage(url, token);
  const data = await response.json();

  assert.equal(response.status, 503);
  assert.equal(data.success, false);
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

test("AI Assistant rejects missing or empty message arrays", async (t) => {
  configureCloudflare(t);

  const { url, token } = await startServer(t);

  const missingResponse = await nativeFetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({})
  });
  const missingData = await missingResponse.json();
  assert.equal(missingResponse.status, 400);
  assert.equal(missingData.success, false);

  for (const messages of [[], "invalid"]) {
    const response = await postMessage(url, token, messages);
    const data = await response.json();

    assert.equal(response.status, 400);
    assert.equal(data.success, false);
  }
});

test("AI Assistant rejects conversations containing more than 10 messages", async (t) => {
  configureCloudflare(t);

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

test("AI Assistant rejects invalid message formats", async (t) => {
  configureCloudflare(t);

  const { url, token } = await startServer(t);

  const invalidMessages = [
    [{ role: "user", content: "   " }],
    [{ role: "assistant", content: "Invalid first message" }],
    [{ role: "user", content: 123 }],
    [{ role: "user", content: "Hello" }, { role: "user", content: "Again" }]
  ];

  for (const messages of invalidMessages) {
    const response = await postMessage(url, token, messages);
    const data = await response.json();

    assert.equal(response.status, 400);
    assert.equal(data.success, false);
  }
});

test("AI Assistant requires the latest message to be from the user", async (t) => {
  configureCloudflare(t);

  const { url, token } = await startServer(t);

  const response = await postMessage(url, token, [
    { role: "user", content: "Hello" },
    { role: "assistant", content: "Hi there" }
  ]);

  const data = await response.json();

  assert.equal(response.status, 400);
  assert.equal(data.success, false);
});

test("AI Assistant rejects user messages longer than 1500 characters", async (t) => {
  configureCloudflare(t);

  const { url, token } = await startServer(t);

  const response = await postMessage(url, token, [
    { role: "user", content: "a".repeat(1501) }
  ]);

  const data = await response.json();

  assert.equal(response.status, 400);
  assert.match(data.message, /1500 characters/i);
});

test("AI Assistant accepts a user message of exactly 1500 characters", async (t) => {
  configureCloudflare(t);

  const { url, token } = await startServer(t);

  t.mock.method(globalThis, "fetch", async () =>
    cloudflareResponse("Accepted")
  );

  const response = await postMessage(url, token, [
    { role: "user", content: "a".repeat(1500) }
  ]);

  const data = await response.json();

  assert.equal(response.status, 200);
  assert.equal(data.answer, "Accepted");
});

test("AI Assistant rejects assistant history longer than 6000 characters", async (t) => {
  configureCloudflare(t);

  const { url, token } = await startServer(t);

  const response = await postMessage(url, token, [
    { role: "user", content: "Hello" },
    { role: "assistant", content: "a".repeat(6001) },
    { role: "user", content: "Continue" }
  ]);

  const data = await response.json();

  assert.equal(response.status, 400);
  assert.match(data.message, /conversation history is too long/i);
});

test("AI Assistant accepts assistant history of exactly 6000 characters", async (t) => {
  configureCloudflare(t);

  const { url, token } = await startServer(t);

  t.mock.method(globalThis, "fetch", async () =>
    cloudflareResponse("History accepted")
  );

  const response = await postMessage(url, token, [
    { role: "user", content: "Previous question" },
    { role: "assistant", content: "a".repeat(6000) },
    { role: "user", content: "Continue" }
  ]);

  const data = await response.json();

  assert.equal(response.status, 200);
  assert.equal(data.answer, "History accepted");
});

test("AI Assistant sends the correct Cloudflare request and returns its answer", async (t) => {
  configureCloudflare(t, {
    accountId: "test-account-id",
    apiToken: "test-cloudflare-token",
    model: "@cf/zai-org/glm-4.7-flash"
  });

  const { url, token } = await startServer(t);

  let capturedUrl;
  let capturedOptions;

  t.mock.method(globalThis, "fetch", async (requestUrl, options) => {
    capturedUrl = requestUrl;
    capturedOptions = options;

    return cloudflareResponse("Welcome to HarvestIQ!");
  });

  const response = await postMessage(url, token, [
    { role: "user", content: "Tell me about HarvestIQ." }
  ]);

  const data = await response.json();
  const requestBody = JSON.parse(capturedOptions.body);

  assert.equal(response.status, 200);
  assert.equal(data.success, true);
  assert.equal(data.answer, "Welcome to HarvestIQ!");

  assert.equal(
    capturedUrl,
    "https://api.cloudflare.com/client/v4/accounts/test-account-id/ai/v1/chat/completions"
  );

  assert.equal(requestBody.model, "@cf/zai-org/glm-4.7-flash");
  assert.equal(requestBody.messages.length, 2);
  assert.equal(requestBody.messages[0].role, "system");
  assert.match(requestBody.messages[0].content, /Customer Portal/);
  assert.match(requestBody.messages[0].content, /My Bookings/);
  assert.match(requestBody.messages[0].content, /Our Services/);
  assert.match(requestBody.messages[0].content, /mobile agricultural toll-processing initiative/i);
  assert.match(requestBody.messages[0].content, /truck-mounted mobile processing units/i);
  assert.match(requestBody.messages[0].content, /cold press oil extraction/i);
  assert.match(requestBody.messages[0].content, /cleaning/i);
  assert.match(requestBody.messages[0].content, /grading/i);
  assert.match(requestBody.messages[0].content, /dehydration/i);
  assert.match(requestBody.messages[0].content, /Do not invent company history/i);
  assert.match(requestBody.messages[0].content, /certifications/i);
  assert.equal(requestBody.messages[1].content, "Tell me about HarvestIQ.");
  assert.equal(requestBody.max_completion_tokens, 1200);
  assert.equal(requestBody.temperature, 0.3);
  assert.equal(requestBody.stream, false);
  assert.deepEqual(requestBody.chat_template_kwargs, {
    enable_thinking: false,
    clear_thinking: true
  });

  assert.equal(
    capturedOptions.headers.Authorization,
    "Bearer test-cloudflare-token"
  );

  assert.equal(capturedOptions.method, "POST");
  assert.ok(capturedOptions.signal);
});

test("AI Assistant uses the default Cloudflare model when no model is configured", async (t) => {
  configureCloudflare(t, { clearModel: true });

  const { url, token } = await startServer(t);

  let capturedBody;

  t.mock.method(globalThis, "fetch", async (_, options) => {
    capturedBody = JSON.parse(options.body);
    return cloudflareResponse("Default model response");
  });

  const response = await postMessage(url, token);
  const data = await response.json();

  assert.equal(response.status, 200);
  assert.equal(data.answer, "Default model response");
  assert.equal(
    capturedBody.model,
    "@cf/zai-org/glm-4.7-flash"
  );
});

test("AI Assistant extracts text from Cloudflare content arrays", async (t) => {
  configureCloudflare(t);

  const { url, token } = await startServer(t);

  t.mock.method(globalThis, "fetch", async () =>
    cloudflareResponse([
      { type: "text", text: "First part." },
      { type: "image", image: "ignored" },
      { type: "text", text: "Second part." }
    ])
  );

  const response = await postMessage(url, token);
  const data = await response.json();

  assert.equal(response.status, 200);
  assert.equal(data.answer, "First part.\nSecond part.");
});

test("AI Assistant retries an empty first response", async (t) => {
  configureCloudflare(t);

  const { url, token } = await startServer(t);

  let attempts = 0;
  const tokenBudgets = [];

  t.mock.method(globalThis, "fetch", async (_, options) => {
    attempts += 1;
    tokenBudgets.push(
      JSON.parse(options.body).max_completion_tokens
    );

    if (attempts === 1) {
      return cloudflareResponse("");
    }

    return cloudflareResponse("Recovered response");
  });

  const response = await postMessage(url, token);
  const data = await response.json();

  assert.equal(response.status, 200);
  assert.equal(data.answer, "Recovered response");
  assert.equal(attempts, 2);
  assert.deepEqual(tokenBudgets, [1200, 1800]);
});

test("AI Assistant retries a truncated first response", async (t) => {
  configureCloudflare(t);

  const { url, token } = await startServer(t);

  let attempts = 0;

  t.mock.method(globalThis, "fetch", async () => {
    attempts += 1;

    if (attempts === 1) {
      return cloudflareResponse("Partial response", "length");
    }

    return cloudflareResponse("Complete response", "stop");
  });

  const response = await postMessage(url, token);
  const data = await response.json();

  assert.equal(response.status, 200);
  assert.equal(data.answer, "Complete response");
  assert.equal(attempts, 2);
});

test("AI Assistant warns when the retry is still truncated", async (t) => {
  configureCloudflare(t);

  const { url, token } = await startServer(t);

  let attempts = 0;

  t.mock.method(globalThis, "fetch", async () => {
    attempts += 1;
    return cloudflareResponse("Partial response", "length");
  });

  const response = await postMessage(url, token);
  const data = await response.json();

  assert.equal(response.status, 200);
  assert.equal(attempts, 2);
  assert.match(data.answer, /response may be incomplete/i);
  assert.match(data.answer, /ask me to continue/i);
});

test("AI Assistant returns 502 when both attempts are empty", async (t) => {
  configureCloudflare(t);

  const { url, token } = await startServer(t);

  let attempts = 0;

  t.mock.method(globalThis, "fetch", async () => {
    attempts += 1;
    return cloudflareResponse("");
  });

  const response = await postMessage(url, token);
  const data = await response.json();

  assert.equal(response.status, 502);
  assert.equal(data.success, false);
  assert.equal(attempts, 2);
  assert.match(data.message, /shorter message/i);
});

test("AI Assistant handles Cloudflare HTTP errors safely without retrying", async (t) => {
  configureCloudflare(t);

  const { url, token } = await startServer(t);

  let attempts = 0;

  t.mock.method(globalThis, "fetch", async () => {
    attempts += 1;

    return new Response(
      JSON.stringify({
        errors: [{ message: "Internal provider error" }]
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
  assert.equal(attempts, 1);
  assert.doesNotMatch(JSON.stringify(data), /Internal provider error/);
});

test("AI Assistant handles Cloudflare request timeouts", async (t) => {
  configureCloudflare(t);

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

test("AI Assistant handles Cloudflare connection failures", async (t) => {
  configureCloudflare(t);

  const { url, token } = await startServer(t);

  t.mock.method(globalThis, "fetch", async () => {
    throw new Error("Network connection failed");
  });

  const response = await postMessage(url, token);
  const data = await response.json();

  assert.equal(response.status, 502);
  assert.equal(data.success, false);
  assert.match(data.message, /could not connect/i);
});

test("AI Assistant does not expose provider error details in responses", async (t) => {
  configureCloudflare(t);

  const { url, token } = await startServer(t);

  t.mock.method(globalThis, "fetch", async () =>
    new Response("not-json", { status: 200 })
  );

  const response = await postMessage(url, token);
  const data = await response.json();

  assert.equal(response.status, 502);
  assert.equal(data.success, false);
  assert.doesNotMatch(JSON.stringify(data), /not-json/);
});
