const DEPARTMENTS = [
  "IT",
  "Operations",
  "Fleet",
  "Finance",
  "HR",
  "Customer Support",
];

const PRIORITIES = ["low", "medium", "high", "critical"];

const STATUSES = ["open", "in_progress", "resolved", "closed"];

const ACTIVITY_TYPES = ["ticket_created", "ticket_updated", "status_changed", "ticket_assigned", "note", "comment_added"];

const MAX_COMMENT_LENGTH = 2000;

const ROLES = ["employee", "support_staff", "admin"];

const SEED_USERS = [
  {
    name: "OpsDesk Admin",
    email: "admin@acmobility.test",
    password: "AdminPass123!",
    role: "admin",
    department: "IT",
  },
  {
    name: "OpsDesk Support",
    email: "support@acmobility.test",
    password: "SupportPass123!",
    role: "support_staff",
    department: "IT",
  },
  {
    name: "OpsDesk Employee",
    email: "employee@acmobility.test",
    password: "EmployeePass123!",
    role: "employee",
    department: "Operations",
  },
];

module.exports = {
  DEPARTMENTS,
  PRIORITIES,
  STATUSES,
  ROLES,
  ACTIVITY_TYPES,
  MAX_COMMENT_LENGTH,
  SEED_USERS,
};
