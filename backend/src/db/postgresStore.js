const fs = require("fs");
const path = require("path");
const { ACTIVITY_TYPES, PRIORITIES, STATUSES } = require("../config/constants");
const { sanitizeUser } = require("../utils/password");

const DEPARTMENT_SELECT = `
  SELECT d.id, d.name, d.description, d.created_at, d.updated_at,
         (SELECT COUNT(*)::int FROM tickets t WHERE t.department = d.name) AS ticket_count,
         (SELECT COUNT(*)::int FROM users u WHERE u.department = d.name) AS user_count
  FROM departments d`;

async function insertActivity(db, { ticketId, actorId, type, details }) {
  const { rows } = await db.query(
    `INSERT INTO ticket_activity (ticket_id, actor_id, type, details)
     VALUES ($1, $2, $3, $4::jsonb)
     RETURNING id`,
    [ticketId, actorId, type, JSON.stringify(details || {})]
  );
  return rows[0];
}

const COMMENT_SELECT = `
  SELECT c.id, c.ticket_id, c.author_id, u.name AS author_name, u.role AS author_role,
         c.body, c.created_at
  FROM ticket_comments c
  LEFT JOIN users u ON u.id = c.author_id`;

const TICKET_COLUMNS =
  "id, title, description, department, priority, status, created_by, assigned_to, created_at, updated_at";

function createPostgresStore(pool) {
  // Runs fn(client) in one transaction: commits if it resolves, rolls back if it throws.
  async function inTransaction(fn) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await fn(client);
      await client.query("COMMIT");
      return result;
    } catch (err) {
      try {
        await client.query("ROLLBACK");
      } catch {
        // keep the original error
      }
      throw err;
    } finally {
      client.release();
    }
  }

  return {
    type: "postgres",

    async init() {
      const { rows } = await pool.query(`
        SELECT
          to_regclass('public.users') AS users_table,
          to_regclass('public.tickets') AS tickets_table,
          to_regclass('public.departments') AS departments_table,
          to_regclass('public.ticket_activity') AS activity_table
      `);
      const status = rows[0] || {};
      const missingTables = [];
      if (!status.users_table) missingTables.push("users");
      if (!status.tickets_table) missingTables.push("tickets");
      if (!status.activity_table) missingTables.push("ticket_activity");
      if (!status.departments_table) missingTables.push("departments");

      if (missingTables.length > 0) {
        console.log(
          `[db] Missing table(s): ${missingTables.join(", ")}. Running schema setup script...`
        );
        const schemaPath = path.join(__dirname, "schema.sql");
        const sql = fs.readFileSync(schemaPath, "utf8");
        await pool.query(sql);
        console.log("[db] PostgreSQL tables and indexes created successfully.");
      } else {
        console.log("[db] PostgreSQL tables (users, tickets) already exist.");
      }

      // Databases created from an older schema.sql lack these department columns.
      await pool.query("ALTER TABLE departments ADD COLUMN IF NOT EXISTS description TEXT");
      await pool.query(
        "ALTER TABLE departments ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()"
      );
      await pool.query(
        "CREATE UNIQUE INDEX IF NOT EXISTS idx_departments_name_lower ON departments(LOWER(name))"
      );

      // Comments were added after the first release, so create the table on older databases.
      await pool.query(`
        CREATE TABLE IF NOT EXISTS ticket_comments (
          id SERIAL PRIMARY KEY,
          ticket_id INTEGER NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
          author_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
          body TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )`);
      await pool.query(
        "CREATE INDEX IF NOT EXISTS idx_comments_ticket_id ON ticket_comments(ticket_id, created_at)"
      );

      // Departments are admin-managed, so they live in a table instead of a fixed CHECK list.

      // Allow every activity type (including manual notes) on databases created before 'note' existed.
      const allowedTypes = ACTIVITY_TYPES.map((type) => `'${type}'`).join(", ");
      await pool.query("ALTER TABLE ticket_activity DROP CONSTRAINT IF EXISTS ticket_activity_type_check");
      await pool.query(
        `ALTER TABLE ticket_activity ADD CONSTRAINT ticket_activity_type_check CHECK (type IN (${allowedTypes}))`
      );
    },

    async findUserByEmail(email) {
      const { rows } = await pool.query(
        "SELECT id, name, email, password_hash, role, department, created_at FROM users WHERE email = $1 LIMIT 1",
        [email]
      );
      return rows[0] || null;
    },

    async findUserById(id) {
      const { rows } = await pool.query(
        "SELECT id, name, email, role, department, created_at FROM users WHERE id = $1 LIMIT 1",
        [id]
      );
      return sanitizeUser(rows[0] || null);
    },

    async createUser({ name, email, passwordHash, role, department }) {
      const { rows } = await pool.query(
        `INSERT INTO users (name, email, password_hash, role, department)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, name, email, role, department, created_at`,
        [name, email, passwordHash, role, department]
      );
      return sanitizeUser(rows[0]);
    },

    async updateUser(id,{ name, email, role, department, passwordHash }) {
      const fields = { name, email, role, department, password_hash: passwordHash };
      const setClauses = [];
      const params = [];
      for (const [column, value] of Object.entries(fields)) {
        if (value !== undefined) {
          params.push(value);
          setClauses.push(`${column} = $${params.length}`);
        }
      }
      if (setClauses.length === 0) return this.findUserById(id);
      params.push(id);
      const { rows } = await pool.query(
        `UPDATE users SET ${setClauses.join(", ")} WHERE id = $${params.length}
         RETURNING id, name, email, role, department, created_at`,
        params
      );
      return sanitizeUser(rows[0] || null);
    },

    async deleteUser(id) {
      const { rowCount } = await pool.query("DELETE FROM users WHERE id = $1", [id]);
      return rowCount > 0;
    },

    async listUsers() {
      const { rows } = await pool.query(
        "SELECT id, name, email, role, department, created_at FROM users ORDER BY id ASC"
      );
      return rows.map(sanitizeUser);
    },

    async updateUserRole(id, role) {
      const { rows } = await pool.query(
        `UPDATE users
         SET role = $1
         WHERE id = $2
         RETURNING id, name, email, role, department, created_at`,
        [role, id]
      );
      return sanitizeUser(rows[0] || null);
    },

    async updateUserProfile(id, { name, department }) {
      const { rows } = await pool.query(
        `UPDATE users
         SET name = $1, department = $2
         WHERE id = $3
         RETURNING id, name, email, role, department, created_at`,
        [name, department, id]
      );
      return sanitizeUser(rows[0] || null);
    },

    async createTicket({ title, description, department, priority, createdBy }) {
      const { rows } = await pool.query(
        `INSERT INTO tickets (title, description, department, priority, status, created_by, assigned_to)
         VALUES ($1, $2, $3, $4, 'open', $5, NULL)
         RETURNING id, title, description, department, priority, status, created_by, assigned_to, created_at, updated_at`,
        [title, description, department, priority, createdBy]
      );
      return rows[0];
    },

    async listTickets({ status, priority, department, createdBy, visibleTo } = {}) {
      const conditions = [];
      const params = [];

      if (status) {
        params.push(status);
        conditions.push(`status = $${params.length}`);
      }
      if (priority) {
        params.push(priority);
        conditions.push(`priority = $${params.length}`);
      }
      if (department) {
        params.push(department);
        conditions.push(`department = $${params.length}`);
      }
      if (createdBy !== undefined && createdBy !== null) {
        params.push(createdBy);
        conditions.push(`created_by = $${params.length}`);
      }
      if (visibleTo !== undefined && visibleTo !== null) {
        params.push(visibleTo);
        conditions.push(`(created_by = $${params.length} OR assigned_to = $${params.length})`);
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
      const { rows } = await pool.query(
        `SELECT id, title, description, department, priority, status, created_by, assigned_to, created_at, updated_at
         FROM tickets
         ${whereClause}
         ORDER BY created_at DESC, id DESC`,
        params
      );
      return rows;
    },

    async findTicketById(id) {
      const { rows } = await pool.query(
        `SELECT id, title, description, department, priority, status, created_by, assigned_to, created_at, updated_at
         FROM tickets
         WHERE id = $1
         LIMIT 1`,
        [id]
      );
      return rows[0] || null;
    },

    async updateTicket(id, updates) {
      const allowedFields = ["title", "description", "department", "priority", "status"];
      const setClauses = [];
      const params = [];

      for (const field of allowedFields) {
        if (updates[field] !== undefined) {
          params.push(updates[field]);
          setClauses.push(`${field} = $${params.length}`);
        }
      }

      if (setClauses.length === 0) {
        return this.findTicketById(id);
      }

      setClauses.push("updated_at = NOW()");
      params.push(id);

      const { rows } = await pool.query(
        `UPDATE tickets
         SET ${setClauses.join(", ")}
         WHERE id = $${params.length}
         RETURNING id, title, description, department, priority, status, created_by, assigned_to, created_at, updated_at`,
        params
      );
      return rows[0] || null;
    },

    async assignTicket(id, assignedTo) {
      const { rows } = await pool.query(
        `UPDATE tickets
         SET assigned_to = $1, updated_at = NOW()
         WHERE id = $2
         RETURNING id, title, description, department, priority, status, created_by, assigned_to, created_at, updated_at`,
        [assignedTo, id]
      );
      return rows[0] || null;
    },

    async deleteTicket(id) {
      const { rowCount } = await pool.query("DELETE FROM tickets WHERE id = $1", [id]);
      return rowCount > 0;
    },

    async createActivity(entry) {
      return insertActivity(pool, entry);
    },

    // The ticket write and its activity entry commit or roll back together.
    async createTicketWithActivity(ticket, buildActivity) {
      return inTransaction(async (client) => {
        const { rows } = await client.query(
          `INSERT INTO tickets (title, description, department, priority, status, created_by, assigned_to)
           VALUES ($1, $2, $3, $4, 'open', $5, $6)
           RETURNING ${TICKET_COLUMNS}`,
          [ticket.title, ticket.description, ticket.department, ticket.priority, ticket.createdBy, ticket.assignedTo || null]
        );
        const created = rows[0];
        await insertActivity(client, buildActivity(created));
        return created;
      });
    },

    async updateTicketWithActivity(id, updates, activity) {
      return inTransaction(async (client) => {
        const setClauses = [];
        const params = [];
        for (const field of ["title", "description", "department", "priority", "status"]) {
          if (updates[field] !== undefined) {
            params.push(updates[field]);
            setClauses.push(`${field} = $${params.length}`);
          }
        }
        setClauses.push("updated_at = NOW()");
        params.push(id);
        const { rows } = await client.query(
          `UPDATE tickets SET ${setClauses.join(", ")} WHERE id = $${params.length}
           RETURNING ${TICKET_COLUMNS}`,
          params
        );
        if (!rows[0]) return null;
        if (activity) await insertActivity(client, { ticketId: id, ...activity });
        return rows[0];
      });
    },

    async assignTicketWithActivity(id, assignedTo, activity) {
      return inTransaction(async (client) => {
        const { rows } = await client.query(
          `UPDATE tickets SET assigned_to = $1, updated_at = NOW() WHERE id = $2
           RETURNING ${TICKET_COLUMNS}`,
          [assignedTo, id]
        );
        if (!rows[0]) return null;
        await insertActivity(client, { ticketId: id, ...activity });
        return rows[0];
      });
    },

    async listComments(ticketId) {
      const { rows } = await pool.query(
        `${COMMENT_SELECT} WHERE c.ticket_id = $1 ORDER BY c.created_at ASC, c.id ASC`,
        [ticketId]
      );
      return rows;
    },

    // The comment and its activity entry are stored together or not at all.
    async createCommentWithActivity({ ticketId, authorId, body }, buildActivity) {
      return inTransaction(async (client) => {
        const inserted = await client.query(
          "INSERT INTO ticket_comments (ticket_id, author_id, body) VALUES ($1, $2, $3) RETURNING id",
          [ticketId, authorId, body]
        );
        const { rows } = await client.query(`${COMMENT_SELECT} WHERE c.id = $1`, [inserted.rows[0].id]);
        await insertActivity(client, buildActivity(rows[0]));
        return rows[0];
      });
    },

    async listActivity({ ticketId, type, createdBy, visibleTo, limit = 50 } = {}) {
      const conditions = [];
      const params = [];

      if (ticketId) {
        params.push(ticketId);
        conditions.push(`a.ticket_id = $${params.length}`);
      }
      if (type) {
        params.push(type);
        conditions.push(`a.type = $${params.length}`);
      }
      if (createdBy !== undefined && createdBy !== null) {
        params.push(createdBy);
        conditions.push(`t.created_by = $${params.length}`);
      }
      if (visibleTo !== undefined && visibleTo !== null) {
        params.push(visibleTo);
        conditions.push(`(t.created_by = $${params.length} OR t.assigned_to = $${params.length})`);
      }
      params.push(limit);

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
      const { rows } = await pool.query(
        `SELECT a.id, a.ticket_id, t.title AS ticket_title, a.actor_id, u.name AS actor_name,
                a.type, a.details, a.created_at
         FROM ticket_activity a
         JOIN tickets t ON t.id = a.ticket_id
         LEFT JOIN users u ON u.id = a.actor_id
         ${whereClause}
         ORDER BY a.created_at DESC, a.id DESC
         LIMIT $${params.length}`,
        params
      );
      return rows;
    },

    async findActivityById(id) {
      const { rows } = await pool.query(
        `SELECT a.id, a.ticket_id, t.title AS ticket_title, t.created_by AS ticket_created_by,
                t.assigned_to AS ticket_assigned_to,
                a.actor_id, u.name AS actor_name, a.type, a.details, a.created_at
         FROM ticket_activity a
         JOIN tickets t ON t.id = a.ticket_id
         LEFT JOIN users u ON u.id = a.actor_id
         WHERE a.id = $1
         LIMIT 1`,
        [id]
      );
      return rows[0] || null;
    },

    async updateActivity(id, { type, details }) {
      const setClauses = [];
      const params = [];
      if (type !== undefined) {
        params.push(type);
        setClauses.push(`type = $${params.length}`);
      }
      if (details !== undefined) {
        params.push(JSON.stringify(details));
        setClauses.push(`details = $${params.length}::jsonb`);
      }
      if (setClauses.length > 0) {
        params.push(id);
        const { rowCount } = await pool.query(
          `UPDATE ticket_activity SET ${setClauses.join(", ")} WHERE id = $${params.length}`,
          params
        );
        if (rowCount === 0) return null;
      }
      return this.findActivityById(id);
    },

    async deleteActivity(id) {
      const { rowCount } = await pool.query("DELETE FROM ticket_activity WHERE id = $1", [id]);
      return rowCount > 0;
    },

    async listDepartments() {
      const { rows } = await pool.query(`${DEPARTMENT_SELECT} ORDER BY d.name ASC`);
      return rows;
    },

    async findDepartmentById(id) {
      const { rows } = await pool.query(`${DEPARTMENT_SELECT} WHERE d.id = $1`, [id]);
      return rows[0] || null;
    },

    async findDepartmentByName(name) {
      const { rows } = await pool.query(`${DEPARTMENT_SELECT} WHERE LOWER(d.name) = LOWER($1)`, [
        name,
      ]);
      return rows[0] || null;
    },

    async createDepartment({ name, description }) {
      const { rows } = await pool.query(
        "INSERT INTO departments (name, description) VALUES ($1, $2) RETURNING id",
        [name, description]
      );
      return this.findDepartmentById(rows[0].id);
    },

    // Renaming cascades to tickets and users so existing records keep pointing at the department.
    async updateDepartment(id, { name, description }) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const current = await client.query(
          "SELECT name FROM departments WHERE id = $1 FOR UPDATE",
          [id]
        );
        if (current.rows.length === 0) {
          await client.query("ROLLBACK");
          return null;
        }
        const oldName = current.rows[0].name;
        const newName = name !== undefined ? name : oldName;

        await client.query(
          `UPDATE departments
           SET name = $1,
               description = CASE WHEN $4::boolean THEN $2 ELSE description END,
               updated_at = NOW()
           WHERE id = $3`,
          [newName, description === undefined ? null : description, id, description !== undefined]
        );
        if (newName !== oldName) {
          await client.query("UPDATE tickets SET department = $1 WHERE department = $2", [
            newName,
            oldName,
          ]);
          await client.query("UPDATE users SET department = $1 WHERE department = $2", [
            newName,
            oldName,
          ]);
        }
        await client.query("COMMIT");
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
      return this.findDepartmentById(id);
    },

    async deleteDepartment(id) {
      const { rowCount } = await pool.query("DELETE FROM departments WHERE id = $1", [id]);
      return rowCount > 0;
    },

    async getDashboardSummary() {
      const departments = await this.listDepartments();
      const [statusRes, priorityRes, deptRes] = await Promise.all([
        pool.query("SELECT status, COUNT(*)::int AS count FROM tickets GROUP BY status"),
        pool.query("SELECT priority, COUNT(*)::int AS count FROM tickets GROUP BY priority"),
        pool.query("SELECT department, COUNT(*)::int AS count FROM tickets GROUP BY department"),
      ]);

      const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
      for (const row of statusRes.rows) {
        byStatus[row.status] = row.count;
      }

      const byPriority = Object.fromEntries(PRIORITIES.map((p) => [p, 0]));
      for (const row of priorityRes.rows) {
        byPriority[row.priority] = row.count;
      }

      const byDepartment = Object.fromEntries(departments.map((d) => [d.name, 0]));
      for (const row of deptRes.rows) {
        byDepartment[row.department] = row.count;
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
      const result = { type: "postgres", connected: false };
      const started = Date.now();
      let timer;
      try {
        await Promise.race([
          pool.query("SELECT 1"),
          new Promise((_, reject) => {
            timer = setTimeout(() => {
              const err = new Error("Database did not respond within 3000ms");
              err.code = "HEALTHCHECK_TIMEOUT";
              reject(err);
            }, 3000);
          }),
        ]);
        result.connected = true;
        result.latency_ms = Date.now() - started;
      } catch (err) {
        result.latency_ms = Date.now() - started;
        result.error = { code: err.code || "UNKNOWN", message: err.message };
        return result;
      } finally {
        clearTimeout(timer);
      }

      result.pool = {
        total: pool.totalCount,
        idle: pool.idleCount,
        waiting: pool.waitingCount,
      };

      try {
        const { rows } = await pool.query(`
          SELECT
            to_regclass('public.users') IS NOT NULL AS users,
            to_regclass('public.tickets') IS NOT NULL AS tickets,
            to_regclass('public.ticket_activity') IS NOT NULL AS ticket_activity,
            to_regclass('public.departments') IS NOT NULL AS departments
        `);
        result.tables = rows[0];
      } catch (err) {
        result.error = { code: err.code || "UNKNOWN", message: err.message };
      }
      return result;
    },

    async close() {
      await pool.end();
    },
  };
}

module.exports = { createPostgresStore };
