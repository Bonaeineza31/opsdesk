export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';
export type Priority = 'low' | 'medium' | 'high' | 'critical';

export interface Ticket {
  id: string;
  title: string;
  description: string;
  department: string;
  priority: Priority;
  status: TicketStatus;
  createdBy: string;
  assignee: string | null;
  createdAt: string;
}

function sampleDate(daysAgo: number, hour: number): string {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
}

export const initialTickets: Ticket[] = [
  {
    id: 'OPS-2481',
    title: 'Unable to connect to office Wi-Fi',
    description: 'The connection drops every few minutes in the west wing.',
    department: 'Operations',
    priority: 'high',
    status: 'in_progress',
    createdBy: 'Jordan Lee',
    assignee: 'Maya Chen',
    createdAt: sampleDate(0, 9),
  },
  {
    id: 'OPS-2480',
    title: 'Access to monthly reports',
    description: 'Please restore access to the shared monthly reports folder.',
    department: 'Finance',
    priority: 'medium',
    status: 'open',
    createdBy: 'Alex Morgan',
    assignee: null,
    createdAt: sampleDate(0, 8),
  },
  {
    id: 'OPS-2479',
    title: 'Laptop battery replacement',
    description: 'The battery no longer holds a charge for more than an hour.',
    department: 'Customer Support',
    priority: 'low',
    status: 'resolved',
    createdBy: 'Taylor Kim',
    assignee: 'Noah Patel',
    createdAt: sampleDate(1, 16),
  },
  {
    id: 'OPS-2478',
    title: 'Printer not responding',
    description: 'The third-floor printer is not appearing on the network.',
    department: 'HR',
    priority: 'medium',
    status: 'open',
    createdBy: 'Sam Rivera',
    assignee: null,
    createdAt: sampleDate(1, 14),
  },
  {
    id: 'OPS-2477',
    title: 'New starter account setup',
    description: 'Account and standard software setup for a new team member.',
    department: 'Fleet',
    priority: 'high',
    status: 'in_progress',
    createdBy: 'Jamie Park',
    assignee: 'Maya Chen',
    createdAt: sampleDate(2, 11),
  },
  {
    id: 'OPS-2476',
    title: 'Email signature update',
    description: 'Update the signature template with the current team details.',
    department: 'IT',
    priority: 'low',
    status: 'closed',
    createdBy: 'Robin Ellis',
    assignee: 'Noah Patel',
    createdAt: sampleDate(4, 10),
  },
];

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
