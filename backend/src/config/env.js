const path = require("path");
const dotenv = require("dotenv");

// Load backend/.env first, then fallback to repo root .env without overriding existing process.env
dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

function parseBoolean(value) {
  return typeof value === "string" && ["1", "true", "yes"].includes(value.trim().toLowerCase());
}

function getConfig() {
  const nodeEnv = process.env.NODE_ENV || "development";
  return {
    port: Number(process.env.PORT) || 8080,
    nodeEnv,
    // The built-in test accounts have public passwords, so they are never created in production
    // unless explicitly requested (SEED_TEST_USERS=true).
    seedTestUsers: nodeEnv !== "production" || parseBoolean(process.env.SEED_TEST_USERS),
    // First administrator for production, created at startup when it does not exist yet.
    adminEmail: (process.env.ADMIN_EMAIL || "").trim(),
    adminPassword: process.env.ADMIN_PASSWORD || "",
    // Behind a proxy (Render, Vercel) the client IP comes from X-Forwarded-For.
    trustProxy: process.env.TRUST_PROXY !== undefined
      ? process.env.TRUST_PROXY
      : nodeEnv === "production" ? "1" : "",
    loginMaxAttempts: Number(process.env.LOGIN_MAX_ATTEMPTS) || 5,
    loginBlockMinutes: Number(process.env.LOGIN_BLOCK_MINUTES) || 15,
    jwtSecret: process.env.JWT_SECRET || "opsdesk-local-dev-secret-key",
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
    corsOrigin: process.env.CORS_ORIGIN || "*",
    databaseUrl: (process.env.DATABASE_URL || "").trim(),
    pgHost: (process.env.PGHOST || process.env.DB_HOST || "").trim(),
    pgPort: process.env.PGPORT
      ? Number(process.env.PGPORT)
      : process.env.DB_PORT
        ? Number(process.env.DB_PORT)
        : 5432,
    pgDatabase: (process.env.PGDATABASE || process.env.DB_NAME || "").trim(),
    pgUser: (process.env.PGUSER || process.env.DB_USER || "").trim(),
    pgPassword: process.env.PGPASSWORD || process.env.DB_PASSWORD || "",
    pgSsl: process.env.PGSSL === "true",
  };
}

module.exports = { getConfig };
