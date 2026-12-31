import { beforeEach, describe, expect, it } from 'vitest';
import { ENDINGS_KEY, endingName, listEndings, unlockEnding } from '../../src/discover/endings';

describe('endingName', () => {
  it('is deterministic for the same seed', () => {
    expect(endingName('v17')).toBe(endingName('v17'));
    expect(endingName('v17')).toMatch(/^The [A-Z][a-z]+ [A-Z][a-z]+ Route$/);
  });

  it('varies across seeds', () => {
    const names = new Set<string>();
    for (let i = 1; i <= 40; i += 1) names.add(endingName(`v${i * 37}`));
    expect(names.size).toBeGreaterThan(10);
  });
});

describe('unlockEnding', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('numbers sequentially and persists', () => {
    const first = unlockEnding({
      name: 'The Slow Rain Route',
      vnId: 'v17',
      title: "Summer's Second Act",
      image: null,
      via: 'route',
    });
    expect(first.no).toBe(1);
    expect(typeof first.at).toBe('number');

    const second = unlockEnding({
      name: 'The Quiet Harbor Route',
      vnId: 'v12',
      title: 'Encore',
      image: null,
      via: 'free',
    });
    expect(second.no).toBe(2);

    const all = listEndings();
    expect(all.map((e) => e.no)).toEqual([1, 2]);
    expect(all.map((e) => e.vnId)).toEqual(['v17', 'v12']);
    expect(all[0]).toMatchObject({ via: 'route', title: "Summer's Second Act" });

    const raw = JSON.parse(localStorage.getItem(ENDINGS_KEY) ?? '[]') as unknown[];
    expect(raw).toHaveLength(2);
  });

  it('keeps one card per visual novel', () => {
    const input = { name: 'A', vnId: 'v17', title: 'Ever17', image: null, via: 'route' as const };
    const first = unlockEnding(input);
    expect(unlockEnding({ ...input, via: 'roll' })).toEqual(first);
    expect(listEndings()).toHaveLength(1);
  });

  it('continues numbering from the stored list and ignores corrupt data', () => {
    localStorage.setItem(ENDINGS_KEY, 'not json');
    expect(listEndings()).toEqual([]);
    const first = unlockEnding({
      name: 'The Lost Bell Route',
      vnId: 'v1',
      title: 'One',
      image: null,
      via: 'roll',
    });
    expect(first.no).toBe(1);
    localStorage.setItem(
      ENDINGS_KEY,
      JSON.stringify([{ no: 4, name: 'x', vnId: 'v2', title: 'Two', image: null, at: 1, via: 'free' }]),
    );
    const next = unlockEnding({
      name: 'The Golden Garden Route',
      vnId: 'v3',
      title: 'Three',
      image: null,
      via: 'free',
    });
    expect(next.no).toBe(5);
  });
});
