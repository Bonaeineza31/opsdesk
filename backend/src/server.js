const { getConfig } = require("./config/env");
const { createStore } = require("./db");
const { seedDatabase } = require("./db/seed");
const { createApp } = require("./app");

async function startServer() {
  const config = getConfig();
  const store = await createStore(config);
  await seedDatabase(store, config);

  const app = createApp({ store, config });
  const server = app.listen(config.port, () => {
    console.log(`OpsDesk backend listening on port ${config.port} (store: ${store.type})`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await store.close();
      process.exit(0);
    });
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  return { app, server, store };
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error("Failed to start OpsDesk backend:", err);
    process.exit(1);
  });
}

module.exports = { startServer };
