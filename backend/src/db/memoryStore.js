const { PRIORITIES, STATUSES } = require("../config/constants");
const { sanitizeUser } = require("../utils/password");

function createMemoryStore() {
  let nextUserId = 1;
  let nextTicketId = 1;
  const users = [];
  const tickets = [];
  const activity = [];
  const comments = [];
  let nextCommentId = 1;
  const departments = [];
  let nextDepartmentId = 1;
  let nextActivityId = 1;

  function withDepartmentCounts(department) {
    return {
      ...department,
      ticket_count: tickets.filter((t) => t.department === department.name).length,
      user_count: users.filter((u) => u.department === department.name).length,
    };
  }

  function presentComment(comment) {
    const author = users.find((u) => u.id === comment.author_id);
    return {
      ...comment,
      author_name: author ? author.name : null,
      author_role: author ? author.role : null,
    };
  }

  function assertUniqueDepartmentName(name, exceptId) {
    const clash = departments.some(
      (d) => d.id !== exceptId && d.name.toLowerCase() === name.toLowerCase()
    );
    if (clash) {
      const err = new Error("Duplicate department");
      err.code = "23505";
      throw err;
    }
  }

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

    async deleteDepartment(name) {
      const index = departments.indexOf(name);
      if (index === -1) return false;
      departments.splice(index, 1);
      return true;
    },

    async updateUser(id,{ name, email, role, department, passwordHash }) {
      const user = users.find((u) => u.id === id);
      if (!user) return null;
      if (email !== undefined && users.some((u) => u.id !== id && u.email === email)) {
        const err = new Error("Duplicate email");
        err.code = "23505";
        throw err;
      }
      if (name !== undefined) user.name = name;
      if (email !== undefined) user.email = email;
      if (role !== undefined) user.role = role;
      if (department !== undefined) user.department = department;
      if (passwordHash !== undefined) user.password_hash = passwordHash;
      return sanitizeUser(user);
    },

    async deleteUser(id) {
      const index = users.findIndex((u) => u.id === id);
      if (index === -1) return false;
      users.splice(index, 1);
      // Mirror the database foreign keys: drop their tickets, unassign the rest.
      for (let i = tickets.length - 1; i >= 0; i -= 1) {
        if (tickets[i].created_by === id) tickets.splice(i, 1);
        else if (tickets[i].assigned_to === id) tickets[i].assigned_to = null;
      }
      for (let i = comments.length - 1; i >= 0; i -= 1) {
        if (!tickets.some((t) => t.id === comments[i].ticket_id)) comments.splice(i, 1);
        else if (comments[i].author_id === id) comments[i].author_id = null;
      }
      return true;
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

    async createTicket({ title, description, department, priority, createdBy, assignedTo }) {
      const now = new Date().toISOString();
      const ticket = {
        id: nextTicketId++,
        title,
        description,
        department,
        priority,
        status: "open",
        created_by: createdBy,
        assigned_to: assignedTo || null,
        created_at: now,
        updated_at: now,
      };
      tickets.push(ticket);
      return { ...ticket };
    },

    async listTickets({ status, priority, department, createdBy, visibleTo } = {}) {
      return tickets
        .filter((t) => {
          if (status && t.status !== status) return false;
          if (priority && t.priority !== priority) return false;
          if (department && t.department !== department) return false;
          if (createdBy !== undefined && createdBy !== null && t.created_by !== createdBy) {
            return false;
          }
          if (visibleTo !== undefined && visibleTo !== null
            && t.created_by !== visibleTo && t.assigned_to !== visibleTo) {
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

    // Ticket write + activity entry succeed or fail together; the ticket is restored on failure.
    async createTicketWithActivity(data, buildActivity) {
      const ticket = await this.createTicket(data);
      try {
        await this.createActivity(buildActivity(ticket));
      } catch (err) {
        const index = tickets.findIndex((t) => t.id === ticket.id);
        if (index !== -1) tickets.splice(index, 1);
        throw err;
      }
      return ticket;
    },

    async updateTicketWithActivity(id, updates, activityEntry) {
      const before = tickets.find((t) => t.id === id);
      if (!before) return null;
      const snapshot = { ...before };
      const ticket = await this.updateTicket(id, updates);
      try {
        if (activityEntry) await this.createActivity({ ticketId: id, ...activityEntry });
      } catch (err) {
        Object.assign(before, snapshot);
        throw err;
      }
      return ticket;
    },

    async assignTicketWithActivity(id, assignedTo, activityEntry) {
      const before = tickets.find((t) => t.id === id);
      if (!before) return null;
      const snapshot = { ...before };
      const ticket = await this.assignTicket(id, assignedTo);
      try {
        await this.createActivity({ ticketId: id, ...activityEntry });
      } catch (err) {
        Object.assign(before, snapshot);
        throw err;
      }
      return ticket;
    },

    async deleteTicket(id) {
      const index = tickets.findIndex((t) => t.id === id);
      if (index === -1) return false;
      tickets.splice(index, 1);
      for (let i = activity.length - 1; i >= 0; i -= 1) {
        if (activity[i].ticket_id === id) activity.splice(i, 1);
      }
      for (let i = comments.length - 1; i >= 0; i -= 1) {
        if (comments[i].ticket_id === id) comments.splice(i, 1);
      }
      return true;
    },

    async listComments(ticketId) {
      return comments.filter((c) => c.ticket_id === ticketId).map((c) => presentComment(c));
    },

    async createCommentWithActivity({ ticketId, authorId, body }, buildActivity) {
      const comment = {
        id: nextCommentId++,
        ticket_id: ticketId,
        author_id: authorId,
        body,
        created_at: new Date().toISOString(),
      };
      comments.push(comment);
      const presented = presentComment(comment);
      try {
        await this.createActivity(buildActivity(presented));
      } catch (err) {
        comments.splice(comments.indexOf(comment), 1);
        throw err;
      }
      return presented;
    },

    async createActivity({ ticketId, actorId, type, details }) {
      const entry = {
        id: nextActivityId++,
        ticket_id: ticketId,
        actor_id: actorId === undefined ? null : actorId,
        type,
        details: details || {},
        created_at: new Date().toISOString(),
      };
      activity.push(entry);
      return { id: entry.id };
    },

    async listActivity({ ticketId, type, createdBy, visibleTo, limit = 50 } = {}) {
      return activity
        .filter((a) => {
          const ticket = tickets.find((t) => t.id === a.ticket_id);
          if (!ticket) return false;
          if (ticketId && a.ticket_id !== ticketId) return false;
          if (type && a.type !== type) return false;
          if (createdBy !== undefined && createdBy !== null && ticket.created_by !== createdBy) {
            return false;
          }
          if (visibleTo !== undefined && visibleTo !== null
            && ticket.created_by !== visibleTo && ticket.assigned_to !== visibleTo) {
            return false;
          }
          return true;
        })
        .sort((a, b) => b.id - a.id)
        .slice(0, limit)
        .map((a) => {
          const ticket = tickets.find((t) => t.id === a.ticket_id);
          const actor = users.find((u) => u.id === a.actor_id);
          return {
            id: a.id,
            ticket_id: a.ticket_id,
            ticket_title: ticket.title,
            actor_id: a.actor_id,
            actor_name: actor ? actor.name : null,
            type: a.type,
            details: a.details,
            created_at: a.created_at,
          };
        });
    },

    async findActivityById(id) {
      const entry = activity.find((a) => a.id === id);
      if (!entry) return null;
      const ticket = tickets.find((t) => t.id === entry.ticket_id);
      if (!ticket) return null;
      const actor = users.find((u) => u.id === entry.actor_id);
      return {
        id: entry.id,
        ticket_id: entry.ticket_id,
        ticket_title: ticket.title,
        ticket_created_by: ticket.created_by,
        ticket_assigned_to: ticket.assigned_to,
        actor_id: entry.actor_id,
        actor_name: actor ? actor.name : null,
        type: entry.type,
        details: entry.details,
        created_at: entry.created_at,
      };
    },

    async updateActivity(id, { type, details }) {
      const entry = activity.find((a) => a.id === id);
      if (!entry) return null;
      if (type !== undefined) entry.type = type;
      if (details !== undefined) entry.details = details;
      return this.findActivityById(id);
    },

    async deleteActivity(id) {
      const index = activity.findIndex((a) => a.id === id);
      if (index === -1) return false;
      activity.splice(index, 1);
      return true;
    },

    async listDepartments() {
      return departments
        .map(withDepartmentCounts)
        .sort((a, b) => a.name.localeCompare(b.name));
    },

    async findDepartmentById(id) {
      const department = departments.find((d) => d.id === id);
      return department ? withDepartmentCounts(department) : null;
    },

    async findDepartmentByName(name) {
      const department = departments.find((d) => d.name.toLowerCase() === name.toLowerCase());
      return department ? withDepartmentCounts(department) : null;
    },

    async createDepartment({ name, description }) {
      assertUniqueDepartmentName(name);
      const now = new Date().toISOString();
      const department = {
        id: nextDepartmentId++,
        name,
        description,
        created_at: now,
        updated_at: now,
      };
      departments.push(department);
      return withDepartmentCounts(department);
    },

    async updateDepartment(id, { name, description }) {
      const department = departments.find((d) => d.id === id);
      if (!department) return null;

      if (name !== undefined && name !== department.name) {
        assertUniqueDepartmentName(name, id);
        for (const t of tickets) if (t.department === department.name) t.department = name;
        for (const u of users) if (u.department === department.name) u.department = name;
        department.name = name;
      }
      if (description !== undefined) department.description = description;
      department.updated_at = new Date().toISOString();
      return withDepartmentCounts(department);
    },

    async deleteDepartment(id) {
      const index = departments.findIndex((d) => d.id === id);
      if (index === -1) return false;
      departments.splice(index, 1);
      return true;
    },

    async getDashboardSummary() {
      const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
      const byPriority = Object.fromEntries(PRIORITIES.map((p) => [p, 0]));
      const byDepartment = Object.fromEntries(departments.map((d) => [d.name, 0]));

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

    async checkHealth() {
      return { type: "memory", connected: true, latency_ms: 0 };
    },

    async close() {},
  };
}

module.exports = { createMemoryStore };
