import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/api/queries', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/api/queries')>();
  return { ...actual, query: vi.fn() };
});

import { query } from '../../src/api/queries';
import { maxVnId, randomVn, randomQuote } from '../../src/discover/random';
import type { Vn } from '../../src/api/types';

const mockQuery = vi.mocked(query);

function vn(id: string): Vn {
  return {
    id,
    title: `Title ${id}`,
    alttitle: null,
    image: null,
    rating: 80,
    votecount: 100,
    released: '2020-01-01',
    length: 3,
    length_minutes: 1200,
  };
}

function seedMax(id: number) {
  localStorage.setItem('rs-maxid', JSON.stringify({ id, at: Date.now() }));
}

describe('randomVn', () => {
  beforeEach(() => {
    localStorage.clear();
    mockQuery.mockReset();
  });

  it('returns null after exactly three empty responses', async () => {
    seedMax(1000);
    mockQuery.mockResolvedValue({ results: [], more: false });
    const result = await randomVn(undefined, () => 0.5);
    expect(result).toBeNull();
    expect(mockQuery).toHaveBeenCalledTimes(3);
  });

  it('returns the first hit without retrying', async () => {
    seedMax(1000);
    mockQuery.mockResolvedValue({ results: [vn('v505')], more: false });
    const result = await randomVn(undefined, () => 0.5);
    expect(result?.id).toBe('v505');
    expect(mockQuery).toHaveBeenCalledTimes(1);
    expect(mockQuery).toHaveBeenCalledWith(
      'vn',
      expect.objectContaining({
        filters: ['id', '>=', 'v501'],
        sort: 'id',
        results: 1,
      }),
    );
  });

  it('and-s the id bound with the optional filters', async () => {
    seedMax(500);
    mockQuery.mockResolvedValue({ results: [vn('v101')], more: false });
    await randomVn(
      [
        ['has_screenshot', '=', 1],
        ['votecount', '>=', 50],
      ],
      () => 0.2,
    );
    expect(mockQuery).toHaveBeenCalledWith(
      'vn',
      expect.objectContaining({
        filters: [
          'and',
          ['id', '>=', 'v101'],
          ['has_screenshot', '=', 1],
          ['votecount', '>=', 50],
        ],
      }),
    );
  });

  it('accepts a single condition filter as well', async () => {
    seedMax(500);
    mockQuery.mockResolvedValue({ results: [vn('v1')], more: false });
    await randomVn(['votecount', '>=', 50], () => 0);
    expect(mockQuery).toHaveBeenCalledWith(
      'vn',
      expect.objectContaining({
        filters: ['and', ['id', '>=', 'v1'], ['votecount', '>=', 50]],
      }),
    );
  });

  it('uses the cached max id when fresh', async () => {
    seedMax(900);
    mockQuery.mockResolvedValue({ results: [vn('v1')], more: false });
    expect(await maxVnId()).toBe(900);
    expect(mockQuery).not.toHaveBeenCalled();
  });
});

describe('maxVnId', () => {
  beforeEach(() => {
    localStorage.clear();
    mockQuery.mockReset();
  });

  it('queries the highest id and caches it for 24 hours', async () => {
    mockQuery.mockResolvedValue({ results: [{ ...vn('v321'), id: 'v321' }], more: false });
    const now = 1_800_000_000_000;
    expect(await maxVnId(now)).toBe(321);
    expect(mockQuery).toHaveBeenCalledWith(
      'vn',
      expect.objectContaining({ sort: 'id', reverse: true, results: 1, fields: 'id' }),
    );
    const stored = JSON.parse(localStorage.getItem('rs-maxid') ?? '{}') as {
      id: number;
      at: number;
    };
    expect(stored.id).toBe(321);
    expect(stored.at).toBe(now);

    mockQuery.mockClear();
    expect(await maxVnId(now + 23 * 60 * 60 * 1000)).toBe(321);
    expect(mockQuery).not.toHaveBeenCalled();
  });

  it('refreshes the cache after 24 hours', async () => {
    const now = 1_800_000_000_000;
    localStorage.setItem('rs-maxid', JSON.stringify({ id: 100, at: now - 25 * 60 * 60 * 1000 }));
    mockQuery.mockResolvedValue({ results: [vn('v400')], more: false });
    expect(await maxVnId(now)).toBe(400);
    expect(mockQuery).toHaveBeenCalledTimes(1);
  });
});

describe('randomQuote', () => {
  it('asks for one random quote', async () => {
    mockQuery.mockReset();
    mockQuery.mockResolvedValue({ results: [], more: false });
    await randomQuote();
    expect(mockQuery).toHaveBeenCalledWith(
      'quote',
      expect.objectContaining({ filters: ['random', '=', 1], results: 1 }),
    );
  });
});
