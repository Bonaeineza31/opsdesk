const assert = require("node:assert/strict");
const { createMemoryStore } = require("../src/db/memoryStore");
const { seedDatabase } = require("../src/db/seed");
const { createApp } = require("../src/app");

const TEST_CONFIG = {
  port: 0,
  nodeEnv: "test",
  jwtSecret: "opsdesk-unit-test-secret",
  jwtExpiresIn: "1h",
  corsOrigin: "*",
};

async function startTestApp(configOverrides = {}) {
  const store = createMemoryStore();
  await store.init();
  await seedDatabase(store);
  const app = createApp({ store, config: { ...TEST_CONFIG, ...configOverrides } });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  return {
    baseUrl: `http://127.0.0.1:${server.address().port}`,
    store,
    async close() {
      await new Promise((resolve) => server.close(resolve));
      await store.close();
    },
  };
}

async function api(baseUrl, path, { method = "GET", token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, text, json };
}

async function login(baseUrl, email, password) {
  const res = await api(baseUrl, "/api/auth/login", { method: "POST", body: { email, password } });
  assert.equal(res.status, 200, `Login failed for ${email}: ${res.text}`);
  return res.json;
}

const ACCOUNTS = {
  admin: ["admin@acmobility.test", "AdminPass123!"],
  support: ["support@acmobility.test", "SupportPass123!"],
  employee: ["employee@acmobility.test", "EmployeePass123!"],
};

async function loginAs(baseUrl, role) {
  return login(baseUrl, ...ACCOUNTS[role]);
}

module.exports = { TEST_CONFIG, startTestApp, api, login, loginAs };
