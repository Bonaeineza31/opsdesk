const express = require("express");
const { ACTIVITY_TYPES } = require("../config/constants");
const { isNonEmptyString, parseLimit, parsePositiveInt } = require("../utils/validation");

const MAX_DETAILS_LENGTH = 2000;

/** Returns an error message, or null when `details` is acceptable for `type`. */
function detailsError(type, details) {
  if (details === null || typeof details !== "object" || Array.isArray(details)) {
    return "details must be an object";
  }
  if (JSON.stringify(details).length > MAX_DETAILS_LENGTH) {
    return `details must be ${MAX_DETAILS_LENGTH} characters or fewer`;
  }
  if (type === "note" && !isNonEmptyString(details.message)) {
    return "A note needs details.message";
  }
  return null;
}

function createActivityRouter({ store, authenticate, requireRole }) {
  const router = express.Router();

  router.use(authenticate);

  // Hide the ownership helper field from API responses.
  function present(entry) {
    const { ticket_created_by: _owner, ticket_assigned_to: _assignee, ...rest } = entry;
    return rest;
  }

  // Employees can see activity on tickets they created or are assigned to.
  function canView(user, entry) {
    return user.role !== "employee"
      || entry.ticket_created_by === user.id
      || entry.ticket_assigned_to === user.id;
  }

  // READ (list): staff/admin see everything, employees only tickets they created or are assigned to.
  router.get("/", async (req, res, next) => {
    try {
      const { type, ticket_id: ticketIdParam } = req.query;
      const filters = {};

      if (type !== undefined) {
        if (typeof type !== "string" || !ACTIVITY_TYPES.includes(type)) {
          return res.status(400).json({
            error: `Invalid type. Allowed: ${ACTIVITY_TYPES.join(", ")}`,
          });
        }
        filters.type = type;
      }

      if (ticketIdParam !== undefined) {
        const ticketId = parsePositiveInt(ticketIdParam);
        if (!ticketId) {
          return res.status(400).json({ error: "ticket_id must be a positive integer" });
        }
        filters.ticketId = ticketId;
      }

      const limit = parseLimit(req.query.limit);
      if (limit === null) {
        return res.status(400).json({ error: "limit must be an integer between 1 and 200" });
      }
      filters.limit = limit;

      if (req.user.role === "employee") filters.visibleTo = req.user.id;

      const activity = await store.listActivity(filters);
      return res.status(200).json({ activity });
    } catch (err) {
      return next(err);
    }
  });

  // CREATE: support staff and admins can log an activity (usually a note) on a ticket.
  router.post("/", requireRole("support_staff", "admin"), async (req, res, next) => {
    try {
      const { ticket_id: ticketIdParam, type = "note", details = {} } = req.body || {};

      const ticketId = parsePositiveInt(ticketIdParam);
      if (!ticketId) {
        return res.status(400).json({ error: "ticket_id must be a positive integer" });
      }
      if (!ACTIVITY_TYPES.includes(type)) {
        return res.status(400).json({ error: `Invalid type. Allowed: ${ACTIVITY_TYPES.join(", ")}` });
      }
      const problem = detailsError(type, details);
      if (problem) {
        return res.status(400).json({ error: problem });
      }
      if (!(await store.findTicketById(ticketId))) {
        return res.status(404).json({ error: "Ticket not found" });
      }

      const { id } = await store.createActivity({
        ticketId,
        actorId: req.user.id,
        type,
        details,
      });
      const entry = await store.findActivityById(id);
      return res.status(201).json({ activity: present(entry) });
    } catch (err) {
      return next(err);
    }
  });

  // READ (one)
  router.get("/:id", async (req, res, next) => {
    try {
      const id = parsePositiveInt(req.params.id);
      const entry = id ? await store.findActivityById(id) : null;
      if (!entry) {
        return res.status(404).json({ error: "Activity not found" });
      }
      if (!canView(req.user, entry)) {
        return res.status(403).json({ error: "Forbidden: you can only view activity on your own tickets" });
      }
      return res.status(200).json({ activity: present(entry) });
    } catch (err) {
      return next(err);
    }
  });

  // UPDATE: admin only.
  router.patch("/:id", requireRole("admin"), async (req, res, next) => {
    try {
      const id = parsePositiveInt(req.params.id);
      const existing = id ? await store.findActivityById(id) : null;
      if (!existing) {
        return res.status(404).json({ error: "Activity not found" });
      }

      const { type, details } = req.body || {};
      const updates = {};

      if (type !== undefined) {
        if (!ACTIVITY_TYPES.includes(type)) {
          return res.status(400).json({ error: `Invalid type. Allowed: ${ACTIVITY_TYPES.join(", ")}` });
        }
        updates.type = type;
      }
      if (details !== undefined) {
        updates.details = details;
      }
      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ error: "No valid fields provided for update" });
      }

      const problem = detailsError(updates.type ?? existing.type, updates.details ?? existing.details);
      if (problem) {
        return res.status(400).json({ error: problem });
      }

      const entry = await store.updateActivity(id, updates);
      return res.status(200).json({ activity: present(entry) });
    } catch (err) {
      return next(err);
    }
  });

  // DELETE: admin only.
  router.delete("/:id", requireRole("admin"), async (req, res, next) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id || !(await store.deleteActivity(id))) {
        return res.status(404).json({ error: "Activity not found" });
      }
      return res.status(200).json({ message: "Activity deleted" });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = { createActivityRouter };
