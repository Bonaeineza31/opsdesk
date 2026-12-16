const test = require("node:test");
const assert = require("node:assert/strict");
const { createMemoryStore } = require("../src/db/memoryStore");
const { seedDefaultUsers, seedDatabase } = require("../src/db/seed");
const { createApp } = require("../src/app");

const TEST_CONFIG = {
  port: 0,
  nodeEnv: "test",
  jwtSecret: "opsdesk-unit-test-secret",
  jwtExpiresIn: "1h",
  corsOrigin: "*",
};

async function startTestApp() {
  const store = createMemoryStore();
  await store.init();
  await seedDatabase(store);

  const app = createApp({ store, config: TEST_CONFIG });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  return {
    baseUrl,
    store,
    async close() {
      await new Promise((resolve) => server.close(resolve));
      await store.close();
    },
  };
}

async function api(baseUrl, path, { method = "GET", token, body, headers = {} } = {}) {
  const reqHeaders = { ...headers };
  if (token) {
    reqHeaders.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined) {
    reqHeaders["Content-Type"] = "application/json";
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: reqHeaders,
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
  const res = await api(baseUrl, "/api/auth/login", {
    method: "POST",
    body: { email, password },
  });
  assert.equal(res.status, 200, `Login failed for ${email}: ${res.text}`);
  return res.json;
}

test("health, root, and CORS endpoints respond correctly", async () => {
  const ctx = await startTestApp();
  try {
    const health = await api(ctx.baseUrl, "/health", {
      headers: { Origin: "https://opsdesk.vercel.app" },
    });
    assert.equal(health.status, 200);
    assert.equal(health.json.status, "ok");
    assert.equal(health.json.database.status, "ok");
    // Only the application and database status are public.
    assert.deepEqual(Object.keys(health.json).sort(), ["database", "status"]);
    assert.deepEqual(Object.keys(health.json.database), ["status"]);

    const live = await api(ctx.baseUrl, "/health/live");
    assert.equal(live.status, 200);
    assert.deepEqual(live.json, { status: "ok" });
    assert.equal(health.headers.get("access-control-allow-origin"), "*");

    const root = await api(ctx.baseUrl, "/");
    assert.equal(root.status, 200);
    assert.ok(root.text.trim().length > 0);
  } finally {
    await ctx.close();
  }
});

test("seeded accounts login idempotently without exposing passwords", async () => {
  const ctx = await startTestApp();
  try {
    // Calling seedDefaultUsers again must be idempotent
    await seedDefaultUsers(ctx.store);

    const accounts = [
      ["admin@acmobility.test", "AdminPass123!", "admin"],
      ["support@acmobility.test", "SupportPass123!", "support_staff"],
      ["employee@acmobility.test", "EmployeePass123!", "employee"],
    ];

    for (const [email, password, role] of accounts) {
      const data = await login(ctx.baseUrl, email, password);
      assert.ok(data.token);
      assert.equal(data.user.email, email);
      assert.equal(data.user.role, role);
      assert.equal("password" in data.user, false);
      assert.equal("password_hash" in data.user, false);
    }

    const badLogin = await api(ctx.baseUrl, "/api/auth/login", {
      method: "POST",
      body: { email: "employee@acmobility.test", password: "WrongPassword!" },
    });
    assert.equal(badLogin.status, 401);
  } finally {
    await ctx.close();
  }
});

test("registration enforces validation, duplicates, and employee role", async () => {
  const ctx = await startTestApp();
  try {
    const register = await api(ctx.baseUrl, "/api/auth/register", {
      method: "POST",
      body: {
        name: "Test Apprentice",
        email: "newuser@acmobility.test",
        password: "StrongPassword123!",
        department: "Fleet",
        role: "admin",
      },
    });
    assert.equal(register.status, 201);
    assert.equal(register.json.user.role, "employee");
    assert.equal("password_hash" in register.json.user, false);

    const dup = await api(ctx.baseUrl, "/api/auth/register", {
      method: "POST",
      body: {
        name: "Test Apprentice",
        email: "NEWUSER@acmobility.test",
        password: "StrongPassword123!",
        department: "Fleet",
      },
    });
    assert.equal(dup.status, 409);

    const shortPw = await api(ctx.baseUrl, "/api/auth/register", {
      method: "POST",
      body: {
        name: "Short",
        email: "short@acmobility.test",
        password: "123",
        department: "IT",
      },
    });
    assert.equal(shortPw.status, 400);

    const noAuthMe = await api(ctx.baseUrl, "/api/auth/me");
    assert.equal(noAuthMe.status, 401);

    const loginData = await login(ctx.baseUrl, "newuser@acmobility.test", "StrongPassword123!");
    const me = await api(ctx.baseUrl, "/api/auth/me", { token: loginData.token });
    assert.equal(me.status, 200);
    assert.equal(me.json.user.email, "newuser@acmobility.test");
  } finally {
    await ctx.close();
  }
});

test("all users can assign requests and assignees receive ticket access and notifications", async () => {
  const ctx = await startTestApp();
  try {
    const creator = await login(ctx.baseUrl, "employee@acmobility.test", "EmployeePass123!");
    const assigneeRegistration = await api(ctx.baseUrl, "/api/auth/register", {
      method: "POST",
      body: {
        name: "Assigned Employee",
        email: "assigned@acmobility.test",
        password: "Password123!",
        department: "Finance",
      },
    });
    const outsiderRegistration = await api(ctx.baseUrl, "/api/auth/register", {
      method: "POST",
      body: {
        name: "Other Employee",
        email: "other@acmobility.test",
        password: "Password123!",
        department: "HR",
      },
    });
    const assignee = await login(ctx.baseUrl, "assigned@acmobility.test", "Password123!");
    const outsider = await login(ctx.baseUrl, "other@acmobility.test", "Password123!");

    const assigneeList = await api(ctx.baseUrl, "/api/users/assignees", { token: creator.token });
    assert.equal(assigneeList.status, 200);
    assert.ok(assigneeList.json.users.some((user) => user.id === assignee.user.id));
    assert.ok(assigneeList.json.users.every((user) => (
      !("email" in user) && !("password" in user) && !("password_hash" in user)
    )));
    assert.equal((await api(ctx.baseUrl, "/api/users", { token: creator.token })).status, 403);

    const created = await api(ctx.baseUrl, "/api/tickets", {
      method: "POST",
      token: creator.token,
      body: {
        title: "Assigned employee request",
        description: "A request that should notify its assignee.",
        department: "IT",
        priority: "medium",
        assigned_to: assignee.user.id,
      },
    });
    assert.equal(created.status, 201);
    assert.equal(created.json.ticket.assigned_to, assignee.user.id);
    const ticketId = created.json.ticket.id;

    const assignedTickets = await api(ctx.baseUrl, "/api/tickets", { token: assignee.token });
    assert.ok(assignedTickets.json.tickets.some((ticket) => ticket.id === ticketId));
    assert.equal((await api(ctx.baseUrl, `/api/tickets/${ticketId}`, { token: assignee.token })).status, 200);
    assert.equal((await api(ctx.baseUrl, `/api/tickets/${ticketId}/activity`, { token: assignee.token })).status, 200);
    const assignedActivity = await api(ctx.baseUrl, "/api/activity", { token: assignee.token });
    assert.ok(assignedActivity.json.activity.some((entry) => entry.ticket_id === ticketId));
    assert.equal((await api(ctx.baseUrl, `/api/tickets/${ticketId}`, { token: outsider.token })).status, 403);

    assert.equal(assigneeRegistration.status, 201);
    assert.equal(outsiderRegistration.status, 201);
  } finally {
    await ctx.close();
  }
});

test("authenticated users can update their own profile without changing their role", async () => {
  const ctx = await startTestApp();
  try {
    const unauthenticated = await api(ctx.baseUrl, "/api/users/me", {
      method: "PATCH",
      body: { name: "Updated Employee", department: "Finance" },
    });
    assert.equal(unauthenticated.status, 401);

    const employee = await login(ctx.baseUrl, "employee@acmobility.test", "EmployeePass123!");
    const updated = await api(ctx.baseUrl, "/api/users/me", {
      method: "PATCH",
      token: employee.token,
      body: { name: "Updated Employee", department: "Finance", role: "admin" },
    });
    assert.equal(updated.status, 200);
    assert.deepEqual(updated.json.user, {
      id: employee.user.id,
      name: "Updated Employee",
      email: employee.user.email,
      role: "employee",
      department: "Finance",
      created_at: employee.user.created_at,
    });

    const invalidDepartment = await api(ctx.baseUrl, "/api/users/me", {
      method: "PATCH",
      token: employee.token,
      body: { name: "Updated Employee", department: "Engineering" },
    });
    assert.equal(invalidDepartment.status, 400);
  } finally {
    await ctx.close();
  }
});

test("ticket creation, filtering, update, assignment, and deletion", async () => {
  const ctx = await startTestApp();
  try {
    const admin = await login(ctx.baseUrl, "admin@acmobility.test", "AdminPass123!");
    const support = await login(ctx.baseUrl, "support@acmobility.test", "SupportPass123!");
    const employee = await login(ctx.baseUrl, "employee@acmobility.test", "EmployeePass123!");

    const unauthCreate = await api(ctx.baseUrl, "/api/tickets", {
      method: "POST",
      body: {
        title: "No auth",
        description: "Should fail",
        department: "IT",
        priority: "low",
      },
    });
    assert.equal(unauthCreate.status, 401);

    const invalidCreate = await api(ctx.baseUrl, "/api/tickets", {
      method: "POST",
      token: employee.token,
      body: {
        title: "Bad dept",
        description: "Desc",
        department: "InvalidDept",
        priority: "urgent",
      },
    });
    assert.equal(invalidCreate.status, 400);

    const created = await api(ctx.baseUrl, "/api/tickets", {
      method: "POST",
      token: employee.token,
      body: {
        title: "POS terminal offline",
        description: "Tap&Go validator unresponsive at Nyabugogo.",
        department: "Fleet",
        priority: "high",
      },
    });
    assert.equal(created.status, 201);
    assert.equal(created.json.ticket.status, "open");
    assert.equal(created.json.ticket.created_by, employee.user.id);
    assert.equal(created.json.ticket.assigned_to, null);

    const ticketId = created.json.ticket.id;

    await api(ctx.baseUrl, "/api/tickets", {
      method: "POST",
      token: admin.token,
      body: {
        title: "Payroll access",
        description: "Reset VPN credentials",
        department: "Finance",
        priority: "low",
      },
    });

    const filtered = await api(ctx.baseUrl, "/api/tickets?department=Fleet&priority=high", {
      token: admin.token,
    });
    assert.equal(filtered.status, 200);
    assert.equal(filtered.json.tickets.length, 1);
    assert.equal(filtered.json.tickets[0].id, ticketId);

    const assignBad = await api(ctx.baseUrl, `/api/tickets/${ticketId}/assign`, {
      method: "PATCH",
      token: admin.token,
      body: { assigned_to: 999999 },
    });
    assert.equal(assignBad.status, 400);

    const assignOk = await api(ctx.baseUrl, `/api/tickets/${ticketId}/assign`, {
      method: "PATCH",
      token: support.token,
      body: { assigned_to: support.user.id },
    });
    assert.equal(assignOk.status, 200);
    assert.equal(assignOk.json.ticket.assigned_to, support.user.id);

    const updateOk = await api(ctx.baseUrl, `/api/tickets/${ticketId}`, {
      method: "PATCH",
      token: support.token,
      body: { status: "in_progress", priority: "critical" },
    });
    assert.equal(updateOk.status, 200);
    assert.equal(updateOk.json.ticket.status, "in_progress");
    assert.equal(updateOk.json.ticket.priority, "critical");

    const delOk = await api(ctx.baseUrl, `/api/tickets/${ticketId}`, {
      method: "DELETE",
      token: admin.token,
    });
    assert.equal(delOk.status, 200);

    const afterDel = await api(ctx.baseUrl, `/api/tickets/${ticketId}`, {
      token: admin.token,
    });
    assert.equal(afterDel.status, 404);
  } finally {
    await ctx.close();
  }
});

test("RBAC enforces employee, support_staff, and admin boundaries", async () => {
  const ctx = await startTestApp();
  try {
    const admin = await login(ctx.baseUrl, "admin@acmobility.test", "AdminPass123!");
    const support = await login(ctx.baseUrl, "support@acmobility.test", "SupportPass123!");
    const emp1 = await login(ctx.baseUrl, "employee@acmobility.test", "EmployeePass123!");

    await api(ctx.baseUrl, "/api/auth/register", {
      method: "POST",
      body: {
        name: "Second Employee",
        email: "emp2@acmobility.test",
        password: "Password123!",
        department: "HR",
      },
    });
    const emp2 = await login(ctx.baseUrl, "emp2@acmobility.test", "Password123!");

    const tEmp2 = await api(ctx.baseUrl, "/api/tickets", {
      method: "POST",
      token: emp2.token,
      body: {
        title: "Emp2 ticket",
        description: "Private to emp2",
        department: "HR",
        priority: "medium",
      },
    });
    const tId = tEmp2.json.ticket.id;

    // Emp1 cannot view Emp2's ticket
    const emp1List = await api(ctx.baseUrl, "/api/tickets", { token: emp1.token });
    assert.equal(emp1List.json.tickets.some((t) => t.id === tId), false);
    assert.equal((await api(ctx.baseUrl, `/api/tickets/${tId}`, { token: emp1.token })).status, 403);

    // Employee forbidden from staff/admin endpoints
    assert.equal((await api(ctx.baseUrl, "/api/users", { token: emp1.token })).status, 403);
    assert.equal(
      (
        await api(ctx.baseUrl, `/api/tickets/${tId}`, {
          method: "PATCH",
          token: emp1.token,
          body: { status: "resolved" },
        })
      ).status,
      403
    );
    assert.equal(
      (
        await api(ctx.baseUrl, `/api/users/${emp2.user.id}/role`, {
          method: "PATCH",
          token: emp1.token,
          body: { role: "admin" },
        })
      ).status,
      403
    );

    // Support staff can list users, cannot delete tickets or change roles
    assert.equal((await api(ctx.baseUrl, "/api/users", { token: support.token })).status, 200);
    assert.equal(
      (await api(ctx.baseUrl, `/api/tickets/${tId}`, { method: "DELETE", token: support.token }))
        .status,
      403
    );
    assert.equal(
      (
        await api(ctx.baseUrl, `/api/users/${emp2.user.id}/role`, {
          method: "PATCH",
          token: support.token,
          body: { role: "support_staff" },
        })
      ).status,
      403
    );

    // Admin can promote employee to support_staff
    const promote = await api(ctx.baseUrl, `/api/users/${emp2.user.id}/role`, {
      method: "PATCH",
      token: admin.token,
      body: { role: "support_staff" },
    });
    assert.equal(promote.status, 200);
    assert.equal(promote.json.user.role, "support_staff");
  } finally {
    await ctx.close();
  }
});

test("dashboard summary enforces RBAC and computes accurate counts", async () => {
  const ctx = await startTestApp();
  try {
    const admin = await login(ctx.baseUrl, "admin@acmobility.test", "AdminPass123!");
    const support = await login(ctx.baseUrl, "support@acmobility.test", "SupportPass123!");
    const employee = await login(ctx.baseUrl, "employee@acmobility.test", "EmployeePass123!");

    assert.equal((await api(ctx.baseUrl, "/api/dashboard/summary")).status, 401);
    assert.equal(
      (await api(ctx.baseUrl, "/api/dashboard/summary", { token: employee.token })).status,
      403
    );

    const t1 = (
      await api(ctx.baseUrl, "/api/tickets", {
        method: "POST",
        token: admin.token,
        body: { title: "T1", description: "D1", department: "IT", priority: "high" },
      })
    ).json.ticket;

    const t2 = (
      await api(ctx.baseUrl, "/api/tickets", {
        method: "POST",
        token: admin.token,
        body: { title: "T2", description: "D2", department: "Fleet", priority: "low" },
      })
    ).json.ticket;

    await api(ctx.baseUrl, `/api/tickets/${t1.id}`, {
      method: "PATCH",
      token: support.token,
      body: { status: "in_progress" },
    });
    await api(ctx.baseUrl, `/api/tickets/${t2.id}`, {
      method: "PATCH",
      token: support.token,
      body: { status: "resolved" },
    });

    const summaryRes = await api(ctx.baseUrl, "/api/dashboard/summary", {
      token: support.token,
    });
    assert.equal(summaryRes.status, 200);
    assert.deepEqual(summaryRes.json, {
      total_tickets: 2,
      unresolved_tickets: 1,
      resolved_tickets: 1,
      by_status: { open: 0, in_progress: 1, resolved: 1, closed: 0 },
      by_priority: { low: 1, medium: 0, high: 1, critical: 0 },
      by_department: {
        IT: 1,
        Operations: 0,
        Fleet: 1,
        Finance: 0,
        HR: 0,
        "Customer Support": 0,
      },
    });
  } finally {
    await ctx.close();
  }
});

test("seedDatabase creates no demo tickets and remains idempotent", async () => {
  const ctx = await startTestApp();
  try {
    await seedDatabase(ctx.store);
    assert.equal((await ctx.store.listTickets()).length, 0);

    await seedDatabase(ctx.store);
    assert.equal((await ctx.store.listTickets()).length, 0);
  } finally {
    await ctx.close();
  }
});

test("activity feed records ticket events and enforces RBAC", async () => {
  const ctx = await startTestApp();
  try {
    const admin = await login(ctx.baseUrl, "admin@acmobility.test", "AdminPass123!");
    const support = await login(ctx.baseUrl, "support@acmobility.test", "SupportPass123!");
    const employee = await login(ctx.baseUrl, "employee@acmobility.test", "EmployeePass123!");

    assert.equal((await api(ctx.baseUrl, "/api/activity")).status, 401);

    const mine = (
      await api(ctx.baseUrl, "/api/tickets", {
        method: "POST",
        token: employee.token,
        body: { title: "Mine", description: "D", department: "IT", priority: "low" },
      })
    ).json.ticket;
    const other = (
      await api(ctx.baseUrl, "/api/tickets", {
        method: "POST",
        token: admin.token,
        body: { title: "Other", description: "D", department: "HR", priority: "low" },
      })
    ).json.ticket;

    await api(ctx.baseUrl, `/api/tickets/${mine.id}`, {
      method: "PATCH",
      token: support.token,
      body: { status: "in_progress", priority: "high" },
    });
    await api(ctx.baseUrl, `/api/tickets/${mine.id}`, {
      method: "PATCH",
      token: support.token,
      body: { priority: "high" }, // no-op, must not log
    });
    await api(ctx.baseUrl, `/api/tickets/${mine.id}/assign`, {
      method: "PATCH",
      token: support.token,
      body: { assigned_to: support.user.id },
    });

    const perTicket = await api(ctx.baseUrl, `/api/tickets/${mine.id}/activity`, {
      token: employee.token,
    });
    assert.equal(perTicket.status, 200);
    assert.deepEqual(
      perTicket.json.activity.map((a) => a.type),
      ["ticket_assigned", "status_changed", "ticket_created"]
    );
    const statusEvent = perTicket.json.activity[1];
    assert.equal(statusEvent.actor_id, support.user.id);
    assert.deepEqual(statusEvent.details.changes.status, { from: "open", to: "in_progress" });
    assert.equal(statusEvent.ticket_title, "Mine");

    // Employee sees only own-ticket activity; staff see all.
    const empFeed = await api(ctx.baseUrl, "/api/activity", { token: employee.token });
    assert.equal(empFeed.json.activity.every((a) => a.ticket_id === mine.id), true);
    const staffFeed = await api(ctx.baseUrl, "/api/activity", { token: support.token });
    assert.equal(staffFeed.json.activity.some((a) => a.ticket_id === other.id), true);
    assert.equal(staffFeed.json.activity.length, 4);

    // Filters and validation
    const byType = await api(ctx.baseUrl, "/api/activity?type=ticket_created&limit=1", {
      token: support.token,
    });
    assert.equal(byType.json.activity.length, 1);
    assert.equal(byType.json.activity[0].type, "ticket_created");
    assert.equal((await api(ctx.baseUrl, "/api/activity?type=bogus", { token: support.token })).status, 400);
    assert.equal((await api(ctx.baseUrl, "/api/activity?limit=0", { token: support.token })).status, 400);
    assert.equal((await api(ctx.baseUrl, "/api/activity?ticket_id=abc", { token: support.token })).status, 400);

    // Per-ticket RBAC / 404
    assert.equal(
      (await api(ctx.baseUrl, `/api/tickets/${other.id}/activity`, { token: employee.token })).status,
      403
    );
    assert.equal((await api(ctx.baseUrl, "/api/tickets/9999/activity", { token: admin.token })).status, 404);

    // Deleting a ticket removes its activity
    await api(ctx.baseUrl, `/api/tickets/${other.id}`, { method: "DELETE", token: admin.token });
    const afterDel = await api(ctx.baseUrl, "/api/activity", { token: admin.token });
    assert.equal(afterDel.json.activity.some((a) => a.ticket_id === other.id), false);
  } finally {
    await ctx.close();
  }
});

test("health reports database problems with 503 and a diagnosis", async () => {
  const brokenStore = {
    type: "postgres",
    async checkHealth() {
      return {
        type: "postgres",
        connected: false,
        latency_ms: 12,
        error: { code: "ECONNREFUSED", message: "connect ECONNREFUSED 127.0.0.1:5432" },
      };
    },
  };
  const app = createApp({ store: brokenStore, config: TEST_CONFIG });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  try {
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const res = await api(baseUrl, "/health");
    assert.equal(res.status, 503);
    assert.equal(res.json.status, "error");
    assert.equal(res.json.database.status, "error");
    // No driver errors, hosts, versions or hints leak to anonymous callers.
    assert.deepEqual(Object.keys(res.json).sort(), ["database", "status"]);
    assert.doesNotMatch(res.text, /ECONNREFUSED|127\.0\.0\.1|5432/);

    // Liveness stays up even when the database is down.
    assert.equal((await api(baseUrl, "/health/live")).status, 200);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("health reports missing tables as degraded", async () => {
  const store = {
    type: "postgres",
    async checkHealth() {
      return {
        type: "postgres",
        connected: true,
        latency_ms: 3,
        tables: { users: true, tickets: true, ticket_activity: false, departments: true },
      };
    },
  };
  const app = createApp({ store, config: TEST_CONFIG });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  try {
    const res = await api(`http://127.0.0.1:${server.address().port}`, "/health");
    assert.equal(res.status, 503);
    assert.equal(res.json.status, "degraded");
    assert.deepEqual(Object.keys(res.json).sort(), ["database", "status"]);
    assert.doesNotMatch(res.text, /ticket_activity/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("department CRUD enforces RBAC, uniqueness, rename cascade and in-use protection", async () => {
  const ctx = await startTestApp();
  try {
    const admin = await login(ctx.baseUrl, "admin@acmobility.test", "AdminPass123!");
    const support = await login(ctx.baseUrl, "support@acmobility.test", "SupportPass123!");
    const employee = await login(ctx.baseUrl, "employee@acmobility.test", "EmployeePass123!");

    assert.equal((await api(ctx.baseUrl, "/api/departments")).status, 200); // public for sign-up

    // Read: any authenticated role; defaults are seeded.
    const list = await api(ctx.baseUrl, "/api/departments", { token: employee.token });
    assert.equal(list.status, 200);
    assert.deepEqual(
      list.json.departments.map((d) => d.name),
      ["Customer Support", "Finance", "Fleet", "HR", "IT", "Operations"]
    );

    // Create: admin only.
    const body = { name: "  Legal  ", description: "Contracts and compliance" };
    for (const who of [employee, support]) {
      assert.equal(
        (await api(ctx.baseUrl, "/api/departments", { method: "POST", token: who.token, body })).status,
        403
      );
    }
    assert.equal(
      (await api(ctx.baseUrl, "/api/departments", { method: "POST", token: admin.token, body: { name: " " } })).status,
      400
    );
    const created = await api(ctx.baseUrl, "/api/departments", {
      method: "POST",
      token: admin.token,
      body,
    });
    assert.equal(created.status, 201);
    assert.equal(created.json.department.name, "Legal");
    assert.equal(created.json.department.ticket_count, 0);
    const id = created.json.department.id;

    const dup = await api(ctx.baseUrl, "/api/departments", {
      method: "POST",
      token: admin.token,
      body: { name: "LEGAL" },
    });
    assert.equal(dup.status, 409);

    // Read one.
    const one = await api(ctx.baseUrl, `/api/departments/${id}`, { token: employee.token });
    assert.equal(one.status, 200);
    assert.equal(one.json.department.description, "Contracts and compliance");
    assert.equal((await api(ctx.baseUrl, "/api/departments/9999", { token: admin.token })).status, 404);
    assert.equal((await api(ctx.baseUrl, "/api/departments/abc", { token: admin.token })).status, 404);

    // New departments are usable on tickets (case-insensitive, stored canonically).
    const ticket = await api(ctx.baseUrl, "/api/tickets", {
      method: "POST",
      token: employee.token,
      body: { title: "NDA review", description: "Need sign-off", department: "legal", priority: "low" },
    });
    assert.equal(ticket.status, 201);
    assert.equal(ticket.json.ticket.department, "Legal");

    // Update: admin only, validation, conflicts, rename cascades to tickets.
    assert.equal(
      (await api(ctx.baseUrl, `/api/departments/${id}`, { method: "PATCH", token: support.token, body: { name: "X" } })).status,
      403
    );
    assert.equal(
      (await api(ctx.baseUrl, `/api/departments/${id}`, { method: "PATCH", token: admin.token, body: {} })).status,
      400
    );
    assert.equal(
      (await api(ctx.baseUrl, `/api/departments/${id}`, { method: "PATCH", token: admin.token, body: { name: "it" } })).status,
      409
    );
    const renamed = await api(ctx.baseUrl, `/api/departments/${id}`, {
      method: "PATCH",
      token: admin.token,
      body: { name: "Legal Affairs", description: null },
    });
    assert.equal(renamed.status, 200);
    assert.equal(renamed.json.department.name, "Legal Affairs");
    assert.equal(renamed.json.department.description, null);
    assert.equal(renamed.json.department.ticket_count, 1);
    const afterRename = await api(ctx.baseUrl, `/api/tickets/${ticket.json.ticket.id}`, {
      token: admin.token,
    });
    assert.equal(afterRename.json.ticket.department, "Legal Affairs");

    // Old name no longer valid for tickets; dashboard follows the departments table.
    const stale = await api(ctx.baseUrl, "/api/tickets", {
      method: "POST",
      token: employee.token,
      body: { title: "t", description: "d", department: "Legal", priority: "low" },
    });
    assert.equal(stale.status, 400);
    const summary = await api(ctx.baseUrl, "/api/dashboard/summary", { token: admin.token });
    assert.equal(summary.json.by_department["Legal Affairs"], 1);
    assert.equal("Legal" in summary.json.by_department, false);

    // Delete: admin only, blocked while in use, then succeeds.
    assert.equal(
      (await api(ctx.baseUrl, `/api/departments/${id}`, { method: "DELETE", token: support.token })).status,
      403
    );
    assert.equal(
      (await api(ctx.baseUrl, `/api/departments/${id}`, { method: "DELETE", token: admin.token })).status,
      409
    );
    await api(ctx.baseUrl, `/api/tickets/${ticket.json.ticket.id}`, { method: "DELETE", token: admin.token });
    assert.equal(
      (await api(ctx.baseUrl, `/api/departments/${id}`, { method: "DELETE", token: admin.token })).status,
      200
    );
    assert.equal((await api(ctx.baseUrl, `/api/departments/${id}`, { token: admin.token })).status, 404);
  } finally {
    await ctx.close();
  }
});
