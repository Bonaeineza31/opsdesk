const test = require("node:test");
const assert = require("node:assert/strict");
const { getConfig } = require("../src/config/env");

test("reads DB_* aliases for PostgreSQL connection settings", () => {
  const keys = ["DB_HOST", "DB_PORT", "DB_NAME", "DB_USER", "DB_PASSWORD", "PGHOST", "PGPORT", "PGDATABASE", "PGUSER", "PGPASSWORD"];
  const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]));

  try {
    process.env.DB_HOST = "db.example.test";
    process.env.DB_PORT = "5544";
    process.env.DB_NAME = "opsdesk_test";
    process.env.DB_USER = "opsdesk_user";
    process.env.DB_PASSWORD = "not-a-real-password";
    for (const key of ["PGHOST", "PGPORT", "PGDATABASE", "PGUSER", "PGPASSWORD"]) {
      delete process.env[key];
    }

    const config = getConfig();
    assert.equal(config.pgHost, "db.example.test");
    assert.equal(config.pgPort, 5544);
    assert.equal(config.pgDatabase, "opsdesk_test");
    assert.equal(config.pgUser, "opsdesk_user");
    assert.equal(config.pgPassword, "not-a-real-password");
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
