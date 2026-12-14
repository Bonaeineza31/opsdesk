const express = require("express");
const { ROLES } = require("../config/constants");
const { validateDepartment } = require("../utils/departments");
const { isNonEmptyString, parsePositiveInt } = require("../utils/validation");

function createUsersRouter({ store, authenticate, requireRole }) {
  const router = express.Router();

  router.use(authenticate);

  router.get("/", requireRole("support_staff", "admin"), async (_req, res, next) => {
    try {
      const users = await store.listUsers();
      return res.status(200).json({ users });
    } catch (err) {
      return next(err);
    }
  });

  router.patch("/me", async (req, res, next) => {
    try {
      const { name, department } = req.body || {};
      if (!isNonEmptyString(name)) {
        return res.status(400).json({ error: "Name is required" });
      }
      const departmentCheck = await validateDepartment(store, department);
      if (departmentCheck.error) {
        return res.status(400).json({ error: departmentCheck.error });
      }

      const user = await store.updateUserProfile(req.user.id, {
        name: name.trim(),
        department: departmentCheck.department.name,
      });
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      return res.status(200).json({ user });
    } catch (err) {
      return next(err);
    }
  });

  router.patch("/:id/role", requireRole("admin"), async (req, res, next) => {
    try {
      const userId = parsePositiveInt(req.params.id);
      if (!userId) {
        return res.status(404).json({ error: "User not found" });
      }

      const { role } = req.body || {};
      if (!ROLES.includes(role)) {
        return res.status(400).json({
          error: `Invalid role. Allowed: ${ROLES.join(", ")}`,
        });
      }

      const user = await store.updateUserRole(userId, role);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      return res.status(200).json({ user });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = { createUsersRouter };
