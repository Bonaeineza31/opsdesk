const { SEED_USERS, SEED_TICKETS } = require("../config/constants");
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
    console.log(`[seed] Inserted ${inserted} sample user(s) into users table.`);
  }
}

async function seedSampleTickets(store) {
  const existingTickets = await store.listTickets();
  if (existingTickets.length > 0) {
    return;
  }

  let inserted = 0;
  for (const sample of SEED_TICKETS) {
    const creator = await store.findUserByEmail(normalizeEmail(sample.createdByEmail));
    if (!creator) continue;

    let ticket = await store.createTicket({
      title: sample.title,
      description: sample.description,
      department: sample.department,
      priority: sample.priority,
      createdBy: creator.id,
    });

    if (sample.status && sample.status !== "open") {
      ticket = await store.updateTicket(ticket.id, { status: sample.status });
    }

    if (sample.assignedToEmail) {
      const assignee = await store.findUserByEmail(normalizeEmail(sample.assignedToEmail));
      if (assignee) {
        await store.assignTicket(ticket.id, assignee.id);
      }
    }

    inserted += 1;
  }

  if (inserted > 0) {
    console.log(`[seed] Inserted ${inserted} sample ticket(s) into tickets table.`);
  }
}

async function seedDatabase(store) {
  await seedDefaultUsers(store);
  await seedSampleTickets(store);
}

module.exports = {
  seedDefaultUsers,
  seedSampleTickets,
  seedDatabase,
};
