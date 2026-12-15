import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from '../App';

const employee = {
  id: 42,
  name: 'Test Employee',
  email: 'employee@example.test',
  role: 'employee',
  department: 'Operations',
  created_at: '2026-12-01T10:00:00.000Z',
};

const ticket = {
  id: 8,
  title: 'Laptop cannot connect to Wi-Fi',
  description: 'Connection drops during calls.',
  department: 'Operations',
  priority: 'high',
  status: 'open',
  created_by: 42,
  assigned_to: null,
  created_at: '2026-12-10T09:00:00.000Z',
  updated_at: '2026-12-10T09:00:00.000Z',
};

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.unstubAllGlobals();
});

describe('dashboard tools', () => {
  it('shows recent ticket activity from the authenticated account', async () => {
    window.localStorage.setItem('opsdesk_token', 'test-token');
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async (input: string) => {
      if (input === '/api/auth/me') {
        return new Response(JSON.stringify({ user: employee }), { status: 200 });
      }
      if (input === '/api/tickets') {
        return new Response(JSON.stringify({ tickets: [ticket] }), { status: 200 });
      }
      if (input === '/api/users/assignees') {
        return new Response(JSON.stringify({ users: [{ id: 42, name: employee.name, role: employee.role, department: employee.department }] }), { status: 200 });
      }
      return new Response(JSON.stringify({ error: 'Unexpected request' }), { status: 404 });
    }));

    render(<App />);
    await screen.findByText(/Good morning, Test/);
    fireEvent.click(screen.getByRole('button', { name: 'Activity' }));

    expect(await screen.findByRole('heading', { name: 'Recent ticket activity' })).toBeTruthy();
    expect(screen.getByText('Ticket created')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Laptop cannot connect to Wi-Fi/ })).toBeTruthy();
  });

  it('saves profile changes from Settings to the authenticated API', async () => {
    window.localStorage.setItem('opsdesk_token', 'test-token');
    const fetchMock = vi.fn().mockImplementation(async (input: string, init?: RequestInit) => {
      if (input === '/api/auth/me') {
        return new Response(JSON.stringify({ user: employee }), { status: 200 });
      }
      if (input === '/api/tickets') {
        return new Response(JSON.stringify({ tickets: [ticket] }), { status: 200 });
      }
      if (input === '/api/users/assignees') {
        return new Response(JSON.stringify({ users: [{ id: 42, name: employee.name, role: employee.role, department: employee.department }] }), { status: 200 });
      }
      if (input === '/api/departments') {
        return new Response(JSON.stringify({ departments: [{ id: 1, name: 'Operations' }, { id: 2, name: 'Finance' }] }), { status: 200 });
      }
      if (input === '/api/users/me' && init?.method === 'PATCH') {
        return new Response(JSON.stringify({
          user: { ...employee, name: 'Updated Employee', department: 'Finance' },
        }), { status: 200 });
      }
      return new Response(JSON.stringify({ error: 'Unexpected request' }), { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<App />);
    await screen.findByText(/Good morning, Test/);
    fireEvent.click(
      within(screen.getByRole('navigation', { name: 'Tools' }))
        .getByRole('button', { name: 'Settings' }),
    );
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Updated Employee' } });
    fireEvent.change(screen.getByLabelText('Department'), { target: { value: 'Finance' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Your profile has been saved.');
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/users/me',
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ name: 'Updated Employee', department: 'Finance' }),
        }),
      );
    });
    expect(screen.getAllByText('Updated Employee')).toHaveLength(2);
  });

  it('shows an in-app notification for a ticket assigned to the employee', async () => {
    window.localStorage.setItem('opsdesk_token', 'test-token');
    const assignedTicket = { ...ticket, id: 9, created_by: 7, assigned_to: employee.id };
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async (input: string) => {
      if (input === '/api/auth/me') {
        return new Response(JSON.stringify({ user: employee }), { status: 200 });
      }
      if (input === '/api/tickets') {
        return new Response(JSON.stringify({ tickets: [assignedTicket] }), { status: 200 });
      }
      if (input === '/api/users/assignees') {
        return new Response(JSON.stringify({ users: [{ id: employee.id, name: employee.name, role: employee.role, department: employee.department }] }), { status: 200 });
      }
      return new Response(JSON.stringify({ error: 'Unexpected request' }), { status: 404 });
    }));

    render(<App />);
    await screen.findByText(/Good morning, Test/);
    expect(await screen.findByText(/Assigned to you · OPS-0009/)).toBeTruthy();
  });
});
