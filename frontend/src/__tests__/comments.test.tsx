import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from '../App';

const employee = { id: 1, name: 'Emma Employee', email: 'e@example.test', role: 'employee', department: 'IT' };
const ticket = {
  id: 7, title: 'VPN down', description: 'Cannot connect', department: 'IT', priority: 'high', status: 'open',
  created_by: 1, assigned_to: null, created_at: '2026-12-10T09:00:00.000Z', updated_at: '2026-12-10T09:00:00.000Z',
};

function mockApi() {
  const comments = [{
    id: 1, ticket_id: 7, author_id: 2, author_name: 'Sam Support', author_role: 'support_staff',
    body: 'Please restart the client.', created_at: '2026-12-11T10:30:00.000Z',
  }];
  const calls: { url: string; method: string; body?: string }[] = [];
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
  vi.stubGlobal('fetch', vi.fn().mockImplementation(async (input: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    calls.push({ url: input, method, body: init?.body as string | undefined });
    if (input === '/api/auth/me') return json({ user: employee });
    if (input === '/api/departments') return json({ departments: [{ id: 1, name: 'IT' }] });
    if (input === '/api/tickets') return json({ tickets: [ticket] });
    if (input === '/api/users/assignees') return json({ users: [{ id: 1, name: employee.name, role: employee.role, department: employee.department }] });
    if (input === '/api/tickets/7/activity') return json({ activity: [] });
    if (input === '/api/tickets/7/comments' && method === 'GET') return json({ comments });
    if (input === '/api/tickets/7/comments' && method === 'POST') {
      const created = {
        id: 2, ticket_id: 7, author_id: 1, author_name: 'Emma Employee', author_role: 'employee',
        body: JSON.parse(String(init?.body)).body, created_at: '2026-12-11T11:00:00.000Z',
      };
      comments.push(created);
      return json({ comment: created }, 201);
    }
    return json({ error: 'Unexpected request' }, 404);
  }));
  window.localStorage.setItem('opsdesk_token', 'test-token');
  return calls;
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.unstubAllGlobals();
});

describe('ticket comments', () => {
  it('shows stored comments with author and time, and no hard-coded support message', async () => {
    mockApi();
    render(<App />);
    await screen.findByText(/Good morning, Emma/);
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Main navigation' })).getByRole('button', { name: /^Tickets/ }));
    fireEvent.click(await within(await screen.findByRole('table')).findByText('VPN down'));

    const list = await screen.findByRole('list', { name: 'Comments' });
    expect(within(list).getByText('Sam Support')).toBeTruthy();
    expect(within(list).getByText('Support staff')).toBeTruthy();
    expect(within(list).getByText('Please restart the client.')).toBeTruthy();
    expect(list.querySelector('time')?.getAttribute('datetime')).toBe('2026-12-11T10:30:00.000Z');
    expect(screen.queryByText(/We’ll notify you as soon as there’s an update/)).toBeNull();
  });

  it('posts a comment and shows it with its author', async () => {
    const calls = mockApi();
    render(<App />);
    await screen.findByText(/Good morning, Emma/);
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Main navigation' })).getByRole('button', { name: /^Tickets/ }));
    fireEvent.click(await within(await screen.findByRole('table')).findByText('VPN down'));
    await screen.findByRole('list', { name: 'Comments' });

    const submit = screen.getByRole('button', { name: /Post comment/ });
    expect((submit as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Write a comment'), { target: { value: 'Still failing after restart' } });
    fireEvent.click(submit);

    await waitFor(() => {
      expect(calls).toContainEqual(expect.objectContaining({
        url: '/api/tickets/7/comments', method: 'POST', body: JSON.stringify({ body: 'Still failing after restart' }),
      }));
    });
    const list = await screen.findByRole('list', { name: 'Comments' });
    await waitFor(() => expect(within(list).getByText('Still failing after restart')).toBeTruthy());
    expect(within(list).getByText('Emma Employee')).toBeTruthy();
    expect((screen.getByLabelText('Write a comment') as HTMLTextAreaElement).value).toBe('');
    // The activity history is reloaded after a comment.
    await waitFor(() => expect(calls.filter((call) => call.url === '/api/tickets/7/activity').length).toBeGreaterThan(1));
  });
});
