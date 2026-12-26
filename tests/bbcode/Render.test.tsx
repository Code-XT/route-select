import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { BBCode } from '../../src/bbcode/Render';

function renderBb(source: string) {
  return render(
    <MemoryRouter>
      <BBCode source={source} />
    </MemoryRouter>,
  );
}

describe('BBCode renderer', () => {
  it('renders internal entity links as router links', () => {
    renderBb('[url=/c123]Haru[/url]');
    const link = screen.getByRole('link', { name: 'Haru' });
    expect(link).toHaveAttribute('href', '/c/123');
  });

  it('renders bare vndbids as links', () => {
    renderBb('see v17 and v4.4');
    expect(screen.getByRole('link', { name: 'v17' })).toHaveAttribute('href', '/v/17');
    expect(screen.getByRole('link', { name: 'v4.4' })).toHaveAttribute('href', '/v/4.4');
  });

  it('renders script tags as text without creating a script element', () => {
    const { container } = renderBb('<script>alert(1)</script>');
    expect(container.textContent).toContain('<script>alert(1)</script>');
    expect(container.querySelector('script')).toBeNull();
  });

  it('renders unsafe javascript urls as plain text without an anchor', () => {
    const { container } = renderBb('[url=javascript:alert(1)]x[/url]');
    expect(container.querySelector('a')).toBeNull();
    expect(container.textContent).toContain('x');
  });

  it('rejects protocol-relative urls', () => {
    const { container } = renderBb('[url=//evil.example]nope[/url]');
    expect(container.querySelector('a')).toBeNull();
    expect(container.textContent).toContain('nope');
  });

  it('external links open in a new tab safely', () => {
    renderBb('[url=https://example.com]ex[/url]');
    const link = screen.getByRole('link', { name: 'ex' });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
    expect(link.getAttribute('rel')).toContain('noreferrer');
    expect(link.getAttribute('rel')).toContain('nofollow');
  });

  it('hides spoilers until clicked', () => {
    renderBb('[spoiler]secret twist[/spoiler]');
    expect(screen.queryByText('secret twist')).toBeNull();
    const btn = screen.getByRole('button');
    expect(btn).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(btn);
    expect(screen.getByText('secret twist')).toBeInTheDocument();
    expect(btn).toHaveAttribute('aria-expanded', 'true');
  });

  it('renders code blocks', () => {
    const { container } = renderBb('[code]x < y[/code]');
    expect(container.querySelector('pre code')?.textContent).toBe('x < y');
  });
});
