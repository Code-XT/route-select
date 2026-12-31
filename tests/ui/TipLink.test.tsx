import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TipLink } from '../../src/ui/TipLink';

describe('TipLink', () => {
  it('stays hidden until there is a real address', () => {
    const { container } = render(<TipLink url="">Leave a tip</TipLink>);
    expect(container).toBeEmptyDOMElement();
  });

  it('opens the tip page in a new tab', () => {
    render(<TipLink url="https://tips.test/me">Leave a tip</TipLink>);
    const link = screen.getByRole('link', { name: 'Leave a tip' });
    expect(link).toHaveAttribute('href', 'https://tips.test/me');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });
});
