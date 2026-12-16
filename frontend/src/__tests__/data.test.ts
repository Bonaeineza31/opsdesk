import { describe, expect, it } from 'vitest';
import { filterTickets, getTicketActivity, getTicketCounts, getWeeklyTicketActivity } from '../utils';
import type { Ticket } from '../models';

const tickets: Ticket[] = [
  {
    id: 'OPS-1',
    title: 'Office Wi-Fi issue',
    description: 'A test issue.',
    department: 'Operations',
    priority: 'high',
    status: 'in_progress',
    createdBy: 'Test User',
    assignee: 'Test Support',
    createdAt: '2026-12-10T09:00:00.000Z',
  },
  {
    id: 'OPS-2',
    title: 'Report access',
    description: 'Another test issue.',
    department: 'Finance',
    priority: 'medium',
    status: 'open',
    createdBy: 'Test User',
    assignee: null,
    createdAt: '2026-12-10T08:00:00.000Z',
  },
  {
    id: 'OPS-3',
    title: 'Battery replacement',
    description: 'A resolved test issue.',
    department: 'Customer Support',
    priority: 'low',
    status: 'resolved',
    createdBy: 'Test User',
    assignee: 'Test Support',
    createdAt: '2026-12-09T16:00:00.000Z',
  },
  {
    id: 'OPS-4',
    title: 'Printer issue',
    description: 'A test issue.',
    department: 'HR',
    priority: 'medium',
    status: 'open',
    createdBy: 'Test User',
    assignee: null,
    createdAt: '2026-12-09T14:00:00.000Z',
  },
  {
    id: 'OPS-5',
    title: 'Account setup',
    description: 'A test issue.',
    department: 'Fleet',
    priority: 'high',
    status: 'in_progress',
    createdBy: 'Test User',
    assignee: 'Test Support',
    createdAt: '2026-12-08T11:00:00.000Z',
  },
  {
    id: 'OPS-6',
    title: 'Email signature',
    description: 'A closed test issue.',
    department: 'IT',
    priority: 'low',
    status: 'closed',
    createdBy: 'Test User',
    assignee: 'Test Support',
    createdAt: '2026-12-06T10:00:00.000Z',
  },
];

describe('ticket helpers', () => {
  it('filters tickets by a case-insensitive query and status together', () => {
    const result = filterTickets(tickets, '  WIFI ', 'in_progress');

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('OPS-1');
  });

  it('combines status, priority, department, and searchable ticket fields', () => {
    expect(filterTickets(tickets, '', 'all', 'high', 'operations').map((ticket) => ticket.id)).toEqual(['OPS-1']);
    expect(filterTickets(tickets, 'resolved test issue')).toHaveLength(1);
    expect(filterTickets(tickets, '', 'closed').map((ticket) => ticket.id)).toEqual(['OPS-6']);
  });

  it('finds tickets when search terms are in a different order or appear in assignee details', () => {
    expect(filterTickets(tickets, 'wifi office').map((ticket) => ticket.id)).toEqual(['OPS-1']);
    expect(filterTickets(tickets, 'test support').map((ticket) => ticket.id)).toEqual(['OPS-1', 'OPS-3', 'OPS-5', 'OPS-6']);
  });

  it('counts each ticket status, including empty statuses', () => {
    expect(getTicketCounts(tickets)).toEqual({
      open: 2,
      in_progress: 2,
      resolved: 1,
      closed: 1,
    });
  });

  it('orders recent ticket activity and marks updated tickets', () => {
    const result = getTicketActivity([
      { ...tickets[0], createdAt: '2026-12-10T09:00:00.000Z' },
      {
        ...tickets[1],
        createdAt: '2026-12-10T08:00:00.000Z',
        updatedAt: '2026-12-10T10:00:00.000Z',
      },
    ]);

    expect(result.map(({ ticket, kind }) => [ticket.id, kind])).toEqual([
      ['OPS-2', 'updated'],
      ['OPS-1', 'created'],
    ]);
  });

  it('builds a seven-day activity series from ticket create and resolution dates', () => {
    const today = new Date(2026, 11, 10);
    const createdToday = new Date(2026, 11, 10, 10).toISOString();
    const resolvedYesterday = new Date(2026, 11, 9, 10).toISOString();
    const result = getWeeklyTicketActivity([
      { ...tickets[0], createdAt: createdToday, status: 'open' },
      { ...tickets[1], createdAt: createdToday, updatedAt: resolvedYesterday, status: 'resolved' },
    ], today);

    expect(result).toHaveLength(7);
    expect(result[5]).toMatchObject({ created: 0, resolved: 1 });
    expect(result[6]).toMatchObject({ created: 2, resolved: 0 });
  });
});
