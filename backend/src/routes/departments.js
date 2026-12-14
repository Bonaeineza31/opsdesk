const express = require("express");
const { isNonEmptyString } = require("../utils/validation");

function createDepartmentsRouter({ store, authenticate, requireRole }) {
  const router = express.Router();

  // The list is public: the sign-up form needs it before anyone is signed in.
  router.get("/", async (_req, res, next) => {
    try {
      const departments = await store.listDepartments();
      return res.status(200).json({ departments });
    } catch (err) {
      return next(err);
    }
  });

  // Only admins can add departments.
  router.post("/", authenticate, requireRole("admin"), async (req, res, next) => {
    try {
      const { name } = req.body || {};
      if (!isNonEmptyString(name)) {
        return res.status(400).json({ error: "Department name is required" });
      }
      const trimmed = name.trim().replace(/\s+/g, " ");
      if (trimmed.length > 64) {
        return res.status(400).json({ error: "Department name must be 64 characters or fewer" });
      }

      await store.createDepartment(trimmed);
      const departments = await store.listDepartments();
      return res.status(201).json({ department: trimmed, departments });
    } catch (err) {
      if (err && err.code === "23505") {
        return res.status(409).json({ error: "That department already exists" });
      }
      return next(err);
    }
  });

  // Only admins can remove departments. Existing tickets and users keep their department text.
  router.delete("/:name", authenticate, requireRole("admin"), async (req, res, next) => {
    try {
      const deleted = await store.deleteDepartment(req.params.name);
      if (!deleted) {
        return res.status(404).json({ error: "Department not found" });
      }
      const departments = await store.listDepartments();
      return res.status(200).json({ departments });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = { createDepartmentsRouter };
