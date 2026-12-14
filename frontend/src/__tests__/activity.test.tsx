import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from '../App';

const ticket = {
  id: 5, title: 'VPN is down', description: 'd', department: 'IT', priority: 'high', status: 'open',
  created_by: 7, assigned_to: null, created_at: '2026-12-10T09:00:00.000Z', updated_at: '2026-12-10T09:00:00.000Z',
};
const baseEntries = [
  { id: 11, ticket_id: 5, ticket_title: 'VPN is down', actor_id: 2, actor_name: 'OpsDesk Support', type: 'note', details: { message: 'Called the user' }, created_at: '2026-12-11T10:00:00.000Z' },
  { id: 10, ticket_id: 5, ticket_title: 'VPN is down', actor_id: 7, actor_name: 'Eric', type: 'ticket_created', details: {}, created_at: '2026-12-10T09:00:00.000Z' },
];

function mockApi(role: 'support_staff' | 'admin') {
  const user = { id: 1, name: `Test ${role}`, email: 't@example.test', role, department: 'IT' };
  const calls: { url: string; method: string; body?: unknown }[] = [];
  vi.stubGlobal('fetch', vi.fn().mockImplementation(async (input: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    calls.push({ url: input, method, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
    if (input === '/api/auth/me') return json({ user });
    if (input === '/api/departments') return json({ departments: [{ id: 1, name: 'IT' }] });
    if (input === '/api/tickets') return json({ tickets: [ticket] });
    if (input === '/api/users') return json({ users: [user] });
    if (input === '/api/dashboard/summary') return json({ total_tickets: 1, unresolved_tickets: 1, resolved_tickets: 0, by_status: { open: 1, in_progress: 0, resolved: 0, closed: 0 }, by_priority: {}, by_department: {} });
    if (input.startsWith('/api/activity?')) return json({ activity: baseEntries });
    if (input === '/api/activity' && method === 'POST') {
      return json({ activity: { id: 12, ticket_id: 5, ticket_title: 'VPN is down', actor_id: 1, actor_name: user.name, type: 'note', details: { message: 'Second note' }, created_at: '2026-12-12T10:00:00.000Z' } }, 201);
    }
    if (input === '/api/activity/11' && method === 'PATCH') {
      return json({ activity: { ...baseEntries[0], details: { message: 'Edited text' } } });
    }
    if (input === '/api/activity/11' && method === 'DELETE') return json({ message: 'Activity deleted' });
    return json({ error: 'Unexpected request' }, 404);
  }));
  window.localStorage.setItem('opsdesk_token', 'test-token');
  return calls;
}

async function openActivity() {
  render(<App />);
  await screen.findByText(/Good morning, Test/);
  fireEvent.click(within(screen.getByRole('navigation', { name: 'Tools' })).getByRole('button', { name: 'Activity' }));
  await screen.findByText('Called the user');
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.unstubAllGlobals();
});

describe('activity log', () => {
  it('shows entries from the activity table', async () => {
    mockApi('admin');
    await openActivity();
    expect(screen.getByText('Note')).toBeTruthy();
    expect(screen.getByText('Ticket created')).toBeTruthy();
    expect(screen.getByText('by OpsDesk Support')).toBeTruthy();
  });

  it('lets an admin add, edit and delete activity', async () => {
    const calls = mockApi('admin');
    await openActivity();

    // Create
    fireEvent.click(screen.getByRole('button', { name: /Add note/ }));
    const addDialog = await screen.findByRole('dialog');
    fireEvent.change(within(addDialog).getByLabelText('Note'), { target: { value: 'Second note' } });
    fireEvent.click(within(addDialog).getByRole('button', { name: 'Add note' }));
    await screen.findByText('Second note');
    expect(calls).toContainEqual({ url: '/api/activity', method: 'POST', body: { ticket_id: '5', type: 'note', details: { message: 'Second note' } } });

    // Update
    fireEvent.click(screen.getAllByRole('button', { name: /Edit note on VPN is down/ })[1]);
    const editDialog = await screen.findByRole('dialog');
    fireEvent.change(within(editDialog).getByLabelText('Note'), { target: { value: 'Edited text' } });
    fireEvent.click(within(editDialog).getByRole('button', { name: 'Save changes' }));
    await screen.findByText('Edited text');
    expect(calls).toContainEqual({ url: '/api/activity/11', method: 'PATCH', body: { details: { message: 'Edited text' } } });

    // Delete
    fireEvent.click(screen.getAllByRole('button', { name: /Delete activity on VPN is down/ })[1]);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm delete' }));
    await waitFor(() => expect(calls).toContainEqual({ url: '/api/activity/11', method: 'DELETE', body: undefined }));
    await waitFor(() => expect(screen.queryByText('Edited text')).toBeNull());
  });

  it('lets support staff add notes but not edit or delete', async () => {
    mockApi('support_staff');
    await openActivity();
    expect(screen.getByRole('button', { name: /Add note/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Edit note on/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Delete activity on/ })).toBeNull();
  });
});
