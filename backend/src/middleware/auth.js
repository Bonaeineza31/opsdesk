const jwt = require("jsonwebtoken");

function createAuthMiddleware(store, jwtSecret) {
  async function authenticate(req, res, next) {
    try {
      const authHeader = req.headers.authorization || "";
      const match = /^Bearer\s+(.+)$/i.exec(authHeader);
      if (!match) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const token = match[1].trim();
      const payload = jwt.verify(token, jwtSecret);
      const userId = payload && payload.sub;
      if (!userId) {
        return res.status(401).json({ error: "Invalid token" });
      }

      const user = await store.findUserById(userId);
      if (!user) {
        return res.status(401).json({ error: "Invalid token user" });
      }

      req.user = user;
      return next();
    } catch (_err) {
      return res.status(401).json({ error: "Invalid or expired token" });
    }
  }

  function requireRole(...allowedRoles) {
    return (req, res, next) => {
      if (!req.user) {
        return res.status(401).json({ error: "Authentication required" });
      }
      if (!allowedRoles.includes(req.user.role)) {
        return res.status(403).json({ error: "Forbidden: insufficient permissions" });
      }
      return next();
    };
  }

  return { authenticate, requireRole };
}

module.exports = { createAuthMiddleware };
