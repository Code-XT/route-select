import type { Filter, UlistEntry, Vn } from '../api/types';
import { imagePolicy } from '../content/imagePolicy';
import { getSettings } from '../settings/settings';
import type { RouteChoice } from './routeScript';

/** Fields needed by the ending screen, including description and tags. */
export const ROUTE_RESULT_FIELDS = [
  'id,title,alttitle',
  'image{id,url,dims,sexual,violence,votecount,thumbnail,thumbnail_dims}',
  'released,rating,votecount,length,length_minutes',
  'developers{id,name}',
  'tags{id,name,category,spoiler,rating,lie}',
  'description',
].join(',');

/**
 * AND every non-empty filter from the picked choices and always require a
 * minimum vote count so obscure entries with no data don't win by default.
 * Never emits an `and` with fewer than two children.
 */
export function buildRouteFilters(picks: RouteChoice[]): Filter {
  const conditions: Filter[] = [];
  for (const pick of picks) {
    for (const f of pick.filters) {
      if (Array.isArray(f) && f.length > 0) conditions.push(f);
    }
  }
  conditions.push(['votecount', '>=', 10]);
  return conditions.length === 1 ? conditions[0] : ['and', ...conditions];
}

/**
 * Choose an ending from the candidate VNs, skipping anything already on the
 * user's list and preferring a cover that passes the content policy.
 */
export function pickEnding(
  results: Vn[],
  byVn?: Map<string, UlistEntry>,
  rng: () => number = Math.random,
): Vn | null {
  const candidates = results.filter((vn) => !(byVn?.has(vn.id) ?? false));
  if (candidates.length === 0) return null;

  const settings = getSettings();
  const shown = candidates.filter((vn) => imagePolicy(vn.image, settings) === 'show');
  const pool = shown.length > 0 ? shown : candidates;
  const idx = Math.min(pool.length - 1, Math.max(0, Math.floor(rng() * pool.length)));
  return pool[idx];
}
