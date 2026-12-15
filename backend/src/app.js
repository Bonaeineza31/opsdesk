const express = require("express");
const cors = require("cors");
const { createAuthMiddleware } = require("./middleware/auth");
const { notFoundHandler, errorHandler } = require("./middleware/errorHandler");
const { createAuthRouter } = require("./routes/auth");
const { createTicketsRouter } = require("./routes/tickets");
const { createUsersRouter } = require("./routes/users");
const { createDashboardRouter } = require("./routes/dashboard");
const { createDepartmentsRouter } = require("./routes/departments");
const { createHealthRouter } = require("./routes/health");
const { createActivityRouter } = require("./routes/activity");

function buildCorsOptions(corsOrigin) {
  if (!corsOrigin || corsOrigin === "*") {
    return { origin: "*" };
  }
  const allowed = corsOrigin
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  return { origin: allowed.length === 1 ? allowed[0] : allowed };
}

function createApp({ store, config }) {
  const app = express();
  const { authenticate, requireRole } = createAuthMiddleware(store, config.jwtSecret);

  if (config.trustProxy) {
    const hops = Number(config.trustProxy);
    app.set("trust proxy", Number.isNaN(hops) ? config.trustProxy : hops);
  }

  app.use(cors(buildCorsOptions(config.corsOrigin)));
  app.use(express.json());

  app.get("/", (_req, res) => {
    res.status(200).json({
      name: "OpsDesk API",
      status: "ok",
      version: "1.0.0",
    });
  });

  app.use("/health", createHealthRouter({ store, config }));

  app.use("/api/auth", createAuthRouter({ store, config, authenticate }));
  app.use("/api/tickets", createTicketsRouter({ store, authenticate, requireRole }));
  app.use("/api/users", createUsersRouter({ store, authenticate, requireRole }));
  app.use("/api/departments", createDepartmentsRouter({ store, authenticate, requireRole }));
  app.use("/api/dashboard",createDashboardRouter({ store, authenticate, requireRole }));

  app.use("/api/activity", createActivityRouter({ store, authenticate, requireRole }));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
