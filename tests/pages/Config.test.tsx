import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('../../src/session/SessionProvider', () => ({ useSession: vi.fn() }));

import { useSession } from '../../src/session/SessionProvider';
import { Config } from '../../src/pages/Config';
import { DEFAULT_SETTINGS, getSettings } from '../../src/settings/settings';
import type { SessionContextValue } from '../../src/session/SessionProvider';

const mockSession = vi.mocked(useSession);

function baseSession(overrides: Partial<SessionContextValue> = {}): SessionContextValue {
  return {
    status: 'anonymous',
    token: null,
    user: null,
    canRead: false,
    canWrite: false,
    connect: vi.fn(),
    disconnect: vi.fn(),
    ...overrides,
  };
}

describe('Config page', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    mockSession.mockReset();
  });

  it('connects a token and shows username and permission chips', async () => {
    const connect = vi.fn().mockResolvedValue({
      status: 'ready',
      token: 'tok123',
      user: { id: 'u1', username: 'reader', permissions: ['listread', 'listwrite'] },
      canRead: true,
      canWrite: true,
    });
    mockSession.mockReturnValue(baseSession({ connect }));

    render(<Config />);
    const input = screen.getByLabelText('VNDB API token');
    expect(input).toHaveAttribute('type', 'password');
    fireEvent.change(input, { target: { value: 'tok123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Connect' }));

    await waitFor(() => expect(connect).toHaveBeenCalledWith('tok123'));
    expect(await screen.findByText('reader')).toBeInTheDocument();
    expect(screen.getByText('listread', { selector: '.chip' })).toBeInTheDocument();
    expect(screen.getByText('listwrite', { selector: '.chip' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
  });

  it('shows an error when VNDB rejects the token', async () => {
    const connect = vi.fn().mockResolvedValue({
      status: 'invalid',
      token: null,
      user: null,
      canRead: false,
      canWrite: false,
    });
    mockSession.mockReturnValue(baseSession({ connect }));

    render(<Config />);
    fireEvent.change(screen.getByLabelText('VNDB API token'), {
      target: { value: 'bad-token' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Connect' }));
    expect(await screen.findByText("VNDB didn't accept that token")).toBeInTheDocument();
  });

  it('shows the error when the session is invalid', () => {
    mockSession.mockReturnValue(baseSession({ status: 'invalid' }));
    render(<Config />);
    expect(screen.getByText("VNDB didn't accept that token")).toBeInTheDocument();
  });

  it('toggles the token visibility', () => {
    mockSession.mockReturnValue(baseSession());
    render(<Config />);
    const input = screen.getByLabelText('VNDB API token');
    expect(input).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: 'Show token' }));
    expect(input).toHaveAttribute('type', 'text');
    fireEvent.click(screen.getByRole('button', { name: 'Hide token' }));
    expect(input).toHaveAttribute('type', 'password');
  });

  it('links to the VNDB token page', () => {
    mockSession.mockReturnValue(baseSession());
    render(<Config />);
    const link = screen.getByRole('link', { name: /VNDB account settings/i });
    expect(link).toHaveAttribute('href', 'https://vndb.org/u/tokens');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
  });

  it('writes rememberToken when the remember toggle changes', () => {
    mockSession.mockReturnValue(baseSession());
    render(<Config />);
    expect(getSettings().rememberToken).toBe(true);
    const toggle = screen.getByRole('checkbox', { name: /remember on this device/i });
    expect(toggle).toBeChecked();
    fireEvent.click(toggle);
    expect(getSettings().rememberToken).toBe(false);
    expect(toggle).not.toBeChecked();
  });

  it('applies image threshold presets', () => {
    mockSession.mockReturnValue(baseSession());
    render(<Config />);
    expect(getSettings()).toEqual(DEFAULT_SETTINGS);

    fireEvent.click(screen.getByRole('button', { name: 'Relaxed' }));
    let s = getSettings();
    expect(s.sexualShowBelow).toBe(1.0);
    expect(s.violenceShowBelow).toBe(1.5);
    expect(s.sexualBlurBelow).toBe(2.01);
    expect(s.violenceBlurBelow).toBe(2.01);

    fireEvent.click(screen.getByRole('button', { name: 'Hide all non-safe' }));
    s = getSettings();
    expect(s.sexualBlurBelow).toBe(s.sexualShowBelow);
    expect(s.violenceBlurBelow).toBe(s.violenceShowBelow);

    fireEvent.click(screen.getByRole('button', { name: 'Safe' }));
    s = getSettings();
    expect(s.sexualShowBelow).toBe(DEFAULT_SETTINGS.sexualShowBelow);
    expect(s.sexualBlurBelow).toBe(DEFAULT_SETTINGS.sexualBlurBelow);
    expect(s.violenceShowBelow).toBe(DEFAULT_SETTINGS.violenceShowBelow);
    expect(s.violenceBlurBelow).toBe(DEFAULT_SETTINGS.violenceBlurBelow);
  });

  it('updates spoiler level radios, text speed and reduce motion', () => {
    mockSession.mockReturnValue(baseSession());
    render(<Config />);

    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(3);
    expect(radios[0]).toBeChecked();
    fireEvent.click(radios[1]);
    expect(getSettings().spoilerLevel).toBe(1);
    fireEvent.click(radios[2]);
    expect(getSettings().spoilerLevel).toBe(2);

    fireEvent.change(screen.getByLabelText('Text speed'), { target: { value: 'instant' } });
    expect(getSettings().textSpeed).toBe('instant');

    const motion = screen.getByRole('checkbox', { name: /reduce motion/i });
    expect(motion).not.toBeChecked();
    fireEvent.click(motion);
    expect(getSettings().reduceMotion).toBe(true);
  });

  it('signs out and hides the account chips', async () => {
    const disconnect = vi.fn();
    mockSession.mockReturnValue(
      baseSession({
        status: 'ready',
        token: 'tok',
        user: { id: 'u1', username: 'reader', permissions: ['listread', 'listwrite'] },
        canRead: true,
        canWrite: true,
        disconnect,
      }),
    );
    render(<Config />);
    expect(screen.getByText('reader')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('reader')).toBeNull();
  });
});
