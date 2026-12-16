import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from '../App';
import { can } from '../policies/permissions';
import { pagesForRole } from '../routes/pages';

type Role = 'employee' | 'support_staff' | 'admin';

const users = {
  employee: { id: 1, name: 'Emma Employee', email: 'e@example.test', role: 'employee', department: 'IT' },
  support_staff: { id: 2, name: 'Sam Support', email: 's@example.test', role: 'support_staff', department: 'IT' },
  admin: { id: 3, name: 'Ada Admin', email: 'a@example.test', role: 'admin', department: 'IT' },
};

const base = {
  description: 'd', department: 'IT', priority: 'low', status: 'open',
  created_at: '2026-12-10T09:00:00.000Z', updated_at: '2026-12-10T09:00:00.000Z',
};

function mockApi(role: Role) {
  const user = users[role];
  const tickets = [
    { ...base, id: 1, title: 'Emma laptop', created_by: 1, assigned_to: null },
    { ...base, id: 2, title: 'Printer jam', department: 'Finance', priority: 'high', status: 'resolved', created_by: 1, assigned_to: 2 },
    { ...base, id: 3, title: 'VPN down', department: 'Fleet', priority: 'critical', status: 'closed', created_by: 9, assigned_to: 3 },
  ];
  let history: unknown[] = [];
  const calls: { url: string; method: string; body?: string }[] = [];
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
  vi.stubGlobal('fetch', vi.fn().mockImplementation(async (input: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    calls.push({ url: input, method, body: init?.body as string | undefined });
    if (input === '/api/auth/me') return json({ user });
    if (input === '/api/departments') return json({ departments: [{ id: 1, name: 'IT' }, { id: 2, name: 'Finance' }, { id: 3, name: 'Fleet' }] });
    if (input === '/api/tickets') {
      if (method === 'POST') {
        const body = JSON.parse(String(init?.body));
        const created = { ...base, id: 9, ...body, created_by: user.id, assigned_to: Number(body.assigned_to) || null };
        tickets.unshift(created);
        return json({ ticket: created }, 201);
      }
      return json({ tickets: role === 'employee' ? tickets.filter((t) => t.created_by === 1) : tickets });
    }
    if (input === '/api/users/assignees') {
      return json({ users: Object.values(users).map(({ id, name, role, department }) => ({ id, name, role, department })) });
    }
    if (input === '/api/users') return json({ users: Object.values(users) });
    if (input === '/api/tickets' && method === 'POST') {
      const created = { ...base, id: 9, ...JSON.parse(String(init?.body)), created_by: user.id, assigned_to: Number(JSON.parse(String(init?.body)).assigned_to) || null };
      return json({ ticket: created }, 201);
    }
    if (input === '/api/dashboard/summary') return json({ total_tickets: 3, unresolved_tickets: 3, resolved_tickets: 0, by_status: {}, by_priority: {}, by_department: {} });
    const activity = /^\/api\/tickets\/(\d+)\/activity$/.exec(input);
    if (activity) return json({ activity: history });
    const assign = /^\/api\/tickets\/(\d+)\/assign$/.exec(input);
    if (assign && method === 'PATCH') {
      const ticket = tickets.find((t) => t.id === Number(assign[1]))!;
      ticket.assigned_to = JSON.parse(String(init?.body)).assigned_to;
      return json({ ticket });
    }
    const patch = /^\/api\/tickets\/(\d+)$/.exec(input);
    if (patch && method === 'PATCH') {
      const ticket = tickets.find((t) => t.id === Number(patch[1]))!;
      Object.assign(ticket, JSON.parse(String(init?.body)));
      return json({ ticket });
    }
    const del = /^\/api\/tickets\/(\d+)$/.exec(input);
    if (del && method === 'DELETE') return json({ message: 'Ticket deleted' });
    return json({ error: 'Unexpected request' }, 404);
  }));
  window.localStorage.setItem('opsdesk_token', 'test-token');
  return { calls, tickets, setHistory: (entries: unknown[]) => { history = entries; } };
}

const inTable = async () => within(await screen.findByRole('table'));
const mainNav = () => within(screen.getByRole('navigation', { name: 'Main navigation' }));

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
});

describe('ticket management for support staff', () => {
  it('only support staff and admins get All tickets and assigning', () => {
    for (const role of ['support_staff', 'admin'] as const) {
      const ids = pagesForRole(role).map((page) => page.id);
      expect(ids).toContain('All tickets');
      expect(ids).not.toContain('Tickets');
      expect(can(role, 'ticket:assign')).toBe(true);
    }
    // There is no separate 'Assigned to me' menu item for anyone.
    for (const role of ['employee', 'support_staff', 'admin'] as const) {
      expect(pagesForRole(role).map((page) => page.id as string)).not.toContain('Assigned to me');
    }
    const employeeIds = pagesForRole('employee').map((page) => page.id);
    expect(employeeIds).toContain('Tickets');
    expect(employeeIds).not.toContain('All tickets');
    expect(can('employee', 'ticket:assign')).toBe(false);
  });

  it('lists every ticket on All tickets and no longer has an Assigned to me menu', async () => {
    mockApi('support_staff');
    render(<App />);
    await screen.findByText(/Good morning, Sam/);

    fireEvent.click(mainNav().getByRole('button', { name: /^All tickets/ }));
    expect(await (await inTable()).findByText('Emma laptop')).toBeTruthy();
    expect((await inTable()).getByText('Printer jam')).toBeTruthy();
    expect((await inTable()).getByText('VPN down')).toBeTruthy();

    expect(mainNav().queryByRole('button', { name: /Assigned to me/ })).toBeNull();
  });

  it('filters tickets by priority, department, and closed status, and clears filters', async () => {
    mockApi('support_staff');
    render(<App />);
    await screen.findByText(/Good morning, Sam/);
    fireEvent.click(mainNav().getByRole('button', { name: /^All tickets/ }));
    const table = await inTable();
    expect(await table.findByText('Emma laptop')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Filters/ }));
    fireEvent.change(screen.getByLabelText('Filter by priority'), { target: { value: 'critical' } });
    fireEvent.change(screen.getByLabelText('Filter by department'), { target: { value: 'Fleet' } });
    fireEvent.click(screen.getByRole('button', { name: 'Closed' }));

    expect(await table.findByText('VPN down')).toBeTruthy();
    expect(table.queryByText('Emma laptop')).toBeNull();
    expect(table.queryByText('Printer jam')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(await table.findByText('Emma laptop')).toBeTruthy();
    expect(table.getByText('Printer jam')).toBeTruthy();
    expect(table.getByText('VPN down')).toBeTruthy();
  });

  it('searches across ticket fields from the top bar and opens a matching result', async () => {
    mockApi('support_staff');
    render(<App />);
    await screen.findByText(/Good morning, Sam/);

    fireEvent.click(screen.getByRole('button', { name: 'Open ticket search' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Search tickets' }), { target: { value: 'Fleet VPN' } });

    const results = await screen.findByRole('listbox', { name: 'Ticket search results' });
    const result = within(results).getByRole('option', { name: /VPN down/ });
    fireEvent.click(result);

    expect(await screen.findByRole('dialog')).toHaveTextContent('VPN down');
    expect(screen.getByRole('textbox', { name: 'Search tickets' })).toHaveValue('');
  });

  it('lists unassigned requests at the top of All tickets and lets support pick one up or reroute it', async () => {
    const api = mockApi('support_staff');
    render(<App />);
    await screen.findByText(/Good morning, Sam/);
    fireEvent.click(mainNav().getByRole('button', { name: /^All tickets/ }));

    const queue = within(await screen.findByRole('region', { name: 'Needs an owner' }));
    // Only the unassigned, unresolved ticket is waiting for an owner.
    expect(queue.getByText('Emma laptop')).toBeTruthy();
    expect(queue.queryByText('Printer jam')).toBeNull();
    expect(queue.queryByText('VPN down')).toBeNull();

    fireEvent.change(queue.getByLabelText('Department'), { target: { value: 'Finance' } });
    fireEvent.click(queue.getByRole('button', { name: 'Move to department' }));
    await waitFor(() => expect(api.calls).toContainEqual(expect.objectContaining({
      url: '/api/tickets/1', method: 'PATCH', body: JSON.stringify({ department: 'Finance' }),
    })));

    fireEvent.click(queue.getByRole('button', { name: /Assign to me/ }));
    await waitFor(() => expect(api.calls).toContainEqual(expect.objectContaining({
      url: '/api/tickets/1/assign', method: 'PATCH', body: JSON.stringify({ assigned_to: 2 }),
    })));

    // It leaves the queue; it stays in the full list, now assigned.
    await waitFor(() => expect(screen.getByRole('region', { name: 'Needs an owner' })).toHaveTextContent('Every open request has an owner.'));
    expect((await inTable()).getByText('Emma laptop')).toBeTruthy();
  });

  it('lets support assign a ticket from the drawer', async () => {
    const api = mockApi('support_staff');
    render(<App />);
    await screen.findByText(/Good morning, Sam/);
    fireEvent.click(mainNav().getByRole('button', { name: /^All tickets/ }));
    fireEvent.click(await (await inTable()).findByText('Emma laptop'));

    const drawer = within(await screen.findByRole('dialog'));
    fireEvent.click(await drawer.findByRole('button', { name: /Assign to me/ }));
    await waitFor(() => {
      expect(api.calls).toContainEqual(expect.objectContaining({
        url: '/api/tickets/1/assign', method: 'PATCH', body: JSON.stringify({ assigned_to: 2 }),
      }));
    });
    expect(await drawer.findByText('Assignment')).toBeTruthy();
    await waitFor(() => expect(drawer.queryByRole('button', { name: /Assign to me/ })).toBeNull());
  });

  it('lets support route a ticket to another department', async () => {
    const api = mockApi('support_staff');
    render(<App />);
    await screen.findByText(/Good morning, Sam/);
    fireEvent.click(mainNav().getByRole('button', { name: /^All tickets/ }));
    fireEvent.click((await inTable()).getByText('Emma laptop'));

    const drawer = within(await screen.findByRole('dialog'));
    const move = await drawer.findByRole('button', { name: 'Move to department' });
    expect((move as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(drawer.getByLabelText('Department'), { target: { value: 'Finance' } });
    fireEvent.click(move);

    await waitFor(() => {
      expect(api.calls).toContainEqual(expect.objectContaining({
        url: '/api/tickets/1', method: 'PATCH', body: JSON.stringify({ department: 'Finance' }),
      }));
    });
    expect(api.tickets[0].department).toBe('Finance');
    await waitFor(() => expect((drawer.getByRole('button', { name: 'Move to department' }) as HTMLButtonElement).disabled).toBe(true));
  });

  it('lets support give a new ticket to another user from the New ticket form', async () => {
    const api = mockApi('support_staff');
    render(<App />);
    await screen.findByText(/Good morning, Sam/);
    fireEvent.click(screen.getAllByRole('button', { name: /New ticket|Add ticket/ })[0]);

    const dialog = await screen.findByRole('dialog');
    const assignTo = within(dialog).getByLabelText('Assign to') as HTMLSelectElement;
    expect(Array.from(assignTo.options).map((o) => o.text)).toEqual(['Leave unassigned', 'Emma Employee', 'Sam Support (me)', 'Ada Admin']);
    fireEvent.change(within(dialog).getByLabelText('Request title'), { target: { value: 'New monitor' } });
    fireEvent.change(within(dialog).getByLabelText('Description'), { target: { value: 'Needs one' } });
    fireEvent.change(assignTo, { target: { value: '3' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /Submit request/ }));

    await waitFor(() => {
      const post = api.calls.find((call) => call.url === '/api/tickets' && call.method === 'POST');
      expect(JSON.parse(post!.body!)).toMatchObject({ title: 'New monitor', assigned_to: '3' });
    });
  });

  it('lets employees assign a new request to any user', async () => {
    const api = mockApi('employee');
    render(<App />);
    await screen.findByText(/Good morning, Emma/);
    fireEvent.click(screen.getAllByRole('button', { name: /New ticket|Add ticket/ })[0]);
    const dialog = await screen.findByRole('dialog');
    const assignTo = within(dialog).getByLabelText('Assign to') as HTMLSelectElement;
    expect(Array.from(assignTo.options).map((option) => option.text)).toEqual([
      'Leave unassigned',
      'Emma Employee (me)',
      'Sam Support',
      'Ada Admin',
    ]);
    fireEvent.change(within(dialog).getByLabelText('Request title'), { target: { value: 'Shared monitor' } });
    fireEvent.change(within(dialog).getByLabelText('Description'), { target: { value: 'Please arrange a monitor.' } });
    fireEvent.change(assignTo, { target: { value: '2' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /Submit request/ }));

    await waitFor(() => {
      const post = api.calls.find((call) => call.url === '/api/tickets' && call.method === 'POST');
      expect(JSON.parse(post!.body!)).toMatchObject({ title: 'Shared monitor', assigned_to: '2' });
    });
  });

  it('only deletes a ticket after the admin confirms', async () => {
    const api = mockApi('admin');
    render(<App />);
    await screen.findByText(/Good morning, Ada/);
    fireEvent.click(mainNav().getByRole('button', { name: /^All tickets/ }));
    await (await inTable()).findByText('Emma laptop');

    fireEvent.click(screen.getByRole('button', { name: 'Delete Emma laptop' }));
    expect(api.calls.some((call) => call.method === 'DELETE')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm delete' }));
    await waitFor(() => expect(api.calls).toContainEqual(expect.objectContaining({ url: '/api/tickets/1', method: 'DELETE' })));
    await waitFor(async () => expect((await inTable()).queryByText('Emma laptop')).toBeNull());
  });

  it('keeps employees out of the staff pages and tools', async () => {
    window.history.replaceState(null, '', '/all-tickets');
    mockApi('employee');
    render(<App />);
    await screen.findByText(/Good morning, Emma/);
    expect(screen.queryByRole('heading', { name: 'All tickets' })).toBeNull();
    expect(mainNav().queryByRole('button', { name: /All tickets/ })).toBeNull();
    expect(mainNav().queryByRole('button', { name: /Assigned to me/ })).toBeNull();

    fireEvent.click(mainNav().getByRole('button', { name: /^Tickets/ }));
    fireEvent.click(await (await inTable()).findByText('Emma laptop'));
    expect(await screen.findByText('Request details')).toBeTruthy();
    expect(screen.queryByText('Assignment')).toBeNull();
    expect(screen.queryByRole('button', { name: /Delete/ })).toBeNull();
  });

  it('shows employees the history and new assignee of their ticket', async () => {
    const api = mockApi('employee');
    render(<App />);
    await screen.findByText(/Good morning, Emma/);
    fireEvent.click(mainNav().getByRole('button', { name: /^Tickets/ }));
    fireEvent.click(await (await inTable()).findByText('Emma laptop'));
    expect(await screen.findByText('No changes recorded yet.')).toBeTruthy();

    // Support staff assign the ticket and move it along; the employee's open drawer catches up.
    api.tickets[0].assigned_to = 2;
    api.tickets[0].status = 'in_progress';
    api.tickets[0].updated_at = '2026-12-11T09:00:00.000Z';
    api.setHistory([{
      id: 5, ticket_id: 1, ticket_title: 'Emma laptop', actor_id: 2, actor_name: 'Sam Support',
      type: 'ticket_assigned', details: { assignee_name: 'Sam Support' }, created_at: '2026-12-11T09:00:00.000Z',
    }]);
    fireEvent.focus(window);

    expect(await screen.findByText('Assigned to Sam Support')).toBeTruthy();
    // The status change made by support is visible too.
    expect((await screen.findAllByText('In progress')).length).toBeGreaterThan(0);
  });
});

describe('assigning from the admin edit form', () => {
  it('saves the ticket and assigns it to the chosen user', async () => {
    const api = mockApi('admin');
    render(<App />);
    await screen.findByText(/Good morning, Ada/);
    fireEvent.click(mainNav().getByRole('button', { name: /^All tickets/ }));
    await (await inTable()).findByText('Emma laptop');
    fireEvent.click(screen.getByRole('button', { name: 'Edit Emma laptop' }));

    const dialog = within(await screen.findByRole('dialog'));
    const assignTo = (await dialog.findByLabelText('Assign to')) as HTMLSelectElement;
    expect(Array.from(assignTo.options).map((o) => o.text)).toEqual(['Leave unassigned', 'Emma Employee', 'Sam Support', 'Ada Admin']);
    fireEvent.change(assignTo, { target: { value: '2' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(api.calls).toContainEqual(expect.objectContaining({
      url: '/api/tickets/1/assign', method: 'PATCH', body: JSON.stringify({ assigned_to: 2 }),
    })));
    expect(api.calls.some((c) => c.url === '/api/tickets/1' && c.method === 'PATCH')).toBe(true);
  });
});
