const test = require("node:test");
const assert = require("node:assert/strict");
const { startTestApp, api, loginAs } = require("./helpers");

async function makeTicket(ctx, token) {
  const res = await api(ctx.baseUrl, "/api/tickets", {
    method: "POST",
    token,
    body: { title: "VPN down", description: "Cannot connect", department: "IT", priority: "high" },
  });
  assert.equal(res.status, 201);
  return res.json.ticket;
}

test("comments are stored with author and time, and recorded in the activity log", async () => {
  const ctx = await startTestApp();
  try {
    const employee = await loginAs(ctx.baseUrl, "employee");
    const support = await loginAs(ctx.baseUrl, "support");
    const ticket = await makeTicket(ctx, employee.token);
    const path = `/api/tickets/${ticket.id}/comments`;

    assert.deepEqual((await api(ctx.baseUrl, path, { token: employee.token })).json.comments, []);

    const first = await api(ctx.baseUrl, path, {
      method: "POST",
      token: employee.token,
      body: { body: "  Any update?  " },
    });
    assert.equal(first.status, 201);
    assert.equal(first.json.comment.body, "Any update?");
    assert.equal(first.json.comment.author_name, "OpsDesk Employee");
    assert.equal(first.json.comment.author_role, "employee");
    assert.ok(!Number.isNaN(Date.parse(first.json.comment.created_at)));

    const reply = await api(ctx.baseUrl, path, {
      method: "POST",
      token: support.token,
      body: { body: "Looking into it now." },
    });
    assert.equal(reply.status, 201);

    // Both sides read the same conversation, oldest first.
    for (const token of [employee.token, support.token]) {
      const list = await api(ctx.baseUrl, path, { token });
      assert.deepEqual(
        list.json.comments.map((c) => [c.author_name, c.body]),
        [
          ["OpsDesk Employee", "Any update?"],
          ["OpsDesk Support", "Looking into it now."],
        ]
      );
    }

    const log = await api(ctx.baseUrl, `/api/tickets/${ticket.id}/activity`, { token: employee.token });
    const entries = log.json.activity.filter((a) => a.type === "comment_added");
    assert.equal(entries.length, 2);
    assert.equal(entries[0].actor_name, "OpsDesk Support");
    assert.equal(entries[0].details.excerpt, "Looking into it now.");
  } finally {
    await ctx.close();
  }
});

test("employees can only read and write comments on their own tickets", async () => {
  const ctx = await startTestApp();
  try {
    const employee = await loginAs(ctx.baseUrl, "employee");
    const admin = await loginAs(ctx.baseUrl, "admin");
    const adminsTicket = await makeTicket(ctx, admin.token);
    const path = `/api/tickets/${adminsTicket.id}/comments`;

    assert.equal((await api(ctx.baseUrl, path, { token: employee.token })).status, 403);
    const blocked = await api(ctx.baseUrl, path, {
      method: "POST",
      token: employee.token,
      body: { body: "Sneaky" },
    });
    assert.equal(blocked.status, 403);
    assert.deepEqual(await ctx.store.listComments(adminsTicket.id), []);

    assert.equal((await api(ctx.baseUrl, path)).status, 401);
    assert.equal((await api(ctx.baseUrl, "/api/tickets/9999/comments", { token: employee.token })).status, 404);
    // Staff may comment on any ticket.
    const ok = await api(ctx.baseUrl, path, { method: "POST", token: admin.token, body: { body: "Note" } });
    assert.equal(ok.status, 201);
  } finally {
    await ctx.close();
  }
});

test("comments are validated and fail together with their activity entry", async () => {
  const ctx = await startTestApp();
  try {
    const employee = await loginAs(ctx.baseUrl, "employee");
    const ticket = await makeTicket(ctx, employee.token);
    const path = `/api/tickets/${ticket.id}/comments`;
    const post = (body) => api(ctx.baseUrl, path, { method: "POST", token: employee.token, body });

    assert.equal((await post({})).status, 400);
    assert.equal((await post({ body: "   " })).status, 400);
    assert.equal((await post({ body: 42 })).status, 400);
    assert.equal((await post({ body: "x".repeat(2001) })).status, 400);

    ctx.store.createActivity = async () => {
      throw new Error("activity log unavailable");
    };
    assert.equal((await post({ body: "hello" })).status, 500);
    assert.deepEqual(await ctx.store.listComments(ticket.id), []);
  } finally {
    await ctx.close();
  }
});

test("all signed-in users can assign a ticket to another user when creating it", async () => {
  const ctx = await startTestApp();
  try {
    const employee = await loginAs(ctx.baseUrl, "employee");
    const support = await loginAs(ctx.baseUrl, "support");
    const admin = await loginAs(ctx.baseUrl, "admin");
    const body = { title: "Rack fan", description: "Loud", department: "IT", priority: "low" };
    const create = (token, extra) => api(ctx.baseUrl, "/api/tickets", { method: "POST", token, body: { ...body, ...extra } });

    const ok = await create(support.token, { assigned_to: admin.user.id });
    assert.equal(ok.status, 201);
    assert.equal(ok.json.ticket.assigned_to, admin.user.id);
    const log = await ctx.store.listActivity({ ticketId: ok.json.ticket.id });
    assert.equal(log[0].details.assignee_name, "OpsDesk Admin");

    assert.equal((await create(support.token, {})).json.ticket.assigned_to, null);
    // Employees can assign requests too; the assignee must be an existing user.
    const employeeAssigned = await create(employee.token, { assigned_to: admin.user.id });
    assert.equal(employeeAssigned.status, 201);
    assert.equal(employeeAssigned.json.ticket.assigned_to, admin.user.id);
    const supportAssigned = await create(support.token, { assigned_to: employee.user.id });
    assert.equal(supportAssigned.status, 201);
    assert.equal(supportAssigned.json.ticket.assigned_to, employee.user.id);
    assert.equal((await create(support.token, { assigned_to: 9999 })).status, 400);
  } finally {
    await ctx.close();
  }
});
