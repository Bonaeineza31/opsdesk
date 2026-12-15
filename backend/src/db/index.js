const { Pool } = require("pg");
const { createPostgresStore } = require("./postgresStore");
const { createMemoryStore } = require("./memoryStore");

function hasPostgresConfig(config) {
  return Boolean(config.databaseUrl || config.pgDatabase || config.pgHost);
}

async function createStore(config) {
  if (!hasPostgresConfig(config)) {
    if (config.nodeEnv === "production") {
      throw new Error(
        "PostgreSQL is required in production. Set DATABASE_URL or configure PGHOST and PGDATABASE."
      );
    }
    console.warn(
      "[db] No DATABASE_URL or PGHOST/PGDATABASE configured; using in-memory store (intended for CI/testing)."
    );
    const memoryStore = createMemoryStore();
    await memoryStore.init();
    return memoryStore;
  }

  const poolConfig = config.databaseUrl
    ? {
        connectionString: config.databaseUrl,
        ssl: config.pgSsl ? { rejectUnauthorized: false } : false,
      }
    : {
        host: config.pgHost || "localhost",
        port: config.pgPort || 5432,
        database: config.pgDatabase || "opsdesk",
        user: config.pgUser || "postgres",
        password: config.pgPassword,
        ssl: config.pgSsl ? { rejectUnauthorized: false } : false,
      };

  const pool = new Pool(poolConfig);
  await pool.query("SELECT 1");

  const pgStore = createPostgresStore(pool);
  await pgStore.init();
  console.log("[db] Connected to PostgreSQL.");
  return pgStore;
}

module.exports = { createStore, hasPostgresConfig };
