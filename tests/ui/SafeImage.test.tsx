import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SafeImage } from '../../src/ui/SafeImage';

describe('SafeImage', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('retries once, then falls back to the title', () => {
    const { container } = render(<SafeImage src="https://t.vndb.org/x.jpg" alt="Ever17" />);
    fireEvent.error(container.querySelector('img')!);
    expect(container.querySelector('img')).toBeNull();
    act(() => void vi.advanceTimersByTime(1500));
    expect(container.querySelector('img')).not.toBeNull();
    fireEvent.error(container.querySelector('img')!);
    act(() => void vi.advanceTimersByTime(5000));
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByRole('img', { name: 'Ever17' })).toHaveTextContent('Ever17');
  });
});
