import type { Town } from './sceneState';

export const VIEW_W = 1600;
export const VIEW_H = 420;

export function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export interface Window {
  x: number;
  y: number;
  /** The window is lit once the scene's `lights` passes this. */
  at: number;
}

export interface Townscape {
  far: string;
  mid: string;
  windows: Window[];
}

interface Style {
  far: [number, number];
  mid: [number, number];
  width: [number, number];
  /** Chance of a pitched roof instead of a flat one. */
  gable: number;
  /** Chance of a mast or a water tank on a flat roof. */
  topper: number;
}

const STYLES: Record<Town, Style> = {
  town: { far: [60, 130], mid: [70, 165], width: [54, 110], gable: 0.35, topper: 0.5 },
  metro: { far: [130, 270], mid: [90, 250], width: [44, 92], gable: 0, topper: 0.7 },
  old: { far: [30, 60], mid: [48, 92], width: [70, 130], gable: 0.95, topper: 0 },
};

/** Buildings stand on this line; the viaduct covers their feet. */
const GROUND = 350;

function row(
  rand: () => number,
  style: Style,
  heights: [number, number],
  windows: Window[] | null,
): string {
  const between = ([a, b]: [number, number]) => Math.round(a + rand() * (b - a));
  let d = '';
  let x = -20;
  while (x < VIEW_W + 20) {
    const w = between(style.width);
    const h = between(heights);
    const top = GROUND - h;
    if (rand() < style.gable) {
      // A tiled roof with deep eaves.
      d += `M${x} ${GROUND}V${top + 22}H${x - 7}L${x + w * 0.22} ${top}H${x + w * 0.78}L${x + w + 7} ${top + 22}H${x + w}V${GROUND}Z`;
    } else {
      d += `M${x} ${GROUND}V${top}H${x + w}V${GROUND}Z`;
      if (rand() < style.topper) {
        const tx = x + w * (0.25 + rand() * 0.4);
        d += rand() < 0.5 ? `M${tx} ${top}v-26h2v26Z` : `M${tx} ${top}v-5h3v-13h15v13h3v5Z`;
      }
    }
    if (windows) {
      for (let wy = top + 32; wy < GROUND - 26; wy += 19) {
        for (let wx = x + 10; wx < x + w - 14; wx += 15) {
          if (rand() < 0.55) windows.push({ x: wx, y: wy, at: rand() });
        }
      }
    }
    x += w + Math.round(rand() * (style.gable > 0.9 ? 16 : 5));
  }
  return d;
}

const cache = new Map<Town, Townscape>();

export function townscape(town: Town): Townscape {
  const hit = cache.get(town);
  if (hit) return hit;
  const rand = seeded({ town: 7, metro: 41, old: 23 }[town]);
  const style = STYLES[town];
  const windows: Window[] = [];
  const made = {
    far: row(rand, style, style.far, null),
    mid: row(rand, style, style.mid, windows),
    windows,
  };
  cache.set(town, made);
  return made;
}

/** One path for every lit window keeps the DOM small. */
export function litPath(windows: Window[], lights: number): string {
  return windows
    .filter((w) => w.at < lights)
    .map((w) => `M${w.x} ${w.y}h7v9h-7Z`)
    .join('');
}
