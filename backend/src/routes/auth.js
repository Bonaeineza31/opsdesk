const express = require("express");
const jwt = require("jsonwebtoken");
const { hashPassword, verifyPassword, sanitizeUser } = require("../utils/password");
const { isNonEmptyString, isValidEmail, normalizeEmail } = require("../utils/validation");

function createAuthRouter({ store, config, authenticate }) {
  const router = express.Router();

  router.post("/register", async (req, res, next) => {
    try {
      const { name, email, password, department } = req.body || {};

      if (!isNonEmptyString(name)) {
        return res.status(400).json({ error: "Name is required" });
      }
      if (!isValidEmail(email)) {
        return res.status(400).json({ error: "A valid email is required" });
      }
      if (typeof password !== "string" || password.length < 6) {
        return res.status(400).json({ error: "Password must be at least 6 characters" });
      }
      if (!isNonEmptyString(department)) {
        return res.status(400).json({ error: "Department is required" });
      }

      const normalizedEmail = normalizeEmail(email);
      const existing = await store.findUserByEmail(normalizedEmail);
      if (existing) {
        return res.status(409).json({ error: "Email is already registered" });
      }

      const passwordHash = await hashPassword(password);
      // Self-registration always creates an employee account regardless of request body.
      const user = await store.createUser({
        name: name.trim(),
        email: normalizedEmail,
        passwordHash,
        role: "employee",
        department: department.trim(),
      });

      return res.status(201).json({ user });
    } catch (err) {
      if (err && err.code === "23505") {
        return res.status(409).json({ error: "Email is already registered" });
      }
      return next(err);
    }
  });

  router.post("/login", async (req, res, next) => {
    try {
      const { email, password } = req.body || {};

      if (!isValidEmail(email) || typeof password !== "string" || password.length === 0) {
        return res.status(401).json({ error: "Invalid email or password" });
      }

      const normalizedEmail = normalizeEmail(email);
      const userRecord = await store.findUserByEmail(normalizedEmail);
      if (!userRecord) {
        return res.status(401).json({ error: "Invalid email or password" });
      }

      const passwordMatches = await verifyPassword(password, userRecord.password_hash);
      if (!passwordMatches) {
        return res.status(401).json({ error: "Invalid email or password" });
      }

      const user = sanitizeUser(userRecord);
      const token = jwt.sign(
        { sub: user.id, role: user.role },
        config.jwtSecret,
        { expiresIn: config.jwtExpiresIn }
      );

      return res.status(200).json({ token, user });
    } catch (err) {
      return next(err);
    }
  });

  router.get("/me", authenticate, (req, res) => {
    return res.status(200).json({ user: req.user });
  });

  return router;
}

module.exports = { createAuthRouter };
