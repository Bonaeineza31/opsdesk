function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function normalizeEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function isValidEmail(value) {
  if (!isNonEmptyString(value)) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function parsePositiveInt(value) {
  if (typeof value === "number") {
    return Number.isInteger(value) && value > 0 ? value : null;
  }
  if (typeof value === "string" && /^\d+$/.test(value.trim())) {
    const parsed = Number(value.trim());
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
  }
  return null;
}

// Returns default 50 when absent, a clamped int (1-200) when valid, null when invalid.
function parseLimit(value) {
  if (value === undefined) return 50;
  const parsed = parsePositiveInt(value);
  if (!parsed || parsed > 200) return null;
  return parsed;
}

module.exports = {
  parseLimit,
  isNonEmptyString,
  normalizeEmail,
  isValidEmail,
  parsePositiveInt,
};
