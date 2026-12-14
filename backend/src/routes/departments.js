const express = require("express");
const { isNonEmptyString, parsePositiveInt } = require("../utils/validation");

const MAX_NAME_LENGTH = 64;
const MAX_DESCRIPTION_LENGTH = 500;

// Returns { value } or { error }. Empty/null description clears it.
function parseDescription(raw) {
  if (raw === null) return { value: null };
  if (typeof raw !== "string") return { error: "Description must be a string" };
  const trimmed = raw.trim();
  if (trimmed.length > MAX_DESCRIPTION_LENGTH) {
    return { error: `Description must be at most ${MAX_DESCRIPTION_LENGTH} characters` };
  }
  return { value: trimmed || null };
}

function parseName(raw) {
  if (!isNonEmptyString(raw)) return { error: "Name is required" };
  const trimmed = raw.trim();
  if (trimmed.length > MAX_NAME_LENGTH) {
    return { error: `Name must be at most ${MAX_NAME_LENGTH} characters` };
  }
  return { value: trimmed };
}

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

  router.get("/:id", authenticate, async (req, res, next) => {
    try {
      const id = parsePositiveInt(req.params.id);
      const department = id ? await store.findDepartmentById(id) : null;
      if (!department) {
        return res.status(404).json({ error: "Department not found" });
      }
      return res.status(200).json({ department });
    } catch (err) {
      return next(err);
    }
  });

  router.post("/", authenticate, requireRole("admin"), async (req, res, next) => {
    try {
      const body = req.body || {};
      const name = parseName(body.name);
      if (name.error) return res.status(400).json({ error: name.error });

      let description = null;
      if (body.description !== undefined) {
        const parsed = parseDescription(body.description);
        if (parsed.error) return res.status(400).json({ error: parsed.error });
        description = parsed.value;
      }

      if (await store.findDepartmentByName(name.value)) {
        return res.status(409).json({ error: "Department already exists" });
      }

      const department = await store.createDepartment({ name: name.value, description });
      return res.status(201).json({ department });
    } catch (err) {
      if (err && err.code === "23505") {
        return res.status(409).json({ error: "Department already exists" });
      }
      return next(err);
    }
  });

  router.patch("/:id", authenticate, requireRole("admin"), async (req, res, next) => {
    try {
      const id = parsePositiveInt(req.params.id);
      const existing = id ? await store.findDepartmentById(id) : null;
      if (!existing) {
        return res.status(404).json({ error: "Department not found" });
      }

      const body = req.body || {};
      const updates = {};

      if (body.name !== undefined) {
        const name = parseName(body.name);
        if (name.error) return res.status(400).json({ error: name.error });
        updates.name = name.value;
      }
      if (body.description !== undefined) {
        const parsed = parseDescription(body.description);
        if (parsed.error) return res.status(400).json({ error: parsed.error });
        updates.description = parsed.value;
      }
      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ error: "No valid fields provided for update" });
      }

      if (updates.name && updates.name.toLowerCase() !== existing.name.toLowerCase()) {
        const clash = await store.findDepartmentByName(updates.name);
        if (clash) {
          return res.status(409).json({ error: "Department already exists" });
        }
      }

      const department = await store.updateDepartment(id, updates);
      if (!department) {
        return res.status(404).json({ error: "Department not found" });
      }
      return res.status(200).json({ department });
    } catch (err) {
      if (err && err.code === "23505") {
        return res.status(409).json({ error: "Department already exists" });
      }
      return next(err);
    }
  });

  router.delete("/:id", authenticate, requireRole("admin"), async (req, res, next) => {
    try {
      const id = parsePositiveInt(req.params.id);
      const existing = id ? await store.findDepartmentById(id) : null;
      if (!existing) {
        return res.status(404).json({ error: "Department not found" });
      }

      if (existing.ticket_count > 0 || existing.user_count > 0) {
        return res.status(409).json({
          error: `Department is in use by ${existing.ticket_count} ticket(s) and ${existing.user_count} user(s); reassign them first`,
        });
      }

      await store.deleteDepartment(id);
      return res.status(200).json({ message: "Department deleted" });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = { createDepartmentsRouter };
