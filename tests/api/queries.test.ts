import { beforeEach, describe, expect, it, vi } from 'vitest';
import { VN_CARD, VN_PAGE } from '../../src/api/fields';

vi.mock('../../src/api/kana', () => ({
  kanaFetch: vi.fn(),
}));

import { kanaFetch } from '../../src/api/kana';
import {
  fetchLabelsApi,
  fetchWholeListPages,
  getVn,
  query,
  searchEntities,
  vnByFilters,
  vnShelf,
} from '../../src/api/queries';

const mockFetch = vi.mocked(kanaFetch);

describe('queries', () => {
  beforeEach(() => {
    mockFetch.mockReset();
    mockFetch.mockResolvedValue({ results: [{ id: 'v17', title: 'x' }], more: false });
  });

  it('getVn posts the id filter with one result and VN_PAGE fields', async () => {
    const vn = await getVn('v17');
    expect(vn.id).toBe('v17');
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [path, init] = mockFetch.mock.calls[0];
    expect(path).toBe('/vn');
    expect(init?.method).toBe('POST');
    expect(init?.body).toEqual({ filters: ['id', '=', 'v17'], fields: VN_PAGE, results: 1 });
  });

  it('query posts arbitrary bodies', async () => {
    await query('vn', { fields: 'id', results: 2 });
    expect(mockFetch).toHaveBeenCalledWith('/vn', {
      method: 'POST',
      body: { fields: 'id', results: 2 },
    });
  });

  it('vnShelf gems uses votecount and rating thresholds sorted by rating', async () => {
    await vnShelf('gems');
    const [, init] = mockFetch.mock.calls[0];
    expect(init?.body).toMatchObject({
      filters: ['and', ['votecount', '>=', 30], ['votecount', '<=', 300], ['rating', '>=', 75]],
      sort: 'rating',
      reverse: true,
      results: 24,
      fields: VN_CARD,
    });
  });

  it('vnShelf new uses a 30 day release window sorted newest first', async () => {
    await vnShelf('new');
    const [, init] = mockFetch.mock.calls[0];
    const body = init?.body as { filters: unknown[]; sort: string; reverse: boolean };
    expect(body.sort).toBe('released');
    expect(body.reverse).toBe(true);
    expect(body.filters[0]).toBe('and');
    expect(body.filters[1]).toEqual(['released', '>=', expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/)]);
    expect(body.filters[2]).toEqual(['released', '<=', expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/)]);
  });

  it('vnShelf top filters by high votecount sorted by rating', async () => {
    await vnShelf('top');
    const [, init] = mockFetch.mock.calls[0];
    expect(init?.body).toMatchObject({
      filters: ['votecount', '>=', 500],
      sort: 'rating',
      reverse: true,
    });
  });

  it('searchEntities vn sends search filter, searchrank sort and count', async () => {
    await searchEntities('vn', 'summer', { page: 1 });
    const [, init] = mockFetch.mock.calls[0];
    expect(init?.body).toMatchObject({
      filters: ['search', '=', 'summer'],
      sort: 'searchrank',
      count: true,
      page: 1,
    });
  });

  it('vnByFilters merges optional body fields', async () => {
    await vnByFilters(['id', '=', 'v1'], { sort: 'rating', reverse: true, results: 10, count: true });
    const [, init] = mockFetch.mock.calls[0];
    expect(init?.body).toMatchObject({
      filters: ['id', '=', 'v1'],
      sort: 'rating',
      reverse: true,
      results: 10,
      count: true,
    });
  });

  it('fetchWholeListPages follows more across pages', async () => {
    mockFetch
      .mockResolvedValueOnce({ results: [{ id: 'v1' }], more: true })
      .mockResolvedValueOnce({ results: [{ id: 'v2' }], more: true })
      .mockResolvedValueOnce({ results: [{ id: 'v3' }], more: false });
    const all = await fetchWholeListPages('u2');
    expect(all.map((e) => e.id)).toEqual(['v1', 'v2', 'v3']);
    expect(mockFetch).toHaveBeenCalledTimes(3);
    const pages = mockFetch.mock.calls.map((c) => (c[1]?.body as { page?: number }).page);
    expect(pages).toEqual([1, 2, 3]);
  });

  it('fetchLabelsApi unwraps labels and passes a GET-like path', async () => {
    mockFetch.mockResolvedValueOnce({ labels: [{ id: 1, label: 'Playing', private: false }] });
    const labels = await fetchLabelsApi('u2');
    expect(labels).toHaveLength(1);
    expect(mockFetch.mock.calls[0][0]).toBe('/ulist_labels?user=u2&fields=count');
  });
});
