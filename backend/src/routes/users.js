const express = require("express");
const { ROLES } = require("../config/constants");
const { validateDepartment } = require("../utils/departments");
const { hashPassword } = require("../utils/password");
const {
  isNonEmptyString,
  isValidEmail,
  normalizeEmail,
  parsePositiveInt,
} = require("../utils/validation");

function createUsersRouter({ store, authenticate, requireRole }) {
  const router = express.Router();

  router.use(authenticate);

  // All signed-in users may assign requests; expose only the identity fields needed by the picker.
  router.get("/assignees", async (_req, res, next) => {
    try {
      const users = await store.listUsers();
      return res.status(200).json({
        users: users.map(({ id, name, role, department }) => ({ id, name, role, department })),
      });
    } catch (err) {
      return next(err);
    }
  });

  async function departmentError(department) {
    return (await validateDepartment(store, department)).error || null;
  }

  // Support staff and admins can see everyone (needed to resolve ticket owners/assignees).
  router.get("/", requireRole("support_staff", "admin"), async (_req, res, next) => {
    try {
      const users = await store.listUsers();
      return res.status(200).json({ users });
    } catch (err) {
      return next(err);
    }
  });

  // Admin: create a user with any role.
  router.post("/", requireRole("admin"), async (req, res, next) => {
    try {
      const { name, email, password, role, department } = req.body || {};

      if (!isNonEmptyString(name)) {
        return res.status(400).json({ error: "Name is required" });
      }
      if (!isValidEmail(email)) {
        return res.status(400).json({ error: "A valid email is required" });
      }
      if (typeof password !== "string" || password.length < 6) {
        return res.status(400).json({ error: "Password must be at least 6 characters" });
      }
      if (!ROLES.includes(role)) {
        return res.status(400).json({ error: `Invalid role. Allowed: ${ROLES.join(", ")}` });
      }
      const invalidDepartment = await departmentError(department);
      if (invalidDepartment) {
        return res.status(400).json({ error: invalidDepartment });
      }

      const normalizedEmail = normalizeEmail(email);
      if (await store.findUserByEmail(normalizedEmail)) {
        return res.status(409).json({ error: "Email is already registered" });
      }

      const user = await store.createUser({
        name: name.trim(),
        email: normalizedEmail,
        passwordHash: await hashPassword(password),
        role,
        department,
      });
      return res.status(201).json({ user });
    } catch (err) {
      if (err && err.code === "23505") {
        return res.status(409).json({ error: "Email is already registered" });
      }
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

  // Admin: read one user.
  router.get("/:id", requireRole("admin"), async (req, res, next) => {
    try {
      const userId = parsePositiveInt(req.params.id);
      const user = userId ? await store.findUserById(userId) : null;
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      return res.status(200).json({ user });
    } catch (err) {
      return next(err);
    }
  });

  // Admin: edit any user's name, email, role, department or password.
  router.patch("/:id", requireRole("admin"), async (req, res, next) => {
    try {
      const userId = parsePositiveInt(req.params.id);
      if (!userId) {
        return res.status(404).json({ error: "User not found" });
      }

      const { name, email, password, role, department } = req.body || {};
      const updates = {};

      if (name !== undefined) {
        if (!isNonEmptyString(name)) {
          return res.status(400).json({ error: "Name must be a non-empty string" });
        }
        updates.name = name.trim();
      }
      if (email !== undefined) {
        if (!isValidEmail(email)) {
          return res.status(400).json({ error: "A valid email is required" });
        }
        updates.email = normalizeEmail(email);
      }
      if (password !== undefined && password !== "") {
        if (typeof password !== "string" || password.length < 6) {
          return res.status(400).json({ error: "Password must be at least 6 characters" });
        }
        updates.passwordHash = await hashPassword(password);
      }
      if (role !== undefined) {
        if (!ROLES.includes(role)) {
          return res.status(400).json({ error: `Invalid role. Allowed: ${ROLES.join(", ")}` });
        }
        if (userId === req.user.id && role !== req.user.role) {
          return res.status(400).json({ error: "You cannot change your own role" });
        }
        updates.role = role;
      }
      if (department !== undefined) {
        const invalidDepartment = await departmentError(department);
        if (invalidDepartment) {
          return res.status(400).json({ error: invalidDepartment });
        }
        updates.department = department;
      }

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ error: "No valid fields provided for update" });
      }

      const user = await store.updateUser(userId, updates);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      return res.status(200).json({ user });
    } catch (err) {
      if (err && err.code === "23505") {
        return res.status(409).json({ error: "Email is already registered" });
      }
      return next(err);
    }
  });

  // Admin: remove a user (their tickets are removed with them).
  router.delete("/:id", requireRole("admin"), async (req, res, next) => {
    try {
      const userId = parsePositiveInt(req.params.id);
      if (!userId) {
        return res.status(404).json({ error: "User not found" });
      }
      if (userId === req.user.id) {
        return res.status(400).json({ error: "You cannot delete your own account" });
      }

      const deleted = await store.deleteUser(userId);
      if (!deleted) {
        return res.status(404).json({ error: "User not found" });
      }
      return res.status(200).json({ message: "User deleted" });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = { createUsersRouter };
