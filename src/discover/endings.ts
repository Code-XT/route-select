import type { VndbImage } from '../api/types';

export type EndingVia = 'route' | 'free' | 'roll';

export interface Ending {
  no: number;
  name: string;
  vnId: string;
  title: string;
  image: VndbImage | null;
  at: number;
  via: EndingVia;
  runId?: string;
}

export const ENDINGS_KEY = 'rs-endings-v1';

const ADJECTIVES = [
  'Slow',
  'Quiet',
  'Bitter',
  'Golden',
  'Hollow',
  'Distant',
  'Velvet',
  'Rainy',
  'Paper',
  'Crimson',
  'Frozen',
  'Gentle',
  'Restless',
  'Silver',
  'Midnight',
  'Sunlit',
  'Fragile',
  'Endless',
  'Secret',
  'Wandering',
  'Fading',
  'Electric',
  'Tender',
  'Lost',
];

const NOUNS = [
  'Rain',
  'Petal',
  'Promise',
  'Letter',
  'Lantern',
  'Garden',
  'Echo',
  'Harbor',
  'Snow',
  'Star',
  'Mask',
  'Cage',
  'Bell',
  'Mirror',
  'Tide',
  'Bookmark',
  'Firefly',
  'Curtain',
  'Threshold',
  'Lullaby',
  'Compass',
  'Orchard',
  'Signal',
  'Morning',
];

function hash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic ending title for a seed (typically a VN id). */
export function endingName(seed: string): string {
  const h = hash(seed);
  const adjective = ADJECTIVES[h % ADJECTIVES.length];
  const mixed = (Math.imul(h, 2654435761) ^ (h >>> 13)) >>> 0;
  const noun = NOUNS[mixed % NOUNS.length];
  return `The ${adjective} ${noun} Route`;
}

function readAll(): Ending[] {
  try {
    if (typeof window === 'undefined') return [];
    const raw = window.localStorage.getItem(ENDINGS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (e): e is Ending =>
        typeof e === 'object' &&
        e !== null &&
        typeof (e as Ending).no === 'number' &&
        typeof (e as Ending).vnId === 'string' &&
        typeof (e as Ending).name === 'string',
    );
  } catch {
    return [];
  }
}

function writeAll(endings: Ending[]): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(ENDINGS_KEY, JSON.stringify(endings));
  } catch {
    // Storage failures must not break the ending screen.
  }
}

export function listEndings(): Ending[] {
  return readAll();
}

/** Record an ending, numbered in order. A VN keeps the card it first unlocked. */
export function unlockEnding(input: Omit<Ending, 'no' | 'at'>): Ending {
  const existing = readAll();
  const known = existing.find((e) => e.vnId === input.vnId);
  if (known) return known;
  const no = existing.reduce((max, e) => Math.max(max, e.no), 0) + 1;
  const ending: Ending = { ...input, no, at: Date.now() };
  writeAll([...existing, ending]);
  return ending;
}
