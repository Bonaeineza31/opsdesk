const test = require("node:test");
const assert = require("node:assert/strict");
const { startTestApp, api, loginAs } = require("./helpers");

function breakActivityLog(store) {
  store.createActivity = async () => {
    throw new Error("activity log unavailable");
  };
}

const NEW_TICKET = {
  title: "Broken laptop",
  description: "Screen flickers",
  department: "IT",
  priority: "high",
};

test("ticket creation fails together with its activity log", async () => {
  const ctx = await startTestApp();
  try {
    const employee = await loginAs(ctx.baseUrl, "employee");
    breakActivityLog(ctx.store);
    const res = await api(ctx.baseUrl, "/api/tickets", {
      method: "POST",
      token: employee.token,
      body: NEW_TICKET,
    });
    assert.equal(res.status, 500);
    assert.deepEqual(await ctx.store.listTickets(), []);
  } finally {
    await ctx.close();
  }
});

test("ticket update is rolled back when its activity log fails", async () => {
  const ctx = await startTestApp();
  try {
    const employee = await loginAs(ctx.baseUrl, "employee");
    const support = await loginAs(ctx.baseUrl, "support");
    const created = await api(ctx.baseUrl, "/api/tickets", {
      method: "POST",
      token: employee.token,
      body: NEW_TICKET,
    });
    const id = created.json.ticket.id;

    breakActivityLog(ctx.store);
    const res = await api(ctx.baseUrl, `/api/tickets/${id}`, {
      method: "PATCH",
      token: support.token,
      body: { status: "resolved", title: "Changed" },
    });
    assert.equal(res.status, 500);

    const after = await ctx.store.findTicketById(id);
    assert.equal(after.status, "open");
    assert.equal(after.title, "Broken laptop");
    assert.equal(after.updated_at, created.json.ticket.updated_at);
  } finally {
    await ctx.close();
  }
});

test("ticket assignment is rolled back when its activity log fails", async () => {
  const ctx = await startTestApp();
  try {
    const employee = await loginAs(ctx.baseUrl, "employee");
    const support = await loginAs(ctx.baseUrl, "support");
    const created = await api(ctx.baseUrl, "/api/tickets", {
      method: "POST",
      token: employee.token,
      body: NEW_TICKET,
    });
    const id = created.json.ticket.id;

    breakActivityLog(ctx.store);
    const res = await api(ctx.baseUrl, `/api/tickets/${id}/assign`, {
      method: "PATCH",
      token: support.token,
      body: { assigned_to: support.user.id },
    });
    assert.equal(res.status, 500);
    assert.equal((await ctx.store.findTicketById(id)).assigned_to, null);
  } finally {
    await ctx.close();
  }
});

test("successful create, update and assign each record exactly one activity entry", async () => {
  const ctx = await startTestApp();
  try {
    const employee = await loginAs(ctx.baseUrl, "employee");
    const support = await loginAs(ctx.baseUrl, "support");
    const created = await api(ctx.baseUrl, "/api/tickets", {
      method: "POST",
      token: employee.token,
      body: NEW_TICKET,
    });
    const id = created.json.ticket.id;
    await api(ctx.baseUrl, `/api/tickets/${id}`, {
      method: "PATCH",
      token: support.token,
      body: { status: "in_progress" },
    });
    await api(ctx.baseUrl, `/api/tickets/${id}/assign`, {
      method: "PATCH",
      token: support.token,
      body: { assigned_to: support.user.id },
    });
    const types = (await ctx.store.listActivity({ ticketId: id })).map((a) => a.type).sort();
    assert.deepEqual(types, ["status_changed", "ticket_assigned", "ticket_created"]);
  } finally {
    await ctx.close();
  }
});
