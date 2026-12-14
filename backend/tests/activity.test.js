const test = require("node:test");
const assert = require("node:assert/strict");
const { createMemoryStore } = require("../src/db/memoryStore");
const { seedDefaultUsers } = require("../src/db/seed");
const { createApp } = require("../src/app");

const CONFIG = {
  port: 0,
  nodeEnv: "test",
  jwtSecret: "opsdesk-activity-test-secret",
  jwtExpiresIn: "1h",
  corsOrigin: "*",
};

async function startApp() {
  const store = createMemoryStore();
  await store.init();
  await seedDefaultUsers(store);
  const server = await new Promise((resolve) => {
    const s = createApp({ store, config: CONFIG }).listen(0, "127.0.0.1", () => resolve(s));
  });
  return {
    baseUrl: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

async function call(baseUrl, path, { method = "GET", token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, json: text ? JSON.parse(text) : null };
}

async function signIn(baseUrl, email, password) {
  const res = await call(baseUrl, "/api/auth/login", { method: "POST", body: { email, password } });
  assert.equal(res.status, 200);
  return res.json;
}

test("activity supports create, read, update and delete with the right roles", async () => {
  const ctx = await startApp();
  try {
    const admin = await signIn(ctx.baseUrl, "admin@acmobility.test", "AdminPass123!");
    const support = await signIn(ctx.baseUrl, "support@acmobility.test", "SupportPass123!");
    const employee = await signIn(ctx.baseUrl, "employee@acmobility.test", "EmployeePass123!");

    const ticket = await call(ctx.baseUrl, "/api/tickets", {
      method: "POST",
      token: employee.token,
      body: { title: "VPN down", description: "Cannot connect", department: "IT", priority: "high" },
    });
    const ticketId = ticket.json.ticket.id;

    // Creating a ticket already logged a "ticket_created" entry.
    const initial = await call(ctx.baseUrl, `/api/activity?ticket_id=${ticketId}`, { token: admin.token });
    assert.equal(initial.json.activity.length, 1);
    assert.equal(initial.json.activity[0].type, "ticket_created");

    // CREATE: support can, employees cannot.
    const note = { ticket_id: ticketId, type: "note", details: { message: "Looking into it" } };
    assert.equal((await call(ctx.baseUrl, "/api/activity", { method: "POST", token: employee.token, body: note })).status, 403);
    const created = await call(ctx.baseUrl, "/api/activity", { method: "POST", token: support.token, body: note });
    assert.equal(created.status, 201);
    assert.equal(created.json.activity.type, "note");
    assert.equal(created.json.activity.actor_name, "OpsDesk Support");
    assert.equal(created.json.activity.ticket_title, "VPN down");
    assert.equal("ticket_created_by" in created.json.activity, false);
    const id = created.json.activity.id;

    // CREATE validation
    const badBodies = [
      { ...note, ticket_id: "abc" },
      { ...note, type: "nope" },
      { ...note, details: {} },
      { ...note, details: "text" },
    ];
    for (const body of badBodies) {
      assert.equal((await call(ctx.baseUrl, "/api/activity", { method: "POST", token: admin.token, body })).status, 400);
    }
    assert.equal(
      (await call(ctx.baseUrl, "/api/activity", { method: "POST", token: admin.token, body: { ...note, ticket_id: 9999 } })).status,
      404
    );

    // READ one: the ticket owner can, other employees cannot.
    assert.equal((await call(ctx.baseUrl, `/api/activity/${id}`, { token: employee.token })).status, 200);
    const stranger = await call(ctx.baseUrl, "/api/auth/register", {
      method: "POST",
      body: { name: "Other", email: "other@acmobility.test", password: "secret12", department: "IT" },
    });
    assert.equal(stranger.status, 201);
    const other = await signIn(ctx.baseUrl, "other@acmobility.test", "secret12");
    assert.equal((await call(ctx.baseUrl, `/api/activity/${id}`, { token: other.token })).status, 403);
    assert.equal((await call(ctx.baseUrl, "/api/activity/9999", { token: admin.token })).status, 404);

    // UPDATE: admin only.
    const edit = { details: { message: "Fixed the VPN profile" } };
    assert.equal((await call(ctx.baseUrl, `/api/activity/${id}`, { method: "PATCH", token: support.token, body: edit })).status, 403);
    const updated = await call(ctx.baseUrl, `/api/activity/${id}`, { method: "PATCH", token: admin.token, body: edit });
    assert.equal(updated.status, 200);
    assert.equal(updated.json.activity.details.message, "Fixed the VPN profile");
    assert.equal(
      (await call(ctx.baseUrl, `/api/activity/${id}`, { method: "PATCH", token: admin.token, body: {} })).status,
      400
    );
    assert.equal(
      (await call(ctx.baseUrl, `/api/activity/${id}`, { method: "PATCH", token: admin.token, body: { details: {} } })).status,
      400
    );

    // DELETE: admin only.
    assert.equal((await call(ctx.baseUrl, `/api/activity/${id}`, { method: "DELETE", token: support.token })).status, 403);
    assert.equal((await call(ctx.baseUrl, `/api/activity/${id}`, { method: "DELETE", token: admin.token })).status, 200);
    assert.equal((await call(ctx.baseUrl, `/api/activity/${id}`, { method: "DELETE", token: admin.token })).status, 404);
    assert.equal((await call(ctx.baseUrl, `/api/activity/${id}`, { token: admin.token })).status, 404);
  } finally {
    await ctx.close();
  }
});
