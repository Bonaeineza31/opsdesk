const express = require("express");
<<<<<<< HEAD
const { PRIORITIES, STATUSES } = require("../config/constants");
=======
const { DEPARTMENTS, PRIORITIES, STATUSES } = require("../config/constants");
const { parseLimit } = require("../utils/validation");
>>>>>>> main
const { isNonEmptyString, parsePositiveInt } = require("../utils/validation");

function createTicketsRouter({ store, authenticate, requireRole }) {
  const router = express.Router();

  router.use(authenticate);

  router.post("/", async (req, res, next) => {
    try {
      const { title, description, department, priority } = req.body || {};

      if (!isNonEmptyString(title)) {
        return res.status(400).json({ error: "Title is required" });
      }
      if (!isNonEmptyString(description)) {
        return res.status(400).json({ error: "Description is required" });
      }
      const departments = await store.listDepartments();
      if (!departments.includes(department)) {
        return res.status(400).json({
          error: `Invalid department. Allowed: ${departments.join(", ")}`,
        });
      }
      if (!PRIORITIES.includes(priority)) {
        return res.status(400).json({
          error: `Invalid priority. Allowed: ${PRIORITIES.join(", ")}`,
        });
      }

      const ticket = await store.createTicket({
        title: title.trim(),
        description: description.trim(),
        department,
        priority,
        createdBy: req.user.id,
      });

      await store.createActivity({
        ticketId: ticket.id,
        actorId: req.user.id,
        type: "ticket_created",
        details: { title: ticket.title, department: ticket.department, priority: ticket.priority },
      });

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
        const departments = await store.listDepartments();
        if (!departments.includes(department)) {
          return res.status(400).json({
            error: `Invalid department. Allowed: ${departments.join(", ")}`,
          });
        }
        updates.department = department;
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

      const ticket = await store.updateTicket(ticketId, updates);
      if (Object.keys(changes).length > 0) {
        await store.createActivity({
          ticketId,
          actorId: req.user.id,
          type: changes.status ? "status_changed" : "ticket_updated",
          details: { changes },
        });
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

      const ticket = await store.assignTicket(ticketId, assigneeId);
      await store.createActivity({
        ticketId,
        actorId: req.user.id,
        type: "ticket_assigned",
        details: {
          from: existing.assigned_to,
          to: assigneeId,
          assignee_name: assignee.name,
        },
      });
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
