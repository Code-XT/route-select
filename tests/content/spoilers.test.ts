import { describe, expect, it } from 'vitest';
import { isSpoiler, visibleBySpoiler } from '../../src/content/spoilers';

const items = [
  { id: 'a', spoiler: 0 },
  { id: 'b', spoiler: 1 },
  { id: 'c', spoiler: 2 },
];

describe('spoilers', () => {
  it('drops spoiler level 2 unless the setting is 2', () => {
    expect(visibleBySpoiler(items, 0).map((i) => i.id)).toEqual(['a', 'b']);
    expect(visibleBySpoiler(items, 1).map((i) => i.id)).toEqual(['a', 'b']);
    expect(visibleBySpoiler(items, 2).map((i) => i.id)).toEqual(['a', 'b', 'c']);
  });

  it('blurs items above the current level', () => {
    expect(isSpoiler({ spoiler: 0 }, 0)).toBe(false);
    expect(isSpoiler({ spoiler: 1 }, 0)).toBe(true);
    expect(isSpoiler({ spoiler: 1 }, 1)).toBe(false);
    expect(isSpoiler({ spoiler: 2 }, 1)).toBe(true);
  });
});
