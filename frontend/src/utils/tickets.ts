import type { PriorityFilter, StatusFilter, Ticket, TicketActivity } from '../models';

export function filterTickets(
  tickets: Ticket[],
  query: string,
  status: StatusFilter = 'all',
  priority: PriorityFilter = 'all',
  department = 'all',
): Ticket[] {
  const normalize = (value: string) => value.toLowerCase().replace(/-/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const queryTerms = normalize(query).split(/\s+/).filter(Boolean);
  return tickets.filter((ticket) => {
    const matchesStatus = status === 'all' || ticket.status === status;
    const matchesPriority = priority === 'all' || ticket.priority === priority;
    const matchesDepartment = department === 'all' || ticket.department.toLowerCase() === department.toLowerCase();
    const searchable = normalize(`${ticket.id} ${ticket.title} ${ticket.description} ${ticket.department} ${ticket.priority} ${ticket.status} ${ticket.createdBy} ${ticket.assignee ?? ''}`);
    const matchesQuery = queryTerms.every((term) => searchable.includes(term));
    return matchesStatus && matchesPriority && matchesDepartment && matchesQuery;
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
