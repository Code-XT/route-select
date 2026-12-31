import type { Filter, UlistEntry } from '../../api/types';
import type { SearchKind } from '../../api/queries';

export interface VnFilterState {
  length: number[];
  /** 1–10, like the UI vote scale */
  ratingMin: number | null;
  votesMin: number | null;
  votesMax: number | null;
  yearFrom: number | null;
  yearTo: number | null;
  langs: string[];
  platforms: string[];
  tagsIn: string[];
  tagsOut: string[];
  hideFinished: boolean;
  onlyWishlist: boolean;
}

export const DEFAULT_VN_FILTERS: VnFilterState = {
  length: [],
  ratingMin: null,
  votesMin: null,
  votesMax: null,
  yearFrom: null,
  yearTo: null,
  langs: [],
  platforms: [],
  tagsIn: [],
  tagsOut: [],
  hideFinished: false,
  onlyWishlist: false,
};

export type SearchView = 'grid' | 'list';

export interface SearchState {
  q: string;
  kind: SearchKind;
  page: number;
  sort: string;
  view: SearchView;
  f: VnFilterState;
}

const SEARCH_KINDS: SearchKind[] = [
  'vn',
  'character',
  'staff',
  'producer',
  'tag',
  'trait',
  'release',
];

const KIND_SET = new Set<string>(SEARCH_KINDS);
const TAG_RE = /^g\d+$/;
const LANG_RE = /^[a-z]{2,3}$/;
const PLATFORM_RE = /^[a-z0-9]+$/;

function csv(value: string | null): string[] {
  if (!value) return [];
  return [
    ...new Set(
      value
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  ];
}

function numberOrNull(value: string | null): number | null {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function integerOrNull(value: string | null): number | null {
  const n = numberOrNull(value);
  return n != null && Number.isInteger(n) ? n : null;
}

export function parseSearchParams(sp: URLSearchParams): SearchState {
  const rawKind = sp.get('type') ?? 'vn';
  const kind = (KIND_SET.has(rawKind) ? rawKind : 'vn') as SearchKind;
  const rawPage = integerOrNull(sp.get('page'));
  const page = rawPage && rawPage >= 1 ? rawPage : 1;
  const rating = numberOrNull(sp.get('rmin'));
  const yearFrom = integerOrNull(sp.get('yfrom'));
  const yearTo = integerOrNull(sp.get('yto'));
  const lengths = csv(sp.get('len'))
    .map(Number)
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 5);

  const votes = (key: string) => {
    const n = integerOrNull(sp.get(key));
    return n != null && n > 0 ? n : null;
  };

  const f: VnFilterState = {
    length: [...new Set(lengths)],
    ratingMin: rating != null && rating >= 1 && rating <= 10 ? rating : null,
    votesMin: votes('vmin'),
    votesMax: votes('vmax'),
    yearFrom: yearFrom != null && yearFrom >= 1900 && yearFrom <= 2100 ? yearFrom : null,
    yearTo: yearTo != null && yearTo >= 1900 && yearTo <= 2100 ? yearTo : null,
    langs: csv(sp.get('lang')).filter((s) => LANG_RE.test(s)),
    platforms: csv(sp.get('plat')).filter((s) => PLATFORM_RE.test(s)),
    tagsIn: csv(sp.get('tin')).filter((s) => TAG_RE.test(s)),
    tagsOut: csv(sp.get('tout')).filter((s) => TAG_RE.test(s)),
    hideFinished: sp.get('hidefin') === '1',
    onlyWishlist: sp.get('wish') === '1',
  };

  return {
    q: sp.get('q') ?? '',
    kind,
    page,
    sort: sp.get('sort') ?? '',
    view: sp.get('view') === 'list' ? 'list' : 'grid',
    f,
  };
}

/**
 * VNs can be browsed by filter alone, and releases by date. Everything else
 * needs a word to look for: VNDB answers an empty search with an error.
 */
export function canSearch(state: Pick<SearchState, 'kind' | 'q' | 'sort'>): boolean {
  if (state.q.trim() || state.kind === 'vn') return true;
  return state.kind === 'release' && state.sort === 'released';
}

export function toSearchParams(state: SearchState): URLSearchParams {
  const sp = new URLSearchParams();
  if (state.q) sp.set('q', state.q);
  if (state.kind !== 'vn') sp.set('type', state.kind);
  if (state.sort) sp.set('sort', state.sort);
  if (state.view === 'list') sp.set('view', 'list');
  if (state.page !== 1) sp.set('page', String(state.page));

  const f = state.f;
  const length = f.length.filter((n) => Number.isInteger(n) && n >= 1 && n <= 5);
  if (length.length) sp.set('len', length.join(','));
  if (f.ratingMin != null) sp.set('rmin', String(f.ratingMin));
  if (f.votesMin != null) sp.set('vmin', String(f.votesMin));
  if (f.votesMax != null) sp.set('vmax', String(f.votesMax));
  if (f.yearFrom != null) sp.set('yfrom', String(f.yearFrom));
  if (f.yearTo != null) sp.set('yto', String(f.yearTo));
  const langs = f.langs.filter((s) => LANG_RE.test(s));
  if (langs.length) sp.set('lang', langs.join(','));
  const platforms = f.platforms.filter((s) => PLATFORM_RE.test(s));
  if (platforms.length) sp.set('plat', platforms.join(','));
  const tagsIn = f.tagsIn.filter((s) => TAG_RE.test(s));
  if (tagsIn.length) sp.set('tin', tagsIn.join(','));
  const tagsOut = f.tagsOut.filter((s) => TAG_RE.test(s));
  if (tagsOut.length) sp.set('tout', tagsOut.join(','));
  if (f.hideFinished) sp.set('hidefin', '1');
  if (f.onlyWishlist) sp.set('wish', '1');
  return sp;
}

/**
 * Translate the UI filter state into a VNDB `vn` filter expression.
 * Label filters (hide finished / only wishlist) are only applied when a list
 * map is supplied (i.e. the user is signed in with list read access).
 */
export function buildVnFilters(
  q: string,
  f: VnFilterState,
  listByVn?: Map<string, UlistEntry>,
): Filter {
  const parts: Filter[] = [];
  const term = q.trim();
  if (term) parts.push(['search', '=', term]);

  const length = f.length.filter((n) => Number.isInteger(n) && n >= 1 && n <= 5);
  if (length.length === 1) {
    parts.push(['length', '=', length[0]]);
  } else if (length.length > 1) {
    parts.push(['or', ...length.map((n) => ['length', '=', n])]);
  }

  if (f.ratingMin != null) parts.push(['rating', '>=', Math.round(f.ratingMin * 10)]);
  if (f.votesMin != null) parts.push(['votecount', '>=', f.votesMin]);
  if (f.votesMax != null) parts.push(['votecount', '<=', f.votesMax]);
  if (f.yearFrom != null) parts.push(['released', '>=', `${f.yearFrom}-01-01`]);
  if (f.yearTo != null) parts.push(['released', '<=', `${f.yearTo}-12-31`]);

  for (const lang of f.langs) parts.push(['lang', '=', lang]);
  for (const platform of f.platforms) parts.push(['platform', '=', platform]);
  for (const tag of f.tagsIn) parts.push(['tag', '=', [tag, 0, 0]]);
  for (const tag of f.tagsOut) parts.push(['tag', '!=', [tag, 0, 0]]);

  if (listByVn !== undefined) {
    if (f.hideFinished) parts.push(['label', '!=', 2]);
    if (f.onlyWishlist) parts.push(['label', '=', 5]);
  }

  if (parts.length === 0) return ['search', '=', ''];
  if (parts.length === 1) return parts[0];
  return ['and', ...parts];
}

const LENGTH_NAMES = ['', 'very short', 'short', 'medium', 'long', 'very long'];
const LANG_NAMES: Record<string, string> = {
  en: 'English',
  ja: 'Japanese',
  zh: 'Chinese',
  ko: 'Korean',
  ru: 'Russian',
  es: 'Spanish',
  fr: 'French',
  de: 'German',
  it: 'Italian',
  ar: 'Arabic',
  tr: 'Turkish',
};
const PLATFORM_NAMES: Record<string, string> = {
  win: 'Windows',
  lin: 'Linux',
  mac: 'macOS',
  swi: 'Switch',
  ps4: 'PS4',
  ps5: 'PS5',
  psv: 'PS Vita',
  and: 'Android',
  ios: 'iOS',
  web: 'Web',
  dos: 'DOS',
};

export function langName(code: string): string {
  return LANG_NAMES[code] ?? code;
}

export function platformName(code: string): string {
  return PLATFORM_NAMES[code] ?? code;
}

function listNames(codes: string[], lookup: (code: string) => string): string {
  const names = codes.map(lookup);
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`;
}

/** A template-based Yuzu line summarizing the current search. */
export function filterSummary(
  q: string,
  f: VnFilterState,
  kind: SearchKind,
  signedIn: boolean,
): string {
  const term = q.trim();
  if (kind !== 'vn') {
    const what: Record<string, string> = {
      character: 'characters',
      staff: 'staff members',
      producer: 'producers',
      tag: 'tags',
      trait: 'traits',
      release: 'releases',
      vn: 'visual novels',
    };
    return term
      ? `${what[kind]} matching “${term}”. Coming right up.`
      : `Every ${what[kind].replace(/s$/, '')} I can find, then.`;
  }

  const bits: string[] = [];
  if (term) bits.push(`“${term}”`);
  if (f.length.length) {
    const names = [...f.length].sort((a, b) => a - b).map((n) => LENGTH_NAMES[n] ?? String(n));
    bits.push(names.length === 1 ? names[0] : names.join(' to '));
  }
  if (f.ratingMin != null) bits.push(`rated ${Number(f.ratingMin).toFixed(1)}+`);
  if (f.yearFrom != null && f.yearTo != null) bits.push(`${f.yearFrom}–${f.yearTo}`);
  else if (f.yearFrom != null) bits.push(`from ${f.yearFrom}`);
  else if (f.yearTo != null) bits.push(`up to ${f.yearTo}`);
  if (f.votesMin != null || f.votesMax != null) {
    bits.push(f.votesMax != null ? 'loved by few' : 'widely read');
  }
  if (f.langs.length) bits.push(`in ${listNames(f.langs, langName)}`);
  if (f.platforms.length) bits.push(`on ${listNames(f.platforms, platformName)}`);
  if (f.tagsIn.length) bits.push(`tagged ${f.tagsIn.join(', ')}`);
  if (f.tagsOut.length) bits.push(`without ${f.tagsOut.join(', ')}`);
  if (signedIn && f.hideFinished) bits.push('finished ones hidden');
  if (signedIn && f.onlyWishlist) bits.push('wishlist only');

  if (bits.length === 0) return "Everything, then? Bold. Let's see what we've got.";
  return `${bits.join(', ')}. Let's see what we've got.`;
}
