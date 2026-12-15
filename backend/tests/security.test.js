const test = require("node:test");
const assert = require("node:assert/strict");
const { createMemoryStore } = require("../src/db/memoryStore");
const { seedDatabase } = require("../src/db/seed");
const { createLoginLimiter } = require("../src/middleware/loginRateLimit");
const { getConfig } = require("../src/config/env");
const { hashPassword, verifyPassword } = require("../src/utils/password");
const { startTestApp, api, login } = require("./helpers");

const wrongLogin = (ctx, email = "employee@acmobility.test") =>
  api(ctx.baseUrl, "/api/auth/login", { method: "POST", body: { email, password: "nope-nope" } });

test("five failed logins block further attempts, even with the right password", async () => {
  const ctx = await startTestApp();
  try {
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      assert.equal((await wrongLogin(ctx)).status, 401, `attempt ${attempt}`);
    }
    const blocked = await wrongLogin(ctx);
    assert.equal(blocked.status, 429);
    assert.match(blocked.json.error, /Too many failed login attempts/);
    assert.ok(Number(blocked.headers.get("retry-after")) > 0);

    const correct = await api(ctx.baseUrl, "/api/auth/login", {
      method: "POST",
      body: { email: "employee@acmobility.test", password: "EmployeePass123!" },
    });
    assert.equal(correct.status, 429);

    // Other accounts are not affected by one account's lockout.
    await login(ctx.baseUrl, "admin@acmobility.test", "AdminPass123!");
  } finally {
    await ctx.close();
  }
});

test("a successful login resets the failure count", async () => {
  const ctx = await startTestApp();
  try {
    for (let round = 0; round < 3; round += 1) {
      for (let i = 0; i < 4; i += 1) assert.equal((await wrongLogin(ctx)).status, 401);
      await login(ctx.baseUrl, "employee@acmobility.test", "EmployeePass123!");
    }
  } finally {
    await ctx.close();
  }
});

test("unknown emails are throttled the same way, so accounts cannot be probed", async () => {
  const ctx = await startTestApp();
  try {
    const email = "ghost@acmobility.test";
    for (let i = 0; i < 5; i += 1) assert.equal((await wrongLogin(ctx, email)).status, 401);
    assert.equal((await wrongLogin(ctx, email)).status, 429);
    // The email is matched case-insensitively.
    assert.equal((await wrongLogin(ctx, "GHOST@acmobility.test")).status, 429);
  } finally {
    await ctx.close();
  }
});

test("the block is temporary and one address cannot spray many accounts", () => {
  let clock = 1_000_000;
  const limiter = createLoginLimiter({ maxAttempts: 5, ipMaxAttempts: 8, blockMs: 60_000, windowMs: 60_000, now: () => clock });
  for (let i = 0; i < 5; i += 1) limiter.recordFailure("1.1.1.1", "a@x.test");
  assert.ok(limiter.retryAfterSeconds("1.1.1.1", "a@x.test") > 0);
  assert.equal(limiter.retryAfterSeconds("2.2.2.2", "b@x.test"), 0);

  clock += 61_000;
  assert.equal(limiter.retryAfterSeconds("1.1.1.1", "a@x.test"), 0);

  // Failures on different accounts from one IP add up to the IP limit.
  for (let i = 0; i < 8; i += 1) limiter.recordFailure("3.3.3.3", `user${i}@x.test`);
  assert.ok(limiter.retryAfterSeconds("3.3.3.3", "fresh@x.test") > 0);
});

test("test accounts are not created in production", async () => {
  const store = createMemoryStore();
  await seedDatabase(store, { seedTestUsers: false });
  assert.deepEqual(await store.listUsers(), []);
  assert.equal(getConfig().seedTestUsers, process.env.NODE_ENV !== "production");

  const previous = { env: process.env.NODE_ENV, seed: process.env.SEED_TEST_USERS };
  try {
    process.env.NODE_ENV = "production";
    delete process.env.SEED_TEST_USERS;
    assert.equal(getConfig().seedTestUsers, false);
    process.env.SEED_TEST_USERS = "true";
    assert.equal(getConfig().seedTestUsers, true);
  } finally {
    process.env.NODE_ENV = previous.env;
    if (previous.seed === undefined) delete process.env.SEED_TEST_USERS;
    else process.env.SEED_TEST_USERS = previous.seed;
  }
});

test("production creates the first admin from ADMIN_EMAIL and ADMIN_PASSWORD", async () => {
  const store = createMemoryStore();
  await seedDatabase(store, { seedTestUsers: false, adminEmail: "Boss@Example.com", adminPassword: "a-long-secret-1" });
  const admin = await store.findUserByEmail("boss@example.com");
  assert.equal(admin.role, "admin");
  assert.ok(await verifyPassword("a-long-secret-1", admin.password_hash));

  const weak = createMemoryStore();
  await seedDatabase(weak, { seedTestUsers: false, adminEmail: "boss@example.com", adminPassword: "short" });
  assert.deepEqual(await weak.listUsers(), []);
});

test("production disables existing test accounts that still use their public password", async () => {
  const store = createMemoryStore();
  await seedDatabase(store); // an older deployment that seeded them
  const changed = await store.findUserByEmail("employee@acmobility.test");
  await store.updateUser(changed.id, { passwordHash: await hashPassword("my-own-new-password") });

  // No other admin and no ADMIN_* settings: the only admin is kept so nobody is locked out.
  await seedDatabase(store, { seedTestUsers: false });
  let admin = await store.findUserByEmail("admin@acmobility.test");
  assert.ok(await verifyPassword("AdminPass123!", admin.password_hash));
  const support = await store.findUserByEmail("support@acmobility.test");
  assert.equal(await verifyPassword("SupportPass123!", support.password_hash), false);
  // A password the owner already changed is left alone.
  const employee = await store.findUserByEmail("employee@acmobility.test");
  assert.ok(await verifyPassword("my-own-new-password", employee.password_hash));

  // Once a real admin exists the default admin is disabled too.
  await seedDatabase(store, { seedTestUsers: false, adminEmail: "boss@example.com", adminPassword: "a-long-secret-1" });
  admin = await store.findUserByEmail("admin@acmobility.test");
  assert.equal(await verifyPassword("AdminPass123!", admin.password_hash), false);
  assert.ok(await verifyPassword("a-long-secret-1", (await store.findUserByEmail("boss@example.com")).password_hash));
});
