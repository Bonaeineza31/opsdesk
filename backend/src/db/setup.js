const { getConfig } = require("../config/env");
const { createStore } = require("./index");
const { seedDatabase } = require("./seed");

async function runSetup() {
  const config = getConfig();
  const store = await createStore(config);
  try {
    await seedDatabase(store);
    console.log("[setup] Database setup and sample data seeding complete.");
  } finally {
    await store.close();
  }
}

runSetup().catch((err) => {
  console.error("[setup] Database setup failed:", err);
  process.exit(1);
});
