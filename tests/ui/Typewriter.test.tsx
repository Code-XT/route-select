import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Typewriter } from '../../src/ui/Typewriter';
import { updateSettings } from '../../src/settings/settings';

describe('Typewriter', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('types out text and completes instantly on click', () => {
    render(<Typewriter text="Hello world" speed="normal" />);
    const el = screen.getByTitle(/finish/i);
    expect(el.textContent).toBe('');
    act(() => {
      vi.advanceTimersByTime(60);
    });
    expect(el.textContent!.length).toBeGreaterThan(0);
    expect(el.textContent).not.toBe('Hello world');
    fireEvent.click(el);
    expect(el.textContent).toBe('Hello world');
  });

  it('shows the full text immediately with textSpeed instant', () => {
    updateSettings({ textSpeed: 'instant' });
    render(<Typewriter text="Instant line" speed="normal" />);
    expect(screen.getByTitle(/finish/i).textContent).toBe('Instant line');
  });

  it('completes on Space and calls onDone', () => {
    const onDone = vi.fn();
    render(<Typewriter text="Hello" speed="slow" onDone={onDone} />);
    const el = screen.getByTitle(/finish/i);
    fireEvent.keyDown(el, { key: ' ' });
    expect(el.textContent).toBe('Hello');
    expect(onDone).toHaveBeenCalled();
  });

  it('shows full text immediately when OS prefers reduced motion', () => {
    const original = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
    try {
      render(<Typewriter text="Still line" speed="slow" />);
      expect(screen.getByTitle(/finish/i).textContent).toBe('Still line');
    } finally {
      window.matchMedia = original;
    }
  });
});
