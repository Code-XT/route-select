import { KanaError, kanaFetch } from './kana';
import {
  CHAR_CARD,
  CHAR_PAGE,
  PRODUCER_PAGE,
  QUOTE,
  RELEASE_PAGE,
  RELEASE_ROW,
  VN_RELEASE,
  STAFF_PAGE,
  TAG_PAGE,
  TRAIT_PAGE,
  ULIST_SLOT,
  VN_CARD,
  VN_PAGE,
} from './fields';
import type {
  Character,
  Filter,
  Producer,
  QueryBody,
  QueryResponse,
  Quote,
  Release,
  Staff,
  Tag,
  Trait,
  UlistEntry,
  UlistLabel,
  Vn,
} from './types';

export async function query<T>(endpoint: string, body: QueryBody): Promise<QueryResponse<T>> {
  return kanaFetch<QueryResponse<T>>(`/${endpoint}`, { method: 'POST', body });
}

export type SearchKind = 'vn' | 'character' | 'staff' | 'producer' | 'tag' | 'trait' | 'release';

const SEARCH_ENDPOINT: Record<SearchKind, string> = {
  vn: 'vn',
  character: 'character',
  staff: 'staff',
  producer: 'producer',
  tag: 'tag',
  trait: 'trait',
  release: 'release',
};

const SEARCH_FIELDS: Record<SearchKind, string> = {
  vn: VN_CARD,
  character: CHAR_CARD,
  staff: STAFF_PAGE,
  producer: PRODUCER_PAGE,
  tag: TAG_PAGE,
  trait: TRAIT_PAGE,
  release: RELEASE_ROW,
};

export interface SearchOpts {
  page?: number;
  sort?: string;
  reverse?: boolean;
  results?: number;
  count?: boolean;
  fields?: string;
}

export function searchEntities<T = unknown>(
  kind: SearchKind,
  q: string,
  opts: SearchOpts = {},
): Promise<QueryResponse<T>> {
  const body: QueryBody = {
    filters: ['search', '=', q],
    fields: opts.fields ?? SEARCH_FIELDS[kind],
    sort: opts.sort ?? 'searchrank',
    results: opts.results ?? 50,
  };
  if (opts.reverse !== undefined) body.reverse = opts.reverse;
  if (opts.page !== undefined) body.page = opts.page;
  if (opts.count ?? true) body.count = true;
  if (kind === 'release' && opts.sort === 'released' && opts.reverse) {
    // Newest means newest already out; VNDB dates unannounced releases after all others.
    body.filters = q
      ? ['and', ['search', '=', q], ['released', '<=', isoDate(new Date())]]
      : ['released', '<=', isoDate(new Date())];
  }
  if (kind === 'staff') {
    // Staff entries can appear once per alias; restrict to main aliases unless caller overrides sort.
    body.filters = ['and', ['search', '=', q], ['ismain', '=', 1]];
  }
  return query<T>(SEARCH_ENDPOINT[kind], body);
}

async function getById<T>(endpoint: string, id: string, fields: string): Promise<T> {
  // Ids that VNDB would reject, or doesn't have, are both simply missing pages.
  if (!/^[a-z]\d{1,9}$/.test(id)) throw new KanaError(404, id);
  const res = await query<T>(endpoint, { filters: ['id', '=', id], fields, results: 1 });
  const item = res.results[0];
  if (!item) throw new KanaError(404, id);
  return item;
}

export const getVn = (id: string) => getById<Vn>('vn', id, VN_PAGE);
export const getCharacter = (id: string) => getById<Character>('character', id, CHAR_PAGE);
export const getStaff = (id: string) => getById<Staff>('staff', id, STAFF_PAGE);
export const getProducer = (id: string) => getById<Producer>('producer', id, PRODUCER_PAGE);
export const getTag = (id: string) => getById<Tag>('tag', id, TAG_PAGE);
export const getTrait = (id: string) => getById<Trait>('trait', id, TRAIT_PAGE);
export const getRelease = (id: string) => getById<Release>('release', id, RELEASE_PAGE);

export function getVnCharacters(vnId: string): Promise<QueryResponse<Character>> {
  return query<Character>('character', {
    filters: ['vn', '=', ['id', '=', vnId]],
    fields: CHAR_CARD,
    results: 100,
  });
}

/** Popular VNs have well over 100 releases; three pages covers all but a handful. */
const RELEASE_PAGES = 3;

export async function getVnReleases(vnId: string): Promise<QueryResponse<Release>> {
  const results: Release[] = [];
  let more = true;
  for (let page = 1; more && page <= RELEASE_PAGES; page += 1) {
    const res = await query<Release>('release', {
      filters: ['vn', '=', ['id', '=', vnId]],
      fields: VN_RELEASE,
      results: 100,
      page,
      sort: 'released',
      reverse: true,
    });
    results.push(...res.results);
    more = res.more;
  }
  return { results, more };
}

export function getVnQuotes(vnId: string): Promise<QueryResponse<Quote>> {
  return query<Quote>('quote', {
    filters: ['vn', '=', ['id', '=', vnId]],
    fields: QUOTE,
    results: 20,
    sort: 'score',
    reverse: true,
  });
}

export function getCharacterQuotes(cId: string): Promise<QueryResponse<Quote>> {
  return query<Quote>('quote', {
    filters: ['character', '=', ['id', '=', cId]],
    fields: QUOTE,
    results: 20,
    sort: 'score',
    reverse: true,
  });
}

/** Voice actors for a character: VN entries with a matching va.character. */
export function getCharacterVoiceActors(cId: string): Promise<QueryResponse<Vn>> {
  return query<Vn>('vn', {
    filters: ['character', '=', ['id', '=', cId]],
    fields: 'id,title,va{character{id,name},staff{id,name}}',
    results: 25,
  });
}

export type ShelfKind = 'new' | 'gems' | 'top';

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function vnShelf(kind: ShelfKind): Promise<QueryResponse<Vn>> {
  const fields = VN_CARD;
  if (kind === 'gems') {
    return query<Vn>('vn', {
      filters: ['and', ['votecount', '>=', 30], ['votecount', '<=', 300], ['rating', '>=', 75]],
      fields,
      sort: 'rating',
      reverse: true,
      results: 24,
    });
  }
  if (kind === 'top') {
    return query<Vn>('vn', {
      filters: ['votecount', '>=', 500],
      fields,
      sort: 'rating',
      reverse: true,
      results: 24,
    });
  }
  const now = new Date();
  const from = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  return query<Vn>('vn', {
    filters: ['and', ['released', '>=', isoDate(from)], ['released', '<=', isoDate(now)]],
    fields,
    // Most-voted first: sorting by date buries what people are actually reading.
    sort: 'votecount',
    reverse: true,
    results: 24,
  });
}

export interface VnByFiltersOpts {
  sort?: string;
  reverse?: boolean;
  results?: number;
  page?: number;
  count?: boolean;
  fields?: string;
}

export function vnByFilters(
  filters: Filter,
  opts: VnByFiltersOpts = {},
): Promise<QueryResponse<Vn>> {
  const body: QueryBody = {
    filters,
    fields: opts.fields ?? VN_CARD,
    results: opts.results ?? 24,
  };
  if (opts.sort !== undefined) body.sort = opts.sort;
  if (opts.reverse !== undefined) body.reverse = opts.reverse;
  if (opts.page !== undefined) body.page = opts.page;
  if (opts.count) body.count = true;
  return query<Vn>('vn', body);
}

/** Fetch the authenticated user's whole list (all pages). */
export async function fetchWholeListPages(
  userId: string,
  page = 1,
  acc: UlistEntry[] = [],
): Promise<UlistEntry[]> {
  const res = await query<UlistEntry>('ulist', {
    user: userId,
    fields: ULIST_SLOT,
    sort: 'lastmod',
    reverse: true,
    results: 100,
    page,
  });
  const merged = [...acc, ...res.results];
  if (res.more) return fetchWholeListPages(userId, page + 1, merged);
  return merged;
}

/** ulist_labels returns {labels: [...]} rather than a results array. */
export async function fetchLabelsApi(user: string | null): Promise<UlistLabel[]> {
  const qs = user ? `user=${encodeURIComponent(user)}&fields=count` : 'fields=count';
  const res = await kanaFetch<{ labels: UlistLabel[] }>(`/ulist_labels?${qs}`);
  return res.labels;
}

export const qk = {
  vn: (id: string) => ['vn', id] as const,
  character: (id: string) => ['character', id] as const,
  staff: (id: string) => ['staff', id] as const,
  producer: (id: string) => ['producer', id] as const,
  tag: (id: string) => ['tag', id] as const,
  trait: (id: string) => ['trait', id] as const,
  release: (id: string) => ['release', id] as const,
  search: (kind: SearchKind, params: unknown) => ['search', kind, params] as const,
  shelf: (kind: ShelfKind) => ['shelf', kind] as const,
  vnCharacters: (vnId: string) => ['vn', vnId, 'characters'] as const,
  vnReleases: (vnId: string) => ['vn', vnId, 'releases', 'all'] as const,
  vnFamily: (vnId: string) => ['vn', vnId, 'family'] as const,
  vnQuotes: (vnId: string) => ['vn', vnId, 'quotes'] as const,
  characterQuotes: (cId: string) => ['character', cId, 'quotes'] as const,
  characterVoiceActors: (cId: string) => ['character', cId, 'va'] as const,
  list: (userId: string) => ['list', userId] as const,
  labels: (userId: string) => ['list-labels', userId] as const,
  linked: (endpoint: string, filters: unknown, sort: unknown) =>
    ['linked', endpoint, filters, sort] as const,
};
