const { DEPARTMENTS, SEED_USERS } = require("../config/constants");
const { hashPassword } = require("../utils/password");
const { normalizeEmail } = require("../utils/validation");

async function seedDefaultUsers(store) {
  let inserted = 0;

  for (const seed of SEED_USERS) {
    const email = normalizeEmail(seed.email);
    const existing = await store.findUserByEmail(email);
    if (!existing) {
      const passwordHash = await hashPassword(seed.password);
      await store.createUser({
        name: seed.name,
        email,
        passwordHash,
        role: seed.role,
        department: seed.department,
      });
      inserted += 1;
    }
  }

  if (inserted > 0) {
    console.log(`[seed] Inserted ${inserted} required test account(s) into users table.`);
  }
}

// Only seeds when the table is empty, so departments an admin deleted are not resurrected.
async function seedDefaultDepartments(store) {
  const existing = await store.listDepartments();
  if (existing.length > 0) return;
  for (const name of DEPARTMENTS) {
    await store.createDepartment({ name, description: null });
  }
  console.log(`[seed] Inserted ${DEPARTMENTS.length} default department(s).`);
}

async function seedDatabase(store) {
  await seedDefaultDepartments(store);
  await seedDefaultUsers(store);
}

module.exports = {
  seedDefaultDepartments,
  seedDefaultUsers,
  seedDatabase,
};
