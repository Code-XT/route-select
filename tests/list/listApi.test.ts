import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/api/kana', () => ({
  kanaFetch: vi.fn(),
}));
vi.mock('../../src/session/session', () => ({
  getSession: vi.fn(),
}));

import { kanaFetch } from '../../src/api/kana';
import { getSession } from '../../src/session/session';
import { fetchWholeList, patchEntry, removeEntry } from '../../src/list/listApi';

const mockFetch = vi.mocked(kanaFetch);
const mockSession = vi.mocked(getSession);

describe('listApi', () => {
  beforeEach(() => {
    mockFetch.mockReset();
    mockSession.mockReset();
  });

  it('patchEntry refuses without listwrite before any fetch', async () => {
    mockSession.mockReturnValue({
      status: 'ready',
      token: 't',
      user: { id: 'u1', username: 'x', permissions: ['listread'] },
      canRead: true,
      canWrite: false,
    });
    await expect(patchEntry('v17', { notes: 'x' })).rejects.toThrow();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('removeEntry refuses without listwrite before any fetch', async () => {
    mockSession.mockReturnValue({
      status: 'ready',
      token: 't',
      user: { id: 'u1', username: 'x', permissions: ['listread'] },
      canRead: true,
      canWrite: false,
    });
    await expect(removeEntry('v17')).rejects.toThrow();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('patchEntry PATCHes the ulist entry when writable', async () => {
    mockSession.mockReturnValue({
      status: 'ready',
      token: 't',
      user: { id: 'u1', username: 'x', permissions: ['listread', 'listwrite'] },
      canRead: true,
      canWrite: true,
    });
    mockFetch.mockResolvedValue(undefined);
    await patchEntry('v17', { notes: 'x' });
    expect(mockFetch).toHaveBeenCalledWith('/ulist/v17', {
      method: 'PATCH',
      body: { notes: 'x' },
    });
  });

  it('removeEntry DELETEs the ulist entry when writable', async () => {
    mockSession.mockReturnValue({
      status: 'ready',
      token: 't',
      user: { id: 'u1', username: 'x', permissions: ['listread', 'listwrite'] },
      canRead: true,
      canWrite: true,
    });
    mockFetch.mockResolvedValue(undefined);
    await removeEntry('v17');
    expect(mockFetch).toHaveBeenCalledWith('/ulist/v17', { method: 'DELETE' });
  });

  it('fetchWholeList follows more across 3 pages', async () => {
    mockFetch
      .mockResolvedValueOnce({ results: [{ id: 'v1' }], more: true })
      .mockResolvedValueOnce({ results: [{ id: 'v2' }], more: true })
      .mockResolvedValueOnce({ results: [{ id: 'v3' }], more: false });
    const all = await fetchWholeList('u2');
    expect(all.map((e) => e.id)).toEqual(['v1', 'v2', 'v3']);
    expect(mockFetch).toHaveBeenCalledTimes(3);
  });

  it('fetchWholeList fills in vn.id that VNDB omits from ulist results', async () => {
    mockFetch.mockResolvedValueOnce({
      results: [{ id: 'v42', vn: { title: 'No nested id' } }],
      more: false,
    });
    const [entry] = await fetchWholeList('u2');
    expect(entry.id).toBe('v42');
    expect(entry.vn.id).toBe('v42');
    expect(entry.vn.title).toBe('No nested id');
  });
});
