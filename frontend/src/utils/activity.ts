import type { ActivityEntry, ActivityType, Ticket } from '../models';
import { getTicketActivity } from './tickets';

export const ACTIVITY_LABELS: Record<ActivityType, string> = {
  ticket_created: 'Ticket created',
  ticket_updated: 'Ticket updated',
  status_changed: 'Status changed',
  ticket_assigned: 'Ticket assigned',
  note: 'Note',
  comment_added: 'Comment added',
};

const FIELD_LABELS: Record<string, string> = {
  title: 'title',
  description: 'description',
  department: 'department',
  priority: 'priority',
  status: 'status',
};

const pretty = (value: unknown) => String(value ?? '—').replace(/_/g, ' ');

/** A one-line, human-readable description of what the entry recorded. */
export function describeActivity(entry: ActivityEntry): string {
  const details = entry.details ?? {};
  switch (entry.type) {
    case 'note':
      return typeof details.message === 'string' ? details.message : '';
    case 'comment_added':
      return typeof details.excerpt === 'string' ? details.excerpt : 'New comment';
    case 'ticket_assigned':
      return typeof details.assignee_name === 'string' ? `Assigned to ${details.assignee_name}` : 'Assigned';
    case 'ticket_updated':
    case 'status_changed': {
      const changes = (details.changes ?? {}) as Record<string, { from?: unknown; to?: unknown }>;
      return Object.entries(changes)
        .filter(([field]) => field !== 'description')
        .map(([field, change]) => `${FIELD_LABELS[field] ?? field}: ${pretty(change.from)} → ${pretty(change.to)}`)
        .join(' · ');
    }
    default:
      return '';
  }
}

/** Fallback used when the activity API is unavailable: build entries from the tickets we already have. */
export function activityFromTickets(tickets: Ticket[]): ActivityEntry[] {
  return getTicketActivity(tickets).map(({ ticket, kind, date }) => ({
    id: `${ticket.id}-${kind}`,
    ticket_id: ticket.recordId ?? ticket.id,
    ticket_title: ticket.title,
    actor_id: null,
    actor_name: null,
    type: kind === 'created' ? 'ticket_created' : 'ticket_updated',
    details: {},
    created_at: date,
  }));
}
