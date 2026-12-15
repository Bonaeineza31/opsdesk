import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from '../App';

const employee = { id: 42, name: 'Test Employee', email: 'e@example.test', role: 'employee', department: 'IT' };

function signedInApi() {
  window.localStorage.setItem('opsdesk_token', 'test-token');
  vi.stubGlobal('fetch', vi.fn().mockImplementation(async (input: string) => {
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
    if (input === '/api/auth/me') return json({ user: employee });
    if (input === '/api/tickets') return json({ tickets: [] });
    if (input === '/api/users/assignees') return json({ users: [{ id: employee.id, name: employee.name, role: employee.role, department: employee.department }] });
    if (input === '/api/departments') return json({ departments: [{ id: 1, name: 'IT' }] });
    return json({ error: 'Unexpected request' }, 404);
  }));
}

const pause = (ms = 60) => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.unstubAllGlobals();
});

describe('browser history', () => {
  it('gives every page its own URL and Back returns to the previous page', async () => {
    signedInApi();
    render(<App />);
    await screen.findByText(/Good morning, Test/);

    fireEvent.click(within(screen.getByRole('navigation', { name: 'Tools' })).getByRole('button', { name: 'Settings' }));
    await screen.findByRole('heading', { name: 'Settings' });
    expect(window.location.pathname).toBe('/settings');

    window.history.back();
    // jsdom applies history changes asynchronously, which can be slow when the whole suite runs.
    await screen.findByText(/Good morning, Test/, undefined, { timeout: 5000 });
    expect(window.location.pathname).toBe('/');
  });

  it('keeps a signed-in user inside the app when Back is pressed on the first page', async () => {
    signedInApi();
    render(<App />);
    await screen.findByText(/Good morning, Test/);

    window.history.back();
    await pause();

    expect(screen.getByText(/Good morning, Test/)).toBeTruthy();
    expect(window.location.pathname).toBe('/');
  });

  it('does not show protected pages after signing out and pressing Back', async () => {
    signedInApi();
    render(<App />);
    await screen.findByText(/Good morning, Test/);

    fireEvent.click(within(screen.getByRole('navigation', { name: 'Tools' })).getByRole('button', { name: 'Activity' }));
    await screen.findByRole('heading', { name: 'Activity' });

    fireEvent.click(screen.getByRole('button', { name: 'Sign out of OpsDesk' }));
    await screen.findByText('Welcome back');
    expect(window.localStorage.getItem('opsdesk_token')).toBeNull();

    window.history.back();
    await pause();

    expect(screen.getByText('Welcome back')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Activity' })).toBeNull();
    await waitFor(() => expect(screen.queryByText(/Good morning/)).toBeNull());
  });
});
