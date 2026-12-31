import { describe, expect, it } from 'vitest';
import { spoilerFree } from '../../src/content/spoilers';

const items = [
  { id: 'a', spoiler: 0 },
  { id: 'b', spoiler: 1 },
  { id: 'c', spoiler: 2 },
  { id: 'd', spoiler: 0, lie: true },
  { id: 'e', spoiler: 0, sexual: true },
];

describe('spoilerFree', () => {
  it('keeps only items that are safe to print at level 0', () => {
    expect(spoilerFree(items, 0).map((i) => i.id)).toEqual(['a']);
  });
  it('opens up with the setting but never prints lies', () => {
    expect(spoilerFree(items, 1).map((i) => i.id)).toEqual(['a', 'b', 'e']);
    expect(spoilerFree(items, 2).map((i) => i.id)).toEqual(['a', 'b', 'c', 'e']);
  });
  it('accepts missing lists', () => {
    expect(spoilerFree(null, 0)).toEqual([]);
  });
});
