const express = require("express");

const REQUIRED_TABLES = ["users", "tickets", "ticket_activity", "departments"];

function createHealthRouter({ store }) {
  const router = express.Router();

  // Lightweight liveness probe (no database access).
  router.get("/live", (_req, res) => {
    res.status(200).json({ status: "ok" });
  });

  // Public health check. It is reachable without logging in, so it only reports whether the
  // application and database are up. Diagnostics (errors, versions, memory, pool state,
  // configuration warnings) are logged on the server and never returned to callers.
  router.get("/", async (_req, res) => {
    let db;
    try {
      db = await store.checkHealth();
    } catch (err) {
      db = { connected: false, error: { code: err.code || "UNKNOWN", message: err.message } };
    }

    const missingTables = db.tables ? REQUIRED_TABLES.filter((t) => !db.tables[t]) : [];
    let status = "ok";
    if (!db.connected) status = "error";
    else if (missingTables.length > 0 || db.error) status = "degraded";

    if (status !== "ok") {
      console.error(
        `[health] ${status}: ${db.error ? `${db.error.code} ${db.error.message}` : ""}` +
          `${missingTables.length ? ` missing tables: ${missingTables.join(", ")}` : ""}`
      );
    }

    res.status(status === "ok" ? 200 : 503).json({
      status,
      database: { status: status === "ok" ? "ok" : "error" },
    });
  });

  return router;
}

module.exports = { createHealthRouter };
