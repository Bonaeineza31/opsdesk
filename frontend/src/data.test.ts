import { describe, expect, it } from 'vitest';
import { filterTickets, getTicketCounts, getWeeklyTicketActivity, initialTickets } from './data';

describe('ticket helpers', () => {
  it('filters tickets by a case-insensitive query and status together', () => {
    const result = filterTickets(initialTickets, '  WIFI ', 'in_progress');

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('OPS-2481');
  });

  it('counts each ticket status, including empty statuses', () => {
    expect(getTicketCounts(initialTickets)).toEqual({
      open: 2,
      in_progress: 2,
      resolved: 1,
      closed: 1,
    });
  });

  it('builds a seven-day activity series from ticket create and resolution dates', () => {
    const today = new Date(2026, 11, 10);
    const createdToday = new Date(2026, 11, 10, 10).toISOString();
    const resolvedYesterday = new Date(2026, 11, 9, 10).toISOString();
    const result = getWeeklyTicketActivity([
      { ...initialTickets[0], createdAt: createdToday, status: 'open' },
      { ...initialTickets[1], createdAt: createdToday, updatedAt: resolvedYesterday, status: 'resolved' },
    ], today);

    expect(result).toHaveLength(7);
    expect(result[5]).toMatchObject({ created: 0, resolved: 1 });
    expect(result[6]).toMatchObject({ created: 2, resolved: 0 });
  });
});
