const { DEPARTMENTS, SEED_USERS } = require("../config/constants");
const crypto = require("crypto");
const { hashPassword, verifyPassword } = require("../utils/password");
const { isValidEmail, normalizeEmail } = require("../utils/validation");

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

const MIN_ADMIN_PASSWORD_LENGTH = 12;

/**
 * Production only: creates the first administrator from ADMIN_EMAIL / ADMIN_PASSWORD when that
 * account does not exist yet, so the built-in test accounts are not needed to get in.
 */
async function seedInitialAdmin(store, { adminEmail, adminPassword } = {}) {
  if (!adminEmail && !adminPassword) return;
  if (!isValidEmail(adminEmail) || typeof adminPassword !== "string" || adminPassword.length < MIN_ADMIN_PASSWORD_LENGTH) {
    console.warn(
      `[seed] ADMIN_EMAIL must be a valid email and ADMIN_PASSWORD at least ${MIN_ADMIN_PASSWORD_LENGTH} characters; initial admin not created.`
    );
    return;
  }
  const email = normalizeEmail(adminEmail);
  if (await store.findUserByEmail(email)) return;
  await store.createUser({
    name: "Administrator",
    email,
    passwordHash: await hashPassword(adminPassword),
    role: "admin",
    department: "IT",
  });
  console.log(`[seed] Created initial administrator ${email}.`);
}

/**
 * The test accounts' passwords are published in the repository, so a database that already
 * holds them (created before this check existed) must not keep them usable in production.
 * Accounts that still accept the public password get a random one; accounts whose password
 * was changed are left alone. The last administrator is never locked out.
 */
async function retireTestAccounts(store) {
  const seedEmails = new Set(SEED_USERS.map((seed) => normalizeEmail(seed.email)));
  for (const seed of SEED_USERS) {
    const record = await store.findUserByEmail(normalizeEmail(seed.email));
    if (!record || !(await verifyPassword(seed.password, record.password_hash))) continue;

    if (record.role === "admin") {
      const users = await store.listUsers();
      const otherAdmin = users.some((u) => u.role === "admin" && !seedEmails.has(normalizeEmail(u.email)));
      if (!otherAdmin) {
        console.warn(
          `[security] ${record.email} still uses its public password and is the only administrator. ` +
            "Set ADMIN_EMAIL and ADMIN_PASSWORD and restart to replace it."
        );
        continue;
      }
    }
    const unusable = await hashPassword(crypto.randomBytes(32).toString("hex"));
    await store.updateUser(record.id, { passwordHash: unusable });
    console.warn(`[security] Disabled ${record.email}: it was using a publicly known password.`);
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

/**
 * `config.seedTestUsers === false` (production) skips the public test accounts and disables any
 * that already exist. Without a config (unit tests) they are created.
 */
async function seedDatabase(store, config = {}) {
  await seedDefaultDepartments(store);
  await seedInitialAdmin(store, config);
  if (config.seedTestUsers === false) {
    await retireTestAccounts(store);
  } else {
    await seedDefaultUsers(store);
  }
}

module.exports = {
  seedDefaultDepartments,
  seedDefaultUsers,
  seedInitialAdmin,
  retireTestAccounts,
  seedDatabase,
};
