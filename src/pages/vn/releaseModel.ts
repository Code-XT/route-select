import type { ExtLink, Release } from '../../api/types';
import { formatDayMonthYear } from '../../content/format';
import { languageName, platformLabel } from '../../content/labels';

export type ReleaseGroup = 'full' | 'upcoming' | 'patch' | 'partial' | 'trial';

export const GROUPS: { id: ReleaseGroup; title: string; note?: string }[] = [
  { id: 'full', title: 'Full game' },
  { id: 'patch', title: 'Patches', note: 'These go on top of a copy you already own.' },
  { id: 'upcoming', title: 'Not out yet' },
  { id: 'partial', title: 'Incomplete editions', note: 'Part of the story, or a translation in progress.' },
  { id: 'trial', title: 'Trials' },
];

/** VNDB dates may be a year or a month only; those count as out once the period ends. */
export function isOut(released: string | null, today: string): boolean {
  if (!released || !/^\d{4}/.test(released)) return false;
  const last = released.length === 4 ? `${released}-12-31` : released.length === 7 ? `${released}-31` : released;
  return last <= today;
}

export function releaseDate(released: string | null): string {
  if (!released || !/^\d{4}/.test(released)) return 'No date yet';
  if (released.length === 4) return released;
  if (released.length === 7) {
    const date = new Date(`${released}-01T00:00:00Z`);
    return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
  }
  return formatDayMonthYear(released);
}

export function groupOf(release: Release, vnId: string, today: string): ReleaseGroup {
  if (!isOut(release.released, today)) return 'upcoming';
  const type = release.vns?.find((v) => v.id === vnId)?.rtype;
  if (type === 'trial') return 'trial';
  if (type === 'partial') return 'partial';
  return release.patch ? 'patch' : 'full';
}

const inLanguage = (release: Release, lang: string) =>
  release.languages?.find((l) => l.lang === lang);

export const isMachine = (release: Release, lang: string) =>
  Boolean(inLanguage(release, lang)?.mtl);

/** Languages with the most releases first. */
export function languagesIn(releases: Release[]): { lang: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const r of releases) {
    for (const l of r.languages ?? []) counts.set(l.lang, (counts.get(l.lang) ?? 0) + 1);
  }
  return [...counts]
    .map(([lang, count]) => ({ lang, count }))
    .sort((a, b) => b.count - a.count || a.lang.localeCompare(b.lang));
}

function vndbCodes(browser: string): string[] {
  const tag = browser.toLowerCase();
  if (tag.startsWith('zh')) return /tw|hk|mo|hant/.test(tag) ? ['zh-hant', 'zh'] : ['zh-hans', 'zh'];
  return [tag, tag.split('-')[0]];
}

/** The reader's last choice, then their browser's languages, then English. */
export function preferredLanguage(
  available: string[],
  saved: string | null,
  browser: readonly string[],
): string | null {
  const wanted = [...(saved ? [saved.toLowerCase()] : []), ...browser.flatMap(vndbCodes), 'en'];
  for (const code of wanted) {
    const hit = available.find((lang) => lang.toLowerCase() === code);
    if (hit) return hit;
  }
  return available[0] ?? null;
}

/** What most people own, first. Anything else keeps VNDB's order after these. */
const PLATFORM_ORDER = ['win', 'mac', 'lin', 'web', 'and', 'ios', 'swi', 'sw2', 'ps5', 'ps4', 'psv', 'xxs', 'xbo'];

export function sortPlatforms(codes: string[]): string[] {
  const rank = (code: string) => {
    const i = PLATFORM_ORDER.indexOf(code);
    return i < 0 ? PLATFORM_ORDER.length : i;
  };
  return [...new Set(codes)].sort((x, y) => rank(x) - rank(y));
}

const onComputer = (r: Release) =>
  (r.platforms ?? []).some((p) => p === 'win' || p === 'mac' || p === 'lin');

/** Easiest way to read first: official, human-translated, sold somewhere, on a computer, recent. */
export function sortForReader(releases: Release[], lang: string): Release[] {
  const trust = (r: Release) => (r.official ? 0 : 2) + (isMachine(r, lang) ? 1 : 0);
  const reach = (r: Release) => (hasStore(r) ? 0 : 1) + (onComputer(r) ? 0 : 1);
  return [...releases].sort(
    (a, b) =>
      trust(a) - trust(b) ||
      reach(a) - reach(b) ||
      (b.released ?? '').localeCompare(a.released ?? ''),
  );
}

const article = (word: string) => (/^[AEIO]/.test(word) ? 'an' : 'a');

function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

function platformsOf(releases: Release[], device: string): string {
  if (device) return ` on ${platformLabel(device)}`;
  const names = sortPlatforms(releases.flatMap((r) => r.platforms ?? [])).map(platformLabel);
  if (names.length === 0) return '';
  if (names.length <= 4) return ` on ${joinNames(names)}`;
  return ` on ${names.slice(0, 3).join(', ')} and ${names.length - 3} more`;
}

/** Can this be read in `lang` (on `device`, when one is chosen), and how? */
export function verdict(
  releases: Release[],
  vnId: string,
  lang: string,
  today: string,
  device = '',
): string {
  const name = languageName(lang);
  const mine = releases.filter(
    (r) => inLanguage(r, lang) && (!device || r.platforms?.includes(device)),
  );
  const by = (group: ReleaseGroup) => mine.filter((r) => groupOf(r, vnId, today) === group);
  const full = by('full');
  const patches = by('patch');

  const official = full.filter((r) => r.official && !isMachine(r, lang));
  if (official.length) return `Yes, officially in ${name}${platformsOf(official, device)}.`;
  const patch = patches.filter((r) => !isMachine(r, lang));
  const fan = full.filter((r) => !isMachine(r, lang));
  if (fan.length) {
    const also = patch.length
      ? ` There is also a patch for the original${platformsOf(patch, device)}.`
      : '';
    return `Yes, in an unofficial ${name} version${platformsOf(fan, device)}.${also}`;
  }
  if (patch.length) {
    return `Yes, with ${article(name)} ${name} patch${platformsOf(patch, device)}. You need the original game too.`;
  }
  if (full.length || patches.length) return `Only machine translated into ${name}.`;
  if (by('partial').length) return `Only partly in ${name} so far.`;
  if (by('upcoming').length) return `Not yet, but ${article(name)} ${name} version is planned.`;
  return `Only a trial in ${name}.`;
}

const NOT_A_STORE = new Set(['Official website', 'ErogameScape', 'SteamDB', 'Wikidata', 'MobyGames']);

const isWeb = (link: ExtLink) => /^https?:\/\//i.test(link.url);

function hasStore(release: Release): boolean {
  return (release.extlinks ?? []).some((l) => isWeb(l) && !NOT_A_STORE.has(l.label));
}

/** Stores first, then the official site. Reference databases are left to the release page. */
export function getLinks(links: ExtLink[] | undefined): ExtLink[] {
  const safe = (links ?? []).filter(isWeb);
  const stores = safe.filter((l) => !NOT_A_STORE.has(l.label));
  return [...stores, ...safe.filter((l) => l.label === 'Official website').slice(0, 1)];
}
