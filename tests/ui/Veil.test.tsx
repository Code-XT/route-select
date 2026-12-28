import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Cover } from '../../src/ui/Cover';

describe('Cover / Veil', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders no img for a hide-policy image', () => {
    const { container } = render(
      <Cover
        image={{ url: 'https://example.com/x.jpg', sexual: 1.8, violence: 0 }}
        alt="explicit"
      />,
    );
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText(/image veiled/i)).toBeInTheDocument();
  });

  it('renders a blurred img with a reveal button for blur-policy images', () => {
    const { container } = render(
      <Cover
        image={{ url: 'https://example.com/x.jpg', sexual: 0.8, violence: 0 }}
        alt="suggestive"
      />,
    );
    const img = container.querySelector('img');
    expect(img).not.toBeNull();
    expect(img).toHaveAttribute('data-blurred', 'true');
    fireEvent.click(screen.getByRole('button', { name: /reveal image: suggestive/i }));
    expect(container.querySelector('img')).not.toHaveAttribute('data-blurred');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows safe images directly', () => {
    render(
      <Cover
        image={{ url: 'https://example.com/x.jpg', sexual: 0, violence: 0 }}
        alt="safe"
      />,
    );
    const img = screen.getByRole('img', { name: 'safe' });
    expect(img).toHaveAttribute('src', 'https://example.com/x.jpg');
  });
});
