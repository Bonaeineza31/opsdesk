const test = require("node:test");
const assert = require("node:assert/strict");
const { createStore } = require("../src/db");

test("production refuses to start without PostgreSQL configuration", async () => {
  await assert.rejects(
    createStore({ nodeEnv: "production" }),
    /PostgreSQL is required in production/
  );
});

test("non-production can use the in-memory store without PostgreSQL configuration", async () => {
  const store = await createStore({ nodeEnv: "test" });

  try {
    assert.equal(store.type, "memory");
    assert.equal((await store.checkHealth()).type, "memory");
  } finally {
    await store.close();
  }
});
