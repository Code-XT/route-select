import { beforeEach, describe, expect, it } from 'vitest';
import { HISTORY_KEY, forgetVisits, getHistory, recordVisit } from '../../src/history/history';

describe('history', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('caps at 100 newest first', () => {
    for (let i = 0; i < 150; i++) {
      recordVisit({ path: `/v/${i}`, title: `VN ${i}`, kind: 'vn' });
    }
    const h = getHistory();
    expect(h).toHaveLength(100);
    expect(h[0].path).toBe('/v/149');
  });

  it('dedupes consecutive identical paths', () => {
    recordVisit({ path: '/v/1', title: 'A', kind: 'vn' });
    recordVisit({ path: '/v/1', title: 'A', kind: 'vn' });
    expect(getHistory()).toHaveLength(1);
    recordVisit({ path: '/v/2', title: 'B', kind: 'vn' });
    recordVisit({ path: '/v/1', title: 'A', kind: 'vn' });
    expect(getHistory().map((h) => h.path)).toEqual(['/v/1', '/v/2', '/v/1']);
  });

  it('folds a search refined as it is typed into one line', () => {
    recordVisit({ path: '/search?q=sum', title: 'Search: sum', kind: 'search' });
    recordVisit({ path: '/search?q=summer', title: 'Search: summer', kind: 'search' });
    expect(getHistory().map((h) => h.path)).toEqual(['/search?q=summer']);
  });

  it('forgets one kind of page', () => {
    recordVisit({ path: '/list/12', title: 'List: Rainy days', kind: 'list' });
    recordVisit({ path: '/v/1', title: 'A', kind: 'vn' });
    forgetVisits('list');
    expect(getHistory().map((h) => h.path)).toEqual(['/v/1']);
  });

  it('survives malformed storage', () => {
    localStorage.setItem(HISTORY_KEY, 'nope');
    expect(getHistory()).toEqual([]);
  });
});
