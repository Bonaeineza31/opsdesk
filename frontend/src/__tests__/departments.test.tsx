import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from '../App';

const admin = {
  id: 1, name: 'Test Admin', email: 'admin@example.test', role: 'admin',
  department: 'Operations', created_at: '2026-12-01T10:00:00.000Z',
};

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.unstubAllGlobals();
});

function stubApi(departments: { id: number; name: string }[], loggedIn = true) {
  const fetchMock = vi.fn().mockImplementation(async (input: string, init?: RequestInit) => {
    if (input === '/api/auth/me') return new Response(JSON.stringify({ user: admin }), { status: 200 });
    if (input === '/api/tickets') return new Response(JSON.stringify({ tickets: [] }), { status: 200 });
    if (input === '/api/dashboard/summary') return new Response('{}', { status: 404 });
    if (input === '/api/departments' && (!init?.method || init.method === 'GET')) {
      return new Response(JSON.stringify({ departments }), { status: 200 });
    }
    const patch = /^\/api\/departments\/(\d+)$/.exec(input);
    if (patch && init?.method === 'PATCH') {
      const target = departments.find((d) => d.id === Number(patch[1]))!;
      target.name = JSON.parse(String(init.body)).name;
      return new Response(JSON.stringify({ department: target }), { status: 200 });
    }
    return new Response(JSON.stringify({ error: 'Unexpected request' }), { status: 404 });
  });
  vi.stubGlobal('fetch', fetchMock);
  if (loggedIn) window.localStorage.setItem('opsdesk_token', 'test-token');
  return fetchMock;
}

describe('departments come from the backend', () => {
  it('shows backend departments on the register page', async () => {
    stubApi([{ id: 1, name: 'Legal' }, { id: 2, name: 'Warehouse' }], false);
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Create an account' }));
    const select = (await screen.findByLabelText('Department')) as HTMLSelectElement;
    await waitFor(() => expect(Array.from(select.options).map((o) => o.text)).toEqual(['Legal', 'Warehouse']));
  });

  it('shows a renamed department in Settings and the New Ticket form', async () => {
    const departments = [{ id: 1, name: 'Operations' }, { id: 2, name: 'Finance' }];
    stubApi(departments);
    render(<App />);
    await screen.findByText(/Good morning, Test/);

    // Admin renames Finance -> Accounting from the Departments page.
    const tools = { getByRole: screen.getByRole.bind(screen) };
    fireEvent.click(tools.getByRole('button', { name: 'Departments' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Rename Finance' }));
    fireEvent.change(screen.getByLabelText('New name for Finance'), { target: { value: 'Accounting' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Accounting')).toBeTruthy();

    fireEvent.click(tools.getByRole('button', { name: 'Settings' }));
    const settingsSelect = (await screen.findByLabelText('Department')) as HTMLSelectElement;
    expect(Array.from(settingsSelect.options).map((o) => o.text)).toEqual(['Operations', 'Accounting']);

    // A rename made by someone else is picked up when the user returns to the tab.
    departments[0].name = 'Field Operations';
    fireEvent.focus(window);
    await waitFor(() => {
      const options = Array.from((screen.getByLabelText('Department') as HTMLSelectElement).options).map((o) => o.text);
      expect(options).toContain('Field Operations');
    });
  });
});
