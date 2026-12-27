import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { KanaError } from '../../src/api/kana';
import { NotFound } from '../../src/pages/NotFound';
import { RouteErrorBoundary } from '../../src/pages/RouteErrorBoundary';

function renderWithError(error: unknown) {
  function Boom(): never {
    throw error;
  }
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: <Boom />,
        errorElement: <RouteErrorBoundary />,
      },
    ],
    { initialEntries: ['/'] },
  );
  return render(<RouterProvider router={router} />);
}

describe('NotFound and RouteErrorBoundary', () => {
  it('renders VN-style NotFound page', () => {
    const router = createMemoryRouter(
      [{ path: '/', element: <NotFound /> }],
      { initialEntries: ['/'] },
    );
    render(<RouterProvider router={router} />);
    expect(screen.getByText("This route doesn't exist… yet.")).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Back to title screen/i })).toHaveAttribute('href', '/');
  });

  it('renders NotFound when a route throws KanaError 404', () => {
    renderWithError(new KanaError(404, 'missing'));
    expect(screen.getByText("This route doesn't exist… yet.")).toBeInTheDocument();
  });

  it('renders a retry Textbox for non-404 errors', () => {
    renderWithError(new KanaError(500, 'server exploded'));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('Something broke the fourth wall.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });
});
