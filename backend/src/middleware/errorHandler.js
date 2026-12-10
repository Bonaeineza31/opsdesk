function notFoundHandler(_req, res) {
  res.status(404).json({ error: "Route not found" });
}

function errorHandler(err, _req, res, _next) {
  if (err && err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid JSON request body" });
  }

  console.error("[error]", err);
  return res.status(500).json({ error: "Internal server error" });
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
