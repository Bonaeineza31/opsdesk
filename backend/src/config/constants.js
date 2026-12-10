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

const SEED_TICKETS = [
  {
    title: "Fleet terminal #104 failing overnight sync",
    description: "Sample dummy ticket: Terminal unit at central depot stops syncing after reboot.",
    department: "Fleet",
    priority: "high",
    status: "open",
    createdByEmail: "employee@acmobility.test",
    assignedToEmail: "support@acmobility.test",
  },
  {
    title: "VPN access request for finance audit",
    description: "Sample dummy ticket: Temporary VPN credentials needed for quarterly audit.",
    department: "Finance",
    priority: "medium",
    status: "in_progress",
    createdByEmail: "employee@acmobility.test",
    assignedToEmail: "support@acmobility.test",
  },
  {
    title: "Onboarding laptop setup for HR coordinator",
    description: "Sample dummy ticket: Provision workstation, email account, and SSO access.",
    department: "HR",
    priority: "low",
    status: "resolved",
    createdByEmail: "admin@acmobility.test",
    assignedToEmail: "admin@acmobility.test",
  },
  {
    title: "Support portal slow during morning shift",
    description: "Sample dummy ticket: Agents experiencing slow page loads between 08:00 and 09:00.",
    department: "Customer Support",
    priority: "critical",
    status: "open",
    createdByEmail: "support@acmobility.test",
    assignedToEmail: null,
  },
  {
    title: "Operations floor Wi-Fi access point offline",
    description: "Sample dummy ticket: Access point AP-02 on the second floor is unreachable.",
    department: "Operations",
    priority: "high",
    status: "closed",
    createdByEmail: "employee@acmobility.test",
    assignedToEmail: "support@acmobility.test",
  },
];

module.exports = {
  DEPARTMENTS,
  PRIORITIES,
  STATUSES,
  ROLES,
  SEED_USERS,
  SEED_TICKETS,
};
