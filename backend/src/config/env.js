const path = require("path");
const dotenv = require("dotenv");

// Load backend/.env first, then fallback to repo root .env without overriding existing process.env
dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

function getConfig() {
  return {
    port: Number(process.env.PORT) || 8080,
    nodeEnv: process.env.NODE_ENV || "development",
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
