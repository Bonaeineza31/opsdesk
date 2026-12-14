import type { Priority, TicketStatus } from './ticket';

export interface DashboardSummary {
  total_tickets: number;
  unresolved_tickets: number;
  resolved_tickets: number;
  by_status: Record<TicketStatus, number>;
  by_priority: Record<Priority, number>;
  by_department: Record<string, number>;
}
