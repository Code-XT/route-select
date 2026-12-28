import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { AppShell } from '../../src/layout/AppShell';
import { recordVisit } from '../../src/history/history';

function renderShell(initialPath = '/search') {
  const router = createMemoryRouter(
    [
      {
        element: <AppShell />,
        children: [
          { path: '/', element: <h1>Home</h1> },
          {
            path: '/search',
            element: <input data-search-input aria-label="Search" />,
          },
          { path: '/list', element: <h1>List</h1> },
        ],
      },
    ],
    { initialEntries: [initialPath] },
  );
  return render(<RouterProvider router={router} />);
}

describe('AppShell', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('shows the quick menu navigation and page content', () => {
    renderShell('/');
    expect(screen.getByRole('navigation', { name: /main navigation/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'LOAD' })).toHaveAttribute('href', '/list');
    expect(screen.getByRole('heading', { name: 'Home' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveAttribute(
      'href',
      '#main',
    );
    expect(screen.getByRole('main')).toHaveFocus();
  });

  it('moves focus to the main landmark after navigation', () => {
    renderShell('/');
    fireEvent.click(screen.getByRole('link', { name: 'LOAD' }));
    expect(screen.getByRole('heading', { name: 'List' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveFocus();
  });

  it('"/" focuses the search input when one is on the page', () => {
    renderShell('/search');
    const input = screen.getByLabelText('Search');
    expect(input).not.toHaveFocus();
    fireEvent.keyDown(window, { key: '/' });
    expect(input).toHaveFocus();
  });

  it('"/" navigates to /search when no search box is on the page', async () => {
    renderShell('/');
    fireEvent.keyDown(window, { key: '/' });
    expect(await screen.findByLabelText('Search')).toBeInTheDocument();
  });

  it('LOG opens the backlog dialog with recent visits', () => {
    recordVisit({ path: '/v/17', title: 'Ever17', kind: 'vn' });
    renderShell('/');
    fireEvent.click(screen.getByRole('button', { name: 'LOG' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Ever17')).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
