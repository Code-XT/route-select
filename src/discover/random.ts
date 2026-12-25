import { QUOTE, VN_CARD } from '../api/fields';
import { query } from '../api/queries';
import type { Filter, Quote, Vn } from '../api/types';

/** A fresh random quote from VNDB. Never cached. */
export async function randomQuote(): Promise<Quote | null> {
  const res = await query<Quote>('quote', {
    filters: ['random', '=', 1],
    fields: QUOTE,
    results: 1,
  });
  return res.results[0] ?? null;
}

const MAXID_KEY = 'rs-maxid';
const MAXID_TTL = 24 * 60 * 60 * 1000;

interface MaxIdCache {
  id: number;
  at: number;
}

function readMaxIdCache(now: number): number | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(MAXID_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<MaxIdCache>;
    if (
      typeof parsed.id === 'number' &&
      Number.isInteger(parsed.id) &&
      parsed.id > 0 &&
      typeof parsed.at === 'number' &&
      now - parsed.at >= 0 &&
      now - parsed.at < MAXID_TTL
    ) {
      return parsed.id;
    }
  } catch {
    // Ignore corrupt cache entries.
  }
  return null;
}

function writeMaxIdCache(id: number, now: number): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(MAXID_KEY, JSON.stringify({ id, at: now }));
  } catch {
    // Storage may be unavailable; the cache is only an optimisation.
  }
}

/** Highest VN id currently in VNDB, cached for 24 hours in localStorage. */
export async function maxVnId(now: number = Date.now()): Promise<number> {
  const cached = readMaxIdCache(now);
  if (cached != null) return cached;

  const res = await query<Vn>('vn', {
    filters: ['id', '>=', 'v1'],
    fields: 'id',
    sort: 'id',
    reverse: true,
    results: 1,
  });
  const id = res.results[0]?.id;
  const n = id ? Number(id.replace(/^v/, '')) : NaN;
  if (!Number.isFinite(n) || n <= 0) {
    throw new Error('Could not determine the highest VN id');
  }
  writeMaxIdCache(n, now);
  return n;
}

function asConditions(filters?: Filter): Filter[] {
  if (!filters || filters.length === 0) return [];
  if (filters[0] === 'and') return filters.slice(1).map((f) => f as Filter);
  if (Array.isArray(filters[0])) return filters as Filter[];
  return [filters];
}

/**
 * Pick a random VN using the max-id trick. Picks an id at or after a random
 * starting point in [1, max], asks VNDB for the first VN matching the id and
 * optional filters, and retries up to three times if it lands past the end or
 * on a gap. Never cached.
 */
export async function randomVn(
  filters?: Filter,
  rng: () => number = Math.random,
): Promise<Vn | null> {
  const max = await maxVnId();
  const conditions = asConditions(filters);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const n = Math.max(1, Math.min(max, 1 + Math.floor(rng() * max)));
    const start: Filter = ['id', '>=', `v${n}`];
    const combined: Filter =
      conditions.length > 0 ? ['and', start, ...conditions] : start;
    const res = await query<Vn>('vn', {
      filters: combined,
      fields: VN_CARD,
      sort: 'id',
      results: 1,
    });
    const hit = res.results[0];
    if (hit) return hit;
  }
  return null;
}
