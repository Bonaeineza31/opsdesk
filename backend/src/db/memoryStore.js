const { DEPARTMENTS, PRIORITIES, STATUSES } = require("../config/constants");
const { sanitizeUser } = require("../utils/password");

function createMemoryStore() {
  let nextUserId = 1;
  let nextTicketId = 1;
  const users = [];
  const tickets = [];

  return {
    type: "memory",

    async init() {},

    async findUserByEmail(email) {
      const user = users.find((u) => u.email === email);
      return user ? { ...user } : null;
    },

    async findUserById(id) {
      const user = users.find((u) => u.id === id);
      return sanitizeUser(user || null);
    },

    async createUser({ name, email, passwordHash, role, department }) {
      if (users.some((u) => u.email === email)) {
        const err = new Error("Duplicate email");
        err.code = "23505";
        throw err;
      }

      const user = {
        id: nextUserId++,
        name,
        email,
        password_hash: passwordHash,
        role,
        department,
        created_at: new Date().toISOString(),
      };
      users.push(user);
      return sanitizeUser(user);
    },

    async listUsers() {
      return users.map(sanitizeUser);
    },

    async updateUserRole(id, role) {
      const user = users.find((u) => u.id === id);
      if (!user) return null;
      user.role = role;
      return sanitizeUser(user);
    },

    async updateUserProfile(id, { name, department }) {
      const user = users.find((u) => u.id === id);
      if (!user) return null;
      user.name = name;
      user.department = department;
      return sanitizeUser(user);
    },

    async createTicket({ title, description, department, priority, createdBy }) {
      const now = new Date().toISOString();
      const ticket = {
        id: nextTicketId++,
        title,
        description,
        department,
        priority,
        status: "open",
        created_by: createdBy,
        assigned_to: null,
        created_at: now,
        updated_at: now,
      };
      tickets.push(ticket);
      return { ...ticket };
    },

    async listTickets({ status, priority, department, createdBy } = {}) {
      return tickets
        .filter((t) => {
          if (status && t.status !== status) return false;
          if (priority && t.priority !== priority) return false;
          if (department && t.department !== department) return false;
          if (createdBy !== undefined && createdBy !== null && t.created_by !== createdBy) {
            return false;
          }
          return true;
        })
        .slice()
        .sort((a, b) => b.id - a.id)
        .map((t) => ({ ...t }));
    },

    async findTicketById(id) {
      const ticket = tickets.find((t) => t.id === id);
      return ticket ? { ...ticket } : null;
    },

    async updateTicket(id, updates) {
      const ticket = tickets.find((t) => t.id === id);
      if (!ticket) return null;

      for (const field of ["title", "description", "department", "priority", "status"]) {
        if (updates[field] !== undefined) {
          ticket[field] = updates[field];
        }
      }
      ticket.updated_at = new Date().toISOString();
      return { ...ticket };
    },

    async assignTicket(id, assignedTo) {
      const ticket = tickets.find((t) => t.id === id);
      if (!ticket) return null;
      ticket.assigned_to = assignedTo;
      ticket.updated_at = new Date().toISOString();
      return { ...ticket };
    },

    async deleteTicket(id) {
      const index = tickets.findIndex((t) => t.id === id);
      if (index === -1) return false;
      tickets.splice(index, 1);
      return true;
    },

    async getDashboardSummary() {
      const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
      const byPriority = Object.fromEntries(PRIORITIES.map((p) => [p, 0]));
      const byDepartment = Object.fromEntries(DEPARTMENTS.map((d) => [d, 0]));

      for (const t of tickets) {
        if (byStatus[t.status] !== undefined) byStatus[t.status] += 1;
        if (byPriority[t.priority] !== undefined) byPriority[t.priority] += 1;
        if (byDepartment[t.department] !== undefined) byDepartment[t.department] += 1;
      }

      const unresolvedTickets = byStatus.open + byStatus.in_progress;
      const resolvedTickets = byStatus.resolved + byStatus.closed;
      const totalTickets = unresolvedTickets + resolvedTickets;

      return {
        total_tickets: totalTickets,
        unresolved_tickets: unresolvedTickets,
        resolved_tickets: resolvedTickets,
        by_status: byStatus,
        by_priority: byPriority,
        by_department: byDepartment,
      };
    },

    async close() {},
  };
}

module.exports = { createMemoryStore };
