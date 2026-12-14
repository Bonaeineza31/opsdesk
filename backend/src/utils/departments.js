// Resolves a department name against the departments table (case-insensitive).
// Returns { department } with the canonical record, or { error } with a client message.
async function validateDepartment(store, value) {
  if (typeof value === "string" && value.trim()) {
    const department = await store.findDepartmentByName(value.trim());
    if (department) return { department };
  }
  const all = await store.listDepartments();
  return { error: `Invalid department. Allowed: ${all.map((d) => d.name).join(", ")}` };
}

module.exports = { validateDepartment };
