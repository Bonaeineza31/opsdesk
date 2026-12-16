import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from '../App';
import { can } from '../policies/permissions';
import { pagesForRole } from '../routes/pages';

function makeUser(role: 'employee' | 'support_staff' | 'admin', id = 1) {
  return { id, name: `Test ${role}`, email: `${role}@example.test`, role, department: 'IT' };
}

const ownTicket = {
  id: 1, title: 'My own laptop issue', description: 'd', department: 'IT', priority: 'low',
  status: 'open', created_by: 1, assigned_to: null,
  created_at: '2026-12-10T09:00:00.000Z', updated_at: '2026-12-10T09:00:00.000Z',
};
const otherTicket = { ...ownTicket, id: 2, title: 'Colleague printer issue', created_by: 99 };

function mockApi(role: 'employee' | 'support_staff' | 'admin') {
  const user = makeUser(role);
  const calls: { url: string; method: string }[] = [];
  let departments = [{ id: 1, name: 'IT' }, { id: 2, name: 'Legal' }];
  const fetchMock = vi.fn().mockImplementation(async (input: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    calls.push({ url: input, method });
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
    if (input === '/api/auth/me') return json({ user });
    if (input === '/api/departments') return json({ departments });
    if (input === '/api/tickets') return json({ tickets: role === 'employee' ? [ownTicket] : [ownTicket, otherTicket] });
    if (input === '/api/users/assignees') {
      return json({ users: [{ id: user.id, name: user.name, role: user.role, department: user.department }] });
    }
    if (input === '/api/users' && method === 'GET') {
      return json({ users: [user, { id: 99, name: 'Colleague', email: 'c@example.test', role: 'employee', department: 'Fleet' }] });
    }
    if (input === '/api/dashboard/summary') {
      return json({ total_tickets: 2, unresolved_tickets: 2, resolved_tickets: 0, by_status: { open: 2, in_progress: 0, resolved: 0, closed: 0 }, by_priority: {}, by_department: {} });
    }
    if (input === '/api/tickets/2' && method === 'PATCH') {
      const status = JSON.parse(String(init?.body)).status;
      return json({ ticket: { ...otherTicket, status } });
    }
    if (input === '/api/tickets/2' && method === 'DELETE') return json({ message: 'Ticket deleted' });
    if (input === '/api/users/99' && method === 'DELETE') return json({ message: 'User deleted' });
    if (input === '/api/departments/2' && method === 'DELETE') {
      departments = departments.filter((d) => d.id !== 2);
      return json({ message: 'Department deleted' });
    }
    if (input === '/api/departments' && method === 'POST') return json({ department: { id: 2, name: 'Legal' } }, 201);
    return json({ error: 'Unexpected request' }, 404);
  });
  vi.stubGlobal('fetch', fetchMock);
  window.localStorage.setItem('opsdesk_token', 'test-token');
  return { fetchMock, calls };
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.unstubAllGlobals();
});

describe('role permissions', () => {
  it('limits ticket edit, delete and user management to admins', () => {
    expect(can('admin', 'ticket:edit')).toBe(true);
    expect(can('admin', 'ticket:delete')).toBe(true);
    expect(can('admin', 'user:manage')).toBe(true);
    expect(can('admin', 'department:create')).toBe(true);

    expect(can('support_staff', 'ticket:create')).toBe(true);
    expect(can('support_staff', 'ticket:viewAll')).toBe(true);
    expect(can('support_staff', 'ticket:edit')).toBe(false);
    expect(can('support_staff', 'ticket:delete')).toBe(false);
    expect(can('support_staff', 'user:manage')).toBe(false);

    expect(can('employee', 'ticket:viewAll')).toBe(false);
  });

  it('only shows the admin pages to admins', () => {
    expect(pagesForRole('admin').map((page) => page.id)).toEqual(expect.arrayContaining(['Users', 'Departments']));
    expect(pagesForRole('support_staff').map((page) => page.id)).not.toContain('Users');
    expect(pagesForRole('employee').map((page) => page.id)).not.toContain('Departments');
  });
});

describe('role-based screens', () => {
  it('lets support staff read every request but not edit or delete', async () => {
    mockApi('support_staff');
    render(<App />);
    await screen.findByText(/Good morning, Test/);

    const nav = screen.getByRole('navigation', { name: 'Main navigation' });
    expect(within(nav).getByRole('button', { name: /^(All tickets|Tickets)/ })).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Administration' })).toBeNull();

    fireEvent.click(within(nav).getByRole('button', { name: /^(All tickets|Tickets)/ }));
    const table = within(await screen.findByRole('table'));
    expect(table.getByText('Colleague printer issue')).toBeTruthy();
    expect(table.getByText('My own laptop issue')).toBeTruthy();

    fireEvent.click(table.getByText('Colleague printer issue'));
    const drawer = await screen.findByRole('dialog');
    expect(within(drawer).queryByRole('button', { name: /Edit/ })).toBeNull();
    expect(within(drawer).queryByRole('button', { name: /Delete/ })).toBeNull();
  });

  it('keeps employees to their own requests and hides admin pages', async () => {
    mockApi('employee');
    render(<App />);
    await screen.findByText(/Good morning, Test/);
    expect(screen.getByRole('button', { name: /^(All tickets|Tickets)/ })).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Administration' })).toBeNull();
    expect(screen.queryByText('Colleague printer issue')).toBeNull();
  });

  it('lets an admin delete a ticket', async () => {
    const { calls } = mockApi('admin');
    render(<App />);
    await screen.findByText(/Good morning, Test/);

    fireEvent.click(within(screen.getByRole('navigation', { name: 'Main navigation' })).getByRole('button', { name: /^(All tickets|Tickets)/ }));
    fireEvent.click(within(await screen.findByRole('table')).getByText('Colleague printer issue'));
    const drawer = await screen.findByRole('dialog');
    expect(within(drawer).getByRole('button', { name: /Edit/ })).toBeTruthy();

    fireEvent.click(within(drawer).getByRole('button', { name: /Delete/ }));
    fireEvent.click(within(drawer).getByRole('button', { name: 'Yes, delete' }));

    await waitFor(() => expect(calls).toContainEqual({ url: '/api/tickets/2', method: 'DELETE' }));
    await waitFor(() => expect(within(screen.getByRole('table')).queryByText('Colleague printer issue')).toBeNull());
  });

  it('lets an admin manage users and add departments', async () => {
    const { calls } = mockApi('admin');
    render(<App />);
    await screen.findByText(/Good morning, Test/);

    const admin = within(screen.getByRole('navigation', { name: 'Administration' }));
    fireEvent.click(admin.getByRole('button', { name: 'Users' }));
    expect(await screen.findByText('Colleague')).toBeTruthy();
    // You can't delete your own account.
    expect(screen.getByRole('button', { name: /Delete Test admin/ })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: /Delete Colleague/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm delete' }));
    await waitFor(() => expect(calls).toContainEqual({ url: '/api/users/99', method: 'DELETE' }));

    fireEvent.click(admin.getByRole('button', { name: 'Departments' }));
    fireEvent.change(await screen.findByLabelText('Department name'), { target: { value: 'Legal' } });
    fireEvent.click(screen.getByRole('button', { name: /Add department/ }));
    await waitFor(() => expect(calls).toContainEqual({ url: '/api/departments', method: 'POST' }));
  });

  it('only offers departments that admins have stored, and lets admins remove one', async () => {
    const { calls } = mockApi('admin');
    render(<App />);
    await screen.findByText(/Good morning, Test/);

    // "Legal" comes from the API list; there is no built-in list to fall back on.
    fireEvent.click(screen.getAllByRole('button', { name: /New ticket/ })[0]);
    const dialog = await screen.findByRole('dialog');
    const options = within(within(dialog).getByLabelText('Department')).getAllByRole('option').map((option) => option.textContent);
    expect(options).toEqual(['IT', 'Legal']);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close dialog' }));

    fireEvent.click(within(screen.getByRole('navigation', { name: 'Administration' })).getByRole('button', { name: 'Departments' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Legal' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(calls).toContainEqual({ url: '/api/departments/2', method: 'DELETE' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Remove Legal' })).toBeNull());
  });

  it('lets support staff resolve and reopen a request, but not employees', async () => {
    const { fetchMock } = mockApi('support_staff');
    render(<App />);
    await screen.findByText(/Good morning, Test/);
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Main navigation' })).getByRole('button', { name: /^(All tickets|Tickets)/ }));
    fireEvent.click(within(await screen.findByRole('table')).getByText('Colleague printer issue'));

    const drawer = await screen.findByRole('dialog');
    fireEvent.click(within(drawer).getByRole('button', { name: 'Mark as resolved' }));
    await within(drawer).findByRole('button', { name: 'Reopen' });
    const patch = fetchMock.mock.calls.find(([url, init]) => url === '/api/tickets/2' && init?.method === 'PATCH');
    expect(JSON.parse(String(patch?.[1]?.body))).toEqual({ status: 'resolved' });
    expect(within(drawer).getByText('Resolved')).toBeTruthy();

    fireEvent.click(within(drawer).getByRole('button', { name: 'Reopen' }));
    await within(drawer).findByRole('button', { name: 'Mark as resolved' });
  });

  it('does not offer resolving to employees', async () => {
    mockApi('employee');
    render(<App />);
    await screen.findByText(/Good morning, Test/);
    fireEvent.click(within(await screen.findByRole('table')).getByText('My own laptop issue'));
    const drawer = await screen.findByRole('dialog');
    expect(within(drawer).queryByRole('button', { name: 'Mark as resolved' })).toBeNull();
  });

  it('gives admins add, read, edit and delete in the Tickets menu', async () => {
    const { calls } = mockApi('admin');
    render(<App />);
    await screen.findByText(/Good morning, Test/);

    fireEvent.click(within(screen.getByRole('navigation', { name: 'Main navigation' })).getByRole('button', { name: /^(All tickets|Tickets)/ }));
    const table = within(await screen.findByRole('table'));
    expect(screen.getByRole('button', { name: /Add ticket/ })).toBeTruthy();
    expect(table.getByRole('button', { name: 'Edit Colleague printer issue' })).toBeTruthy();

    // Edit opens the drawer straight in the edit form.
    fireEvent.click(table.getByRole('button', { name: 'Edit Colleague printer issue' }));
    const drawer = await screen.findByRole('dialog');
    expect(within(drawer).getByRole('heading', { name: 'Edit request' })).toBeTruthy();
    fireEvent.click(within(drawer).getByRole('button', { name: 'Cancel' }));
    fireEvent.click(within(drawer).getByRole('button', { name: 'Close ticket details' }));

    // Delete straight from the row.
    fireEvent.click(table.getByRole('button', { name: 'Delete Colleague printer issue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm delete' }));
    await waitFor(() => expect(calls).toContainEqual({ url: '/api/tickets/2', method: 'DELETE' }));
    await waitFor(() => expect(within(screen.getByRole('table')).queryByText('Colleague printer issue')).toBeNull());
  });

  it('lets support staff and employees only add and read in the Tickets menu', async () => {
    for (const role of ['support_staff', 'employee'] as const) {
      mockApi(role);
      const { unmount } = render(<App />);
      await screen.findByText(/Good morning, Test/);

      fireEvent.click(within(screen.getByRole('navigation', { name: 'Main navigation' })).getByRole('button', { name: /^(All tickets|Tickets)/ }));
      const table = within(await screen.findByRole('table'));
      expect(screen.getByRole('button', { name: /Add ticket/ })).toBeTruthy();
      expect(table.getByText('My own laptop issue')).toBeTruthy();
      expect(table.queryByRole('button', { name: /^Edit / })).toBeNull();
      expect(table.queryByRole('button', { name: /^Delete / })).toBeNull();

      fireEvent.click(table.getByText('My own laptop issue'));
      expect(await screen.findByRole('dialog')).toBeTruthy();
      unmount();
      cleanup();
    }
  });
});
