import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { KnowledgePage } from '../pages/KnowledgePage';
import { searchGuides } from '../pages/knowledgeContent';

afterEach(cleanup);

describe('knowledge base', () => {
  it('opens a guide from its card and goes back', () => {
    render(<KnowledgePage onCreate={() => undefined} />);
    fireEvent.click(screen.getByRole('button', { name: /Set up your work devices/ }));
    expect(screen.getByRole('heading', { name: 'Set up your work devices' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Printer problems' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Back to knowledge base/ }));
    expect(screen.getAllByRole('button', { name: /Read guide/ })).toHaveLength(3);
  });

  it('filters guides by what is typed, including their content', () => {
    render(<KnowledgePage onCreate={() => undefined} />);
    fireEvent.change(screen.getByLabelText('Search knowledge base'), { target: { value: 'printer' } });
    expect(screen.getAllByRole('button', { name: /Read guide/ })).toHaveLength(1);
    expect(screen.getByText('Set up your work devices')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Search knowledge base'), { target: { value: 'zzzz' } });
    expect(screen.getByRole('status')).toHaveTextContent('No guides match');
    expect(searchGuides('')).toHaveLength(3);
  });

  it('lets people contact support from the page and from a guide', () => {
    const onCreate = vi.fn();
    render(<KnowledgePage onCreate={onCreate} />);
    fireEvent.click(screen.getByRole('button', { name: /Contact support/ }));
    fireEvent.click(screen.getByRole('button', { name: /Getting started with your account/ }));
    fireEvent.click(screen.getByRole('button', { name: /Contact support/ }));
    expect(onCreate).toHaveBeenCalledTimes(2);
  });
});
