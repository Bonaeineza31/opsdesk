import { describe, expect, it } from 'vitest';
import { filterTickets, getTicketCounts, initialTickets } from './data';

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
});
