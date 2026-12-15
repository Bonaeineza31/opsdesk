import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ActivityPage } from '../pages/ActivityPage';

const admin = { id: 1, name: 'Ada Admin', email: 'a@example.test', role: 'admin' as const, department: 'IT' };

let nextId = 1;
const entry = (ticket: number, title: string, type: string, details: object, at: string) => ({
  id: nextId++, ticket_id: ticket, ticket_title: title, actor_id: 2, actor_name: 'OpsDesk Support',
  type, details, created_at: at,
});
const status = (from: string, to: string) => ({ changes: { status: { from, to } } });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('activity grouping', () => {
  it('shows one card per ticket instead of one per event', async () => {
    const entries = [
      entry(2, 'Second ticket', 'status_changed', status('open', 'resolved'), '2026-12-15T07:15:00Z'),
      entry(2, 'Second ticket', 'status_changed', status('resolved', 'open'), '2026-12-15T07:03:00Z'),
      entry(2, 'Second ticket', 'status_changed', status('open', 'resolved'), '2026-12-14T12:54:00Z'),
      entry(2, 'Second ticket', 'status_changed', status('resolved', 'open'), '2026-12-14T12:54:00Z'),
      entry(2, 'Second ticket', 'status_changed', status('open', 'resolved'), '2026-12-14T12:54:00Z'),
      entry(1, 'First ticket', 'status_changed', status('open', 'resolved'), '2026-12-14T12:52:00Z'),
      entry(3, 'Third ticket', 'status_changed', status('open', 'resolved'), '2026-12-14T12:52:00Z'),
      entry(3, 'Third ticket', 'ticket_created', {}, '2026-12-14T12:46:00Z'),
      entry(2, 'Second ticket', 'ticket_created', {}, '2026-12-14T12:34:00Z'),
    ];
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ activity: entries }), { status: 200 })));
    render(<ActivityPage token="t" user={admin} tickets={[]} onSelect={() => undefined} onCreate={() => undefined} onNotice={() => undefined} />);

    const cards = await screen.findAllByRole('listitem', {}, { timeout: 2000 }).then((items) => items.filter((item) => item.classList.contains('activity-group')));
    expect(cards).toHaveLength(3);
    // The busiest ticket lists its newest three updates and can expand to all six.
    const second = cards.find((card) => within(card).queryByText('Second ticket'))!;
    expect(within(second).getByText('6 updates')).toBeTruthy();
    expect(within(second).getAllByText('Status changed')).toHaveLength(3);
    fireEvent.click(within(second).getByRole('button', { name: 'Show all 6 updates' }));
    expect(within(second).getAllByText(/Status changed|Ticket created/)).toHaveLength(6);
    expect(screen.getByText('3', { selector: '.count-pill' })).toBeTruthy();
  });
});

describe('deleting activity', () => {
  it('calls DELETE /api/activity/:id for admins and explains an outdated API', async () => {
    const { deleteActivity } = await import('../services');
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: 'Activity deleted' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'Route not found' }), { status: 404 }));
    vi.stubGlobal('fetch', fetchMock);

    await deleteActivity('admin-token', 5);
    expect(fetchMock).toHaveBeenCalledWith('/api/activity/5', expect.objectContaining({
      method: 'DELETE',
      headers: expect.objectContaining({ Authorization: 'Bearer admin-token' }),
    }));
    await expect(deleteActivity('admin-token', 6)).rejects.toThrow(/Redeploy the backend/);
  });
});
