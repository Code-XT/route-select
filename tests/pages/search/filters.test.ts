import { describe, expect, it } from 'vitest';
import {
  DEFAULT_VN_FILTERS,
  buildVnFilters,
  parseSearchParams,
  toSearchParams,
  type SearchState,
  type VnFilterState,
} from '../../../src/pages/search/filters';
import type { UlistEntry } from '../../../src/api/types';

const emptyFilters: VnFilterState = { ...DEFAULT_VN_FILTERS };

describe('search param round trip', () => {
  it('parses defaults from empty params', () => {
    const s = parseSearchParams(new URLSearchParams());
    expect(s).toEqual({
      q: '',
      kind: 'vn',
      page: 1,
      sort: '',
      view: 'grid',
      f: DEFAULT_VN_FILTERS,
    });
  });

  it('round-trips a fully populated state', () => {
    const state: SearchState = {
      q: 'summer',
      kind: 'vn',
      page: 3,
      sort: 'rating',
      view: 'list',
      f: {
        length: [3, 4],
        ratingMin: 7.5,
        votesMin: 30,
      votesMax: 300,
      yearFrom: 2005,
        yearTo: 2025,
        langs: ['en', 'ja'],
        platforms: ['win', 'swi'],
        tagsIn: ['g596', 'g19'],
        tagsOut: ['g7'],
        hideFinished: true,
        onlyWishlist: true,
      },
    };
    const params = toSearchParams(state);
    expect(parseSearchParams(params)).toEqual(state);
  });

  it('round-trips other kinds and ignores bad values', () => {
    const state: SearchState = {
      q: 'haruka',
      kind: 'character',
      page: 2,
      sort: '',
      view: 'grid',
      f: { ...DEFAULT_VN_FILTERS, length: [9, 2], langs: ['en', 'bad lang'], tagsIn: ['nope', 'g12'] },
    };
    const parsed = parseSearchParams(toSearchParams(state));
    expect(parsed.q).toBe('haruka');
    expect(parsed.kind).toBe('character');
    expect(parsed.page).toBe(2);
    expect(parsed.f.length).toEqual([2]);
    expect(parsed.f.langs).toEqual(['en']);
    expect(parsed.f.tagsIn).toEqual(['g12']);
  });

  it('falls back to vn for unknown types and page < 1', () => {
    const s = parseSearchParams(new URLSearchParams('type=weird&page=0&rmin=99'));
    expect(s.kind).toBe('vn');
    expect(s.page).toBe(1);
    expect(s.f.ratingMin).toBeNull();
  });
});

describe('buildVnFilters', () => {
  it('returns only the search filter for the empty state', () => {
    expect(buildVnFilters('summer', emptyFilters)).toEqual(['search', '=', 'summer']);
  });

  it('maps length and rating', () => {
    expect(
      buildVnFilters('summer', { ...emptyFilters, length: [3, 4], ratingMin: 7 }),
    ).toEqual([
      'and',
      ['search', '=', 'summer'],
      ['or', ['length', '=', 3], ['length', '=', 4]],
      ['rating', '>=', 70],
    ]);
  });

  it('maps years, languages, platforms and tags', () => {
    const f: VnFilterState = {
      ...emptyFilters,
      yearFrom: 2010,
      yearTo: 2020,
      langs: ['en'],
      platforms: ['win'],
      tagsIn: ['g596'],
      tagsOut: ['g7'],
    };
    expect(buildVnFilters('', f)).toEqual([
      'and',
      ['released', '>=', '2010-01-01'],
      ['released', '<=', '2020-12-31'],
      ['lang', '=', 'en'],
      ['platform', '=', 'win'],
      ['tag', '=', ['g596', 0, 0]],
      ['tag', '!=', ['g7', 0, 0]],
    ]);
  });

  it('omits label filters when no list map is given', () => {
    const f = { ...emptyFilters, hideFinished: true, onlyWishlist: true };
    expect(buildVnFilters('x', f)).toEqual(['search', '=', 'x']);
  });

  it('applies label filters when a list map is given', () => {
    const f = { ...emptyFilters, hideFinished: true, onlyWishlist: true };
    const listByVn = new Map<string, UlistEntry>();
    expect(buildVnFilters('x', f, listByVn)).toEqual([
      'and',
      ['search', '=', 'x'],
      ['label', '!=', 2],
      ['label', '=', 5],
    ]);
  });

  it('uses a single length filter without an or wrapper', () => {
    expect(buildVnFilters('', { ...emptyFilters, length: [2] })).toEqual(['length', '=', 2]);
  });

  it('returns a match-all filter when nothing is set', () => {
    expect(buildVnFilters('', emptyFilters)).toEqual(['search', '=', '']);
  });
});
