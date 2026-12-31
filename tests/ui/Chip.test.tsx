import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Chip } from '../../src/ui/Chip';

describe('Chip', () => {
  it('reveals a spoiler on the first tap and opens it on the second', () => {
    render(
      <MemoryRouter>
        <Routes>
          <Route path="/" element={<Chip href="/g/1" spoiler>Time Travel</Chip>} />
          <Route path="/g/1" element={<p>Tag page</p>} />
        </Routes>
      </MemoryRouter>,
    );
    const chip = screen.getByRole('link');
    fireEvent.click(chip);
    expect(chip).not.toHaveAttribute('data-spoiler');
    fireEvent.click(chip);
    expect(screen.getByText('Tag page')).toBeInTheDocument();
  });
});
