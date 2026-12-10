const express = require("express");

function createDashboardRouter({ store, authenticate, requireRole }) {
  const router = express.Router();

  router.use(authenticate);

  router.get("/summary", requireRole("support_staff", "admin"), async (_req, res, next) => {
    try {
      const summary = await store.getDashboardSummary();
      return res.status(200).json(summary);
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = { createDashboardRouter };
