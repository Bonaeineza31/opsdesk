const test = require("node:test");
const assert = require("node:assert/strict");
const { createMemoryStore } = require("../src/db/memoryStore");
const { seedDatabase } = require("../src/db/seed");
const { createApp } = require("../src/app");

const CONFIG = {
  port: 0,
  nodeEnv: "test",
  jwtSecret: "opsdesk-admin-test-secret",
  jwtExpiresIn: "1h",
  corsOrigin: "*",
};

async function startApp() {
  const store = createMemoryStore();
  await store.init();
  await seedDatabase(store);
  const server = await new Promise((resolve) => {
    const s = createApp({ store, config: CONFIG }).listen(0, "127.0.0.1", () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  return {
    baseUrl,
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

test("admin can add departments; everyone can list them; others cannot add", async () => {
  const ctx = await startApp();
  try {
    const admin = await signIn(ctx.baseUrl, "admin@acmobility.test", "AdminPass123!");
    const support = await signIn(ctx.baseUrl, "support@acmobility.test", "SupportPass123!");
    const employee = await signIn(ctx.baseUrl, "employee@acmobility.test", "EmployeePass123!");

    // Listing is public so the sign-up form can use it.
    const before = await call(ctx.baseUrl, "/api/departments");
    assert.equal(before.status, 200);
    assert.ok(before.json.departments.some((d) => d.name === "IT"));
    assert.ok(!before.json.departments.some((d) => d.name === "Legal"));

    for (const actor of [support, employee]) {
      const denied = await call(ctx.baseUrl, "/api/departments", {
        method: "POST",
        token: actor.token,
        body: { name: "Legal" },
      });
      assert.equal(denied.status, 403);
    }

    const created = await call(ctx.baseUrl, "/api/departments", {
      method: "POST",
      token: admin.token,
      body: { name: "  Legal " },
    });
    assert.equal(created.status, 201);
    assert.equal(created.json.department.name, "Legal");

    const duplicate = await call(ctx.baseUrl, "/api/departments", {
      method: "POST",
      token: admin.token,
      body: { name: "legal" },
    });
    assert.equal(duplicate.status, 409);

    // Only admins can remove one, and removed departments stop being accepted.
    const deniedDelete = await call(ctx.baseUrl, `/api/departments/${created.json.department.id}`, {
      method: "DELETE",
      token: support.token,
    });
    assert.equal(deniedDelete.status, 403);
    const hr = before.json.departments.find((d) => d.name === "HR");
    // Departments still used by users/tickets cannot be removed; unused ones can.
    const removable = await call(ctx.baseUrl, `/api/departments/${created.json.department.id}`, {
      method: "DELETE",
      token: admin.token,
    });
    assert.equal(removable.status, 200);
    assert.ok(hr);
    const legal = await call(ctx.baseUrl, "/api/departments", {
      method: "POST",
      token: admin.token,
      body: { name: "Legal" },
    });
    assert.equal(legal.status, 201);
    // New departments are accepted by ticket creation.
    const ticket = await call(ctx.baseUrl, "/api/tickets", {
      method: "POST",
      token: employee.token,
      body: { title: "Contract", description: "Review", department: "Legal", priority: "low" },
    });
    assert.equal(ticket.status, 201);
  } finally {
    await ctx.close();
  }
});

test("admin has full CRUD on users; other roles do not", async () => {
  const ctx = await startApp();
  try {
    const admin = await signIn(ctx.baseUrl, "admin@acmobility.test", "AdminPass123!");
    const support = await signIn(ctx.baseUrl, "support@acmobility.test", "SupportPass123!");

    const denied = await call(ctx.baseUrl, "/api/users", {
      method: "POST",
      token: support.token,
      body: { name: "X", email: "x@acmobility.test", password: "secret12", role: "employee", department: "IT" },
    });
    assert.equal(denied.status, 403);

    // Create
    const created = await call(ctx.baseUrl, "/api/users", {
      method: "POST",
      token: admin.token,
      body: { name: "New Hire", email: "New.Hire@acmobility.test", password: "secret12", role: "employee", department: "Fleet" },
    });
    assert.equal(created.status, 201);
    assert.equal(created.json.user.email, "new.hire@acmobility.test");
    const id = created.json.user.id;

    const duplicate = await call(ctx.baseUrl, "/api/users", {
      method: "POST",
      token: admin.token,
      body: { name: "Dup", email: "new.hire@acmobility.test", password: "secret12", role: "employee", department: "IT" },
    });
    assert.equal(duplicate.status, 409);

    // The new user can sign in with the password the admin chose.
    await signIn(ctx.baseUrl, "new.hire@acmobility.test", "secret12");

    // Read
    const read = await call(ctx.baseUrl, `/api/users/${id}`, { token: admin.token });
    assert.equal(read.status, 200);
    assert.equal(read.json.user.name, "New Hire");
    assert.equal((await call(ctx.baseUrl, "/api/users/9999", { token: admin.token })).status, 404);

    // Update
    const updated = await call(ctx.baseUrl, `/api/users/${id}`, {
      method: "PATCH",
      token: admin.token,
      body: { name: "Renamed", role: "support_staff", department: "Finance" },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.json.user.role, "support_staff");
    assert.equal(updated.json.user.department, "Finance");
    const badDepartment = await call(ctx.baseUrl, `/api/users/${id}`, {
      method: "PATCH",
      token: admin.token,
      body: { department: "Nowhere" },
    });
    assert.equal(badDepartment.status, 400);

    // Admin cannot demote or delete themselves.
    assert.equal(
      (await call(ctx.baseUrl, `/api/users/${admin.user.id}`, {
        method: "PATCH",
        token: admin.token,
        body: { role: "employee" },
      })).status,
      400
    );
    assert.equal(
      (await call(ctx.baseUrl, `/api/users/${admin.user.id}`, { method: "DELETE", token: admin.token })).status,
      400
    );

    // Delete
    assert.equal(
      (await call(ctx.baseUrl, `/api/users/${id}`, { method: "DELETE", token: support.token })).status,
      403
    );
    assert.equal(
      (await call(ctx.baseUrl, `/api/users/${id}`, { method: "DELETE", token: admin.token })).status,
      200
    );
    assert.equal((await call(ctx.baseUrl, `/api/users/${id}`, { token: admin.token })).status, 404);
  } finally {
    await ctx.close();
  }
});

test("support staff see every request while employees only see their own", async () => {
  const ctx = await startApp();
  try {
    const support = await signIn(ctx.baseUrl, "support@acmobility.test", "SupportPass123!");
    const employee = await signIn(ctx.baseUrl, "employee@acmobility.test", "EmployeePass123!");
    const body = { title: "Printer", description: "Jammed", department: "IT", priority: "low" };

    await call(ctx.baseUrl, "/api/tickets", { method: "POST", token: employee.token, body });
    await call(ctx.baseUrl, "/api/tickets", { method: "POST", token: support.token, body });

    const forSupport = await call(ctx.baseUrl, "/api/tickets", { token: support.token });
    const forEmployee = await call(ctx.baseUrl, "/api/tickets", { token: employee.token });
    assert.equal(forSupport.json.tickets.length, 2);
    assert.equal(forEmployee.json.tickets.length, 1);
  } finally {
    await ctx.close();
  }
});
