import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import App from '../App';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.unstubAllGlobals();
});

describe('login lockout', () => {
  it('shows the temporary block message from the API', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async (input: string) => {
      if (input === '/api/departments') return new Response(JSON.stringify({ departments: [] }), { status: 200 });
      return new Response(
        JSON.stringify({ error: 'Too many failed login attempts. Try again in 15 minute(s).' }),
        { status: 429 },
      );
    }));
    render(<App />);
    await screen.findByText('Welcome back');
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'e@example.test' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'wrong-password' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign in/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Too many failed login attempts');
  });
});
