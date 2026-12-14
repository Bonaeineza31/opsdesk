export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';
export type Priority = 'low' | 'medium' | 'high' | 'critical';

export interface Ticket {
  id: string;
  recordId?: number | string;
  createdById?: number | string;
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

export type StatusFilter = 'all' | TicketStatus;

export function filterTickets(
  tickets: Ticket[],
  query: string,
  status: StatusFilter = 'all',
): Ticket[] {
  const normalize = (value: string) => value.toLowerCase().replace(/-/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const normalizedQuery = normalize(query);
  return tickets.filter((ticket) => {
    const matchesStatus = status === 'all' || ticket.status === status;
    const searchable = normalize(`${ticket.id} ${ticket.title} ${ticket.department} ${ticket.createdBy}`);
    return matchesStatus && (!normalizedQuery || searchable.includes(normalizedQuery));
  });
}

export function getTicketCounts(tickets: Ticket[]) {
  return tickets.reduce(
    (counts, ticket) => {
      counts[ticket.status] += 1;
      return counts;
    },
    { open: 0, in_progress: 0, resolved: 0, closed: 0 },
  );
}

export function formatDate(date: string): string {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(new Date(date));
}

export function formatTicketId(id: string): string {
  if (/^OPS-/i.test(id)) return id;
  return `OPS-${id.padStart(4, '0')}`;
}

export interface TicketActivity {
  ticket: Ticket;
  kind: 'created' | 'updated';
  date: string;
}

export function getTicketActivity(tickets: Ticket[]): TicketActivity[] {
  return tickets.map((ticket): TicketActivity => {
    const isUpdated = Boolean(
      ticket.updatedAt &&
      new Date(ticket.updatedAt).getTime() > new Date(ticket.createdAt).getTime(),
    );
    return {
      ticket,
      kind: isUpdated ? 'updated' : 'created',
      date: isUpdated && ticket.updatedAt ? ticket.updatedAt : ticket.createdAt,
    };
  }).sort((left, right) => new Date(right.date).getTime() - new Date(left.date).getTime());
}

export function getWeeklyTicketActivity(tickets: Ticket[], today = new Date()) {
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (6 - index));
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    return { key, label: new Intl.DateTimeFormat('en', { month: 'short', day: '2-digit' }).format(date), created: 0, resolved: 0 };
  });
  const byDay = new Map(days.map((day) => [day.key, day]));
  const keyFor = (value: string) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  };

  for (const ticket of tickets) {
    const createdDay = byDay.get(keyFor(ticket.createdAt));
    if (createdDay) createdDay.created += 1;
    if (ticket.status === 'resolved' || ticket.status === 'closed') {
      const resolvedDay = byDay.get(keyFor(ticket.updatedAt ?? ticket.createdAt));
      if (resolvedDay) resolvedDay.resolved += 1;
    }
  }

  return days;
}
