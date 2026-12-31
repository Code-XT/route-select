import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/api/kana', () => ({
  kanaFetch: vi.fn(),
  setTokenProvider: vi.fn(),
}));

import { kanaFetch, setTokenProvider } from '../../src/api/kana';
import {
  TOKEN_KEY,
  __resetSessionForTests,
  applyRemember,
  connect,
  disconnect,
  getSession,
  restoreFromStored,
} from '../../src/session/session';
import { updateSettings } from '../../src/settings/settings';

const mockFetch = vi.mocked(kanaFetch);
const mockProvider = vi.mocked(setTokenProvider);

describe('session', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    __resetSessionForTests();
    mockFetch.mockReset();
    mockProvider.mockReset();
    updateSettings({ rememberToken: true });
  });

  it('connects a valid listread token', async () => {
    mockFetch.mockResolvedValue({
      id: 'u3',
      username: 'ayo',
      permissions: ['listread'],
    });
    const s = await connect('  abc  ');
    expect(s.status).toBe('ready');
    expect(s.canRead).toBe(true);
    expect(s.canWrite).toBe(false);
    expect(s.user?.username).toBe('ayo');
    expect(localStorage.getItem(TOKEN_KEY)).toBe('abc');
    expect(mockFetch).toHaveBeenCalledWith('/authinfo', { token: 'abc' });
    const provider = mockProvider.mock.calls.at(-1)![0] as () => string | null;
    expect(provider()).toBe('abc');
  });

  it('marks a 401 token invalid and stores nothing', async () => {
    mockFetch.mockRejectedValue({ status: 401 });
    const s = await connect('bad');
    expect(s.status).toBe('invalid');
    expect(s.user).toBeNull();
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(sessionStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(getSession().status).toBe('invalid');
  });

  it('stores the token in sessionStorage only when rememberToken is false', async () => {
    updateSettings({ rememberToken: false });
    mockFetch.mockResolvedValue({ id: 'u3', username: 'ayo', permissions: ['listread', 'listwrite'] });
    const s = await connect('abc');
    expect(s.canWrite).toBe(true);
    expect(sessionStorage.getItem(TOKEN_KEY)).toBe('abc');
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it('disconnect clears both storages and resets the token provider', async () => {
    mockFetch.mockResolvedValue({ id: 'u3', username: 'ayo', permissions: ['listread'] });
    await connect('abc');
    localStorage.setItem(TOKEN_KEY, 'abc');
    sessionStorage.setItem(TOKEN_KEY, 'abc');
    disconnect();
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(sessionStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(getSession().status).toBe('anonymous');
    const provider = mockProvider.mock.calls.at(-1)![0] as () => string | null;
    expect(provider()).toBeNull();
  });

  it('keeps the stored token when VNDB is unreachable, and drops it on a 401', async () => {
    localStorage.setItem(TOKEN_KEY, 'abc');
    mockFetch.mockRejectedValueOnce(new TypeError('offline'));
    await restoreFromStored();
    expect(localStorage.getItem(TOKEN_KEY)).toBe('abc');
    mockFetch.mockRejectedValueOnce({ status: 401 });
    await restoreFromStored();
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it('moves the token out of localStorage when Remember is switched off', async () => {
    mockFetch.mockResolvedValue({ id: 'u3', username: 'ayo', permissions: ['listread'] });
    await connect('abc');
    updateSettings({ rememberToken: false });
    applyRemember();
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(sessionStorage.getItem(TOKEN_KEY)).toBe('abc');
  });

  it('tells an unreachable VNDB from a refused token', async () => {
    mockFetch.mockRejectedValueOnce(new TypeError('offline'));
    expect((await connect('abc')).unreachable).toBe(true);
    mockFetch.mockRejectedValueOnce({ status: 401 });
    expect((await connect('abc')).unreachable).toBe(false);
  });
});
