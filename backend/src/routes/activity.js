const express = require("express");
const { ACTIVITY_TYPES } = require("../config/constants");
const { parseLimit, parsePositiveInt } = require("../utils/validation");

function createActivityRouter({ store, authenticate }) {
  const router = express.Router();

  router.use(authenticate);

  // Employees only see activity on tickets they created; staff/admin see everything.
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

      if (req.user.role === "employee") {
        filters.createdBy = req.user.id;
      }

      const activity = await store.listActivity(filters);
      return res.status(200).json({ activity });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = { createActivityRouter };
