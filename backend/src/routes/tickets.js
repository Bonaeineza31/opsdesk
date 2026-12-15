const express = require("express");
const { MAX_COMMENT_LENGTH, PRIORITIES, STATUSES } = require("../config/constants");
const { validateDepartment } = require("../utils/departments");
const { parseLimit } = require("../utils/validation");
const { isNonEmptyString, parsePositiveInt } = require("../utils/validation");

function createTicketsRouter({ store, authenticate, requireRole }) {
  const router = express.Router();

  router.use(authenticate);

  router.post("/", async (req, res, next) => {
    try {
      const { title, description, department, priority, assigned_to: assignedToInput } = req.body || {};

      if (!isNonEmptyString(title)) {
        return res.status(400).json({ error: "Title is required" });
      }
      if (!isNonEmptyString(description)) {
        return res.status(400).json({ error: "Description is required" });
      }
      const departmentCheck = await validateDepartment(store, department);
      if (departmentCheck.error) {
        return res.status(400).json({ error: departmentCheck.error });
      }
      if (!PRIORITIES.includes(priority)) {
        return res.status(400).json({
          error: `Invalid priority. Allowed: ${PRIORITIES.join(", ")}`,
        });
      }

      // Support staff and admins may hand a new request straight to someone.
      let assignee = null;
      if (assignedToInput !== undefined && assignedToInput !== null && assignedToInput !== "") {
        if (req.user.role === "employee") {
          return res.status(403).json({ error: "Forbidden: only support staff can assign tickets" });
        }
        const assigneeId = parsePositiveInt(assignedToInput);
        assignee = assigneeId ? await store.findUserById(assigneeId) : null;
        if (!assignee || (assignee.role !== "support_staff" && assignee.role !== "admin")) {
          return res.status(400).json({
            error: "Assignee must be an existing support_staff or admin user",
          });
        }
      }

      const ticket = await store.createTicketWithActivity(
        {
          title: title.trim(),
          description: description.trim(),
          department: departmentCheck.department.name,
          priority,
          createdBy: req.user.id,
          assignedTo: assignee ? assignee.id : null,
        },
        (created) => ({
          ticketId: created.id,
          actorId: req.user.id,
          type: "ticket_created",
          details: {
            title: created.title,
            department: created.department,
            priority: created.priority,
            ...(assignee ? { assigned_to: assignee.id, assignee_name: assignee.name } : {}),
          },
        })
      );

      return res.status(201).json({ ticket });
    } catch (err) {
      return next(err);
    }
  });

  router.get("/", async (req, res, next) => {
    try {
      const { status, priority, department } = req.query;
      const filters = {
        status: typeof status === "string" && status.trim() ? status.trim() : undefined,
        priority: typeof priority === "string" && priority.trim() ? priority.trim() : undefined,
        department:
          typeof department === "string" && department.trim() ? department.trim() : undefined,
      };

      if (req.user.role === "employee") {
        filters.createdBy = req.user.id;
      }

      const tickets = await store.listTickets(filters);
      return res.status(200).json({ tickets });
    } catch (err) {
      return next(err);
    }
  });

  router.get("/:id", async (req, res, next) => {
    try {
      const ticketId = parsePositiveInt(req.params.id);
      if (!ticketId) {
        return res.status(404).json({ error: "Ticket not found" });
      }

      const ticket = await store.findTicketById(ticketId);
      if (!ticket) {
        return res.status(404).json({ error: "Ticket not found" });
      }

      if (req.user.role === "employee" && ticket.created_by !== req.user.id) {
        return res.status(403).json({ error: "Forbidden: you can only view your own tickets" });
      }

      return res.status(200).json({ ticket });
    } catch (err) {
      return next(err);
    }
  });

  router.get("/:id/activity", async (req, res, next) => {
    try {
      const ticketId = parsePositiveInt(req.params.id);
      if (!ticketId) {
        return res.status(404).json({ error: "Ticket not found" });
      }

      const ticket = await store.findTicketById(ticketId);
      if (!ticket) {
        return res.status(404).json({ error: "Ticket not found" });
      }
      if (req.user.role === "employee" && ticket.created_by !== req.user.id) {
        return res.status(403).json({ error: "Forbidden: you can only view your own tickets" });
      }

      const limit = parseLimit(req.query.limit);
      if (limit === null) {
        return res.status(400).json({ error: "limit must be an integer between 1 and 200" });
      }

      const activity = await store.listActivity({ ticketId, limit });
      return res.status(200).json({ activity });
    } catch (err) {
      return next(err);
    }
  });

  // Loads the ticket and checks the caller may see it. Sends the error response and returns
  // null when they may not (employees only reach their own tickets).
  async function loadAccessibleTicket(req, res) {
    const ticketId = parsePositiveInt(req.params.id);
    const ticket = ticketId ? await store.findTicketById(ticketId) : null;
    if (!ticket) {
      res.status(404).json({ error: "Ticket not found" });
      return null;
    }
    if (req.user.role === "employee" && ticket.created_by !== req.user.id) {
      res.status(403).json({ error: "Forbidden: you can only access your own tickets" });
      return null;
    }
    return ticket;
  }

  router.get("/:id/comments", async (req, res, next) => {
    try {
      const ticket = await loadAccessibleTicket(req, res);
      if (!ticket) return undefined;
      const comments = await store.listComments(ticket.id);
      return res.status(200).json({ comments });
    } catch (err) {
      return next(err);
    }
  });

  router.post("/:id/comments", async (req, res, next) => {
    try {
      const ticket = await loadAccessibleTicket(req, res);
      if (!ticket) return undefined;

      const { body } = req.body || {};
      if (!isNonEmptyString(body)) {
        return res.status(400).json({ error: "Comment text is required" });
      }
      const text = body.trim();
      if (text.length > MAX_COMMENT_LENGTH) {
        return res
          .status(400)
          .json({ error: `Comment must be ${MAX_COMMENT_LENGTH} characters or fewer` });
      }

      const comment = await store.createCommentWithActivity(
        { ticketId: ticket.id, authorId: req.user.id, body: text },
        (created) => ({
          ticketId: ticket.id,
          actorId: req.user.id,
          type: "comment_added",
          details: {
            comment_id: created.id,
            excerpt: text.length > 140 ? `${text.slice(0, 137)}...` : text,
          },
        })
      );
      return res.status(201).json({ comment });
    } catch (err) {
      return next(err);
    }
  });

  router.patch("/:id", requireRole("support_staff", "admin"), async (req, res, next) => {
    try {
      const ticketId = parsePositiveInt(req.params.id);
      if (!ticketId) {
        return res.status(404).json({ error: "Ticket not found" });
      }

      const existing = await store.findTicketById(ticketId);
      if (!existing) {
        return res.status(404).json({ error: "Ticket not found" });
      }

      const { title, description, department, priority, status } = req.body || {};
      const updates = {};

      if (title !== undefined) {
        if (!isNonEmptyString(title)) {
          return res.status(400).json({ error: "Title must be a non-empty string" });
        }
        updates.title = title.trim();
      }
      if (description !== undefined) {
        if (!isNonEmptyString(description)) {
          return res.status(400).json({ error: "Description must be a non-empty string" });
        }
        updates.description = description.trim();
      }
      if (department !== undefined) {
        const departmentCheck = await validateDepartment(store, department);
        if (departmentCheck.error) {
          return res.status(400).json({ error: departmentCheck.error });
        }
        updates.department = departmentCheck.department.name;
      }
      if (priority !== undefined) {
        if (!PRIORITIES.includes(priority)) {
          return res.status(400).json({
            error: `Invalid priority. Allowed: ${PRIORITIES.join(", ")}`,
          });
        }
        updates.priority = priority;
      }
      if (status !== undefined) {
        if (!STATUSES.includes(status)) {
          return res.status(400).json({
            error: `Invalid status. Allowed: ${STATUSES.join(", ")}`,
          });
        }
        updates.status = status;
      }

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ error: "No valid fields provided for update" });
      }

      const changes = {};
      for (const [field, value] of Object.entries(updates)) {
        if (existing[field] !== value) {
          changes[field] = { from: existing[field], to: value };
        }
      }

      const hasChanges = Object.keys(changes).length > 0;
      const ticket = await store.updateTicketWithActivity(
        ticketId,
        updates,
        hasChanges
          ? {
              actorId: req.user.id,
              type: changes.status ? "status_changed" : "ticket_updated",
              details: { changes },
            }
          : null
      );
      if (!ticket) {
        return res.status(404).json({ error: "Ticket not found" });
      }
      return res.status(200).json({ ticket });
    } catch (err) {
      return next(err);
    }
  });

  router.patch("/:id/assign", requireRole("support_staff", "admin"), async (req, res, next) => {
    try {
      const ticketId = parsePositiveInt(req.params.id);
      if (!ticketId) {
        return res.status(404).json({ error: "Ticket not found" });
      }

      const existing = await store.findTicketById(ticketId);
      if (!existing) {
        return res.status(404).json({ error: "Ticket not found" });
      }

      const assigneeId = parsePositiveInt(req.body && req.body.assigned_to);
      if (!assigneeId) {
        return res.status(400).json({ error: "A valid assigned_to user id is required" });
      }

      const assignee = await store.findUserById(assigneeId);
      if (!assignee || (assignee.role !== "support_staff" && assignee.role !== "admin")) {
        return res.status(400).json({
          error: "Assignee must be an existing support_staff or admin user",
        });
      }

      const ticket = await store.assignTicketWithActivity(ticketId, assigneeId, {
        actorId: req.user.id,
        type: "ticket_assigned",
        details: {
          from: existing.assigned_to,
          to: assigneeId,
          assignee_name: assignee.name,
        },
      });
      if (!ticket) {
        return res.status(404).json({ error: "Ticket not found" });
      }
      return res.status(200).json({ ticket });
    } catch (err) {
      return next(err);
    }
  });

  router.delete("/:id", requireRole("admin"), async (req, res, next) => {
    try {
      const ticketId = parsePositiveInt(req.params.id);
      if (!ticketId) {
        return res.status(404).json({ error: "Ticket not found" });
      }

      const deleted = await store.deleteTicket(ticketId);
      if (!deleted) {
        return res.status(404).json({ error: "Ticket not found" });
      }

      return res.status(200).json({ message: "Ticket deleted" });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = { createTicketsRouter };
