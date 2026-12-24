import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AppRouter } from '../src/router';

describe('smoke', () => {
  it('renders Route Select at /', async () => {
    window.history.pushState({}, '', '/');
    render(<AppRouter />);
    expect((await screen.findAllByText(/Route Select/)).length).toBeGreaterThan(0);
  });
});
