const express = require("express");
const { version } = require("../../package.json");

const REQUIRED_TABLES = ["users", "tickets", "ticket_activity", "departments"];
const DEFAULT_JWT_SECRET = "opsdesk-local-dev-secret-key";

function toMb(bytes) {
  return Math.round((bytes / 1024 / 1024) * 10) / 10;
}

function describeDatabaseProblem(db) {
  if (!db.connected) {
    const code = db.error && db.error.code;
    if (code === "HEALTHCHECK_TIMEOUT") {
      return "Database is not responding (timeout). Check the database instance and network/region.";
    }
    if (code === "ECONNREFUSED" || code === "ENOTFOUND" || code === "ETIMEDOUT") {
      return "Cannot reach the database host. Check DATABASE_URL/DB_HOST/DB_PORT and that the database is running.";
    }
    if (code === "28P01" || code === "28000") {
      return "Database rejected the credentials. Check DB_USER/DB_PASSWORD or DATABASE_URL.";
    }
    if (code === "3D000") {
      return "Database name does not exist. Check DB_NAME or DATABASE_URL.";
    }
    return "Database connection failed. See database.error for details.";
  }
  const missing = REQUIRED_TABLES.filter((t) => db.tables && !db.tables[t]);
  if (missing.length > 0) {
    return `Missing table(s): ${missing.join(", ")}. Run \`npm run db:setup\` or restart the API to create them.`;
  }
  if (db.error) {
    return "Database is reachable but the table check failed. See database.error for details.";
  }
  return null;
}

function collectWarnings(config, db) {
  const warnings = [];
  const isProd = config.nodeEnv === "production";
  if (isProd && config.jwtSecret === DEFAULT_JWT_SECRET) {
    warnings.push("JWT_SECRET is not set; using the insecure default dev secret.");
  }
  if (isProd && (!config.corsOrigin || config.corsOrigin === "*")) {
    warnings.push("CORS_ORIGIN is '*'; restrict it to the frontend origin.");
  }
  if (isProd && db.type === "memory") {
    warnings.push("Using the in-memory store; data is lost on restart. Configure PostgreSQL.");
  }
  if (db.pool && db.pool.waiting > 0) {
    warnings.push(`${db.pool.waiting} request(s) waiting for a database connection.`);
  }
  return warnings;
}

function createHealthRouter({ store, config }) {
  const router = express.Router();

  // Lightweight liveness probe (no database access).
  router.get("/live", (_req, res) => {
    res.status(200).json({ status: "ok" });
  });

  // Full health report. 200 when healthy, 503 when the app cannot serve requests properly.
  router.get("/", async (_req, res) => {
    let db;
    try {
      db = await store.checkHealth();
    } catch (err) {
      db = {
        type: store.type,
        connected: false,
        error: { code: err.code || "UNKNOWN", message: err.message },
      };
    }

    const missingTables = db.tables
      ? REQUIRED_TABLES.filter((t) => !db.tables[t])
      : [];
    let status = "ok";
    if (!db.connected) status = "error";
    else if (missingTables.length > 0 || db.error) status = "degraded";

    const database = { status: status === "ok" ? "ok" : status, ...db };
    // Do not leak driver messages in production; the code and hint are enough to diagnose.
    if (database.error && config.nodeEnv === "production") {
      database.error = { code: database.error.code };
    }
    const problem = describeDatabaseProblem(db);
    if (problem) database.problem = problem;

    const mem = process.memoryUsage();
    const body = {
      status,
      timestamp: new Date().toISOString(),
      uptime_seconds: Math.round(process.uptime()),
      version,
      environment: config.nodeEnv,
      node_version: process.version,
      checks: {
        api: { status: "ok" },
        database,
      },
      memory: { rss_mb: toMb(mem.rss), heap_used_mb: toMb(mem.heapUsed) },
    };

    const warnings = collectWarnings(config, db);
    if (warnings.length > 0) body.warnings = warnings;

    res.status(status === "ok" ? 200 : 503).json(body);
  });

  return router;
}

module.exports = { createHealthRouter };
