export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';
export type Priority = 'low' | 'medium' | 'high' | 'critical';
export type PriorityFilter = 'all' | Priority;

/** Ticket as the UI uses it. */
export interface Ticket {
  id: string;
  recordId?: number | string;
  createdById?: number | string;
  /** Id of the support user the ticket is assigned to, if any. */
  assigneeId?: number | string | null;
  title: string;
  description: string;
  department: string;
  priority: Priority;
  status: TicketStatus;
  createdBy: string;
  assignee: string | null;
  createdAt: string;
  updatedAt?: string;
}

/** Ticket exactly as the API returns it. */
export interface ApiTicket {
  id: number | string;
  title: string;
  description: string;
  department: string;
  priority: Priority;
  status: TicketStatus;
  created_by: number | string;
  assigned_to: number | string | null;
  created_at: string;
  updated_at?: string;
}

/** One comment on a ticket, as the API returns it. */
export interface TicketComment {
  id: number | string;
  ticket_id: number | string;
  author_id: number | string | null;
  author_name: string | null;
  author_role: 'employee' | 'support_staff' | 'admin' | null;
  body: string;
  created_at: string;
}

export interface TicketInput {
  title: string;
  description: string;
  department: string;
  priority: Priority;
  /** Support staff and admins can give a new request to someone straight away. */
  assigned_to?: number | string;
}

export type TicketUpdate = Partial<TicketInput & { status: TicketStatus }>;

export type StatusFilter = 'all' | TicketStatus;

export interface TicketActivity {
  ticket: Ticket;
  kind: 'created' | 'updated';
  date: string;
}
