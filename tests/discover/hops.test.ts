import { beforeEach, describe, expect, it } from 'vitest';
import { hopsFor, type Node } from '../../src/discover/hops';
import { updateSettings } from '../../src/settings/settings';
import type { Character, Quote, Staff, Tag, Trait, Vn } from '../../src/api/types';

function vn(overrides: Partial<Vn> = {}): Vn {
  return {
    id: 'v17',
    title: "Summer's Second Act",
    alttitle: null,
    image: null,
    rating: 820,
    votecount: 500,
    released: '2019-08-23',
    length: 4,
    length_minutes: 1800,
    staff: [
      { id: 's1', name: 'Background Artist', role: 'art' },
      { id: 's2', name: 'Scenario Writer', role: 'scenario' },
    ],
    developers: [{ id: 'p1', name: 'Studio One' }],
    tags: [
      { id: 'g7', name: 'Horror', spoiler: 0, rating: 2.5 },
      { id: 'g99', name: 'Major Twist', spoiler: 2, rating: 3 },
      { id: 'g98', name: 'Minor Twist', spoiler: 1, rating: 2.9 },
    ],
    relations: [{ id: 'v12', title: 'Encore', relation: 'sequel' }],
    ...overrides,
  };
}

const VN_NODE: Node = { id: 'v17', kind: 'v', label: "Summer's Second Act" };

describe('hopsFor', () => {
  beforeEach(() => {
    localStorage.clear();
    updateSettings({ spoilerLevel: 0 });
  });

  it('returns 3-5 hops for a VN, including Lock in and random', () => {
    const hops = hopsFor(VN_NODE, vn(), () => 0.3);
    expect(hops.length).toBeGreaterThanOrEqual(3);
    expect(hops.length).toBeLessThanOrEqual(5);
    const lock = hops.find((h) => h.kicker === 'VN ★');
    expect(lock).toBeDefined();
    expect(lock?.target).toEqual(VN_NODE);
    expect(lock?.label).toMatch(/lock in/i);
    expect(hops.some((h) => h.target === 'random')).toBe(true);
  });

  it('never includes a spoiler tag at level 0', () => {
    for (const roll of [0, 0.25, 0.5, 0.75, 0.99]) {
      const hops = hopsFor(VN_NODE, vn(), () => roll);
      const labels = hops.map((h) => h.label);
      expect(labels).not.toContain('Major Twist');
      expect(labels).not.toContain('Minor Twist');
    }
    const atLevel2 = hopsFor(VN_NODE, vn(), () => 0.3);
    expect(atLevel2.some((h) => h.label === 'Major Twist' || h.label === 'Minor Twist' || h.label === 'Horror')).toBe(true);
  });

  it('prefers a scenario credit over other staff', () => {
    // With rng 0 the shuffle keeps pool order; staff is the first pool entry.
    const hops = hopsFor(VN_NODE, vn({ developers: [], tags: [], relations: [] }), () => 0);
    const staffHop = hops.find((h) => h.target !== 'random' && typeof h.target === 'object' && h.target.kind === 's');
    expect(staffHop?.label).toBe('Scenario Writer');
    expect(staffHop?.kicker).toBe('SCENARIO');
  });

  it('caps characters at two and includes them when provided', () => {
    const characters: Character[] = [
      { id: 'c1', name: 'Haruka', original: null, image: null, traits: [], vns: [] },
      { id: 'c2', name: 'Mio', original: null, image: null, traits: [], vns: [] },
      { id: 'c3', name: 'Rin', original: null, image: null, traits: [], vns: [] },
    ];
    const hops = hopsFor(VN_NODE, { vn: vn(), characters }, () => 0.1);
    expect(hops.length).toBeLessThanOrEqual(5);
    const charHops = hops.filter(
      (h) => typeof h.target === 'object' && h.target.kind === 'c',
    );
    expect(charHops.length).toBeLessThanOrEqual(2);
  });

  it('builds quote hops to its VN and character plus random', () => {
    const quote: Quote = {
      id: 'q9',
      quote: 'Every route is a promise.',
      vn: { id: 'v17', title: "Summer's Second Act" },
      character: { id: 'c123', name: 'Haruka Minase' },
    };
    const node: Node = { id: 'q9', kind: 'quote', label: quote.quote };
    const hops = hopsFor(node, quote, () => 0.5);
    expect(hops).toHaveLength(3);
    expect(hops.some((h) => h.target !== 'random' && h.target.id === 'v17')).toBe(true);
    expect(hops.some((h) => h.target !== 'random' && h.target.id === 'c123')).toBe(true);
    expect(hops.some((h) => h.target === 'random')).toBe(true);
  });

  it('builds character hops to VNs, non-spoiler traits, voice actor and random', () => {
    const character: Character = {
      id: 'c123',
      name: 'Haruka Minase',
      original: null,
      image: null,
      traits: [
        { id: 'i1', name: 'Blue Eyes', spoiler: 0, group_id: null, group_name: null },
        { id: 'i2', name: 'Secret Past', spoiler: 2, group_id: null, group_name: null },
        { id: 'i3', name: 'Twin Tails', spoiler: 0, group_id: null, group_name: null },
      ],
      vns: [
        { id: 'v17', title: "Summer's Second Act", spoiler: 0 },
        { id: 'v12', title: 'Encore', spoiler: 0 },
        { id: 'v13', title: 'Third', spoiler: 0 },
      ],
    };
    const voiceActors: Vn[] = [
      {
        ...vn(),
        va: [
          { character: { id: 'c123', name: 'Haruka' }, staff: { id: 's9', name: 'Voice Name' } },
          { character: { id: 'c999', name: 'Other' }, staff: { id: 's8', name: 'Other VA' } },
        ],
      },
    ];
    const node: Node = { id: 'c123', kind: 'c', label: 'Haruka Minase' };
    const hops = hopsFor(node, { character, voiceActors }, () => 0.2);
    expect(hops.length).toBeGreaterThanOrEqual(3);
    expect(hops.length).toBeLessThanOrEqual(5);
    const labels = hops.map((h) => h.label);
    expect(labels).not.toContain('Secret Past');
    expect(labels).toContain('Voice Name');
    expect(labels).not.toContain('Other VA');
    const vnHops = hops.filter((h) => typeof h.target === 'object' && h.target.kind === 'v');
    expect(vnHops.length).toBeLessThanOrEqual(2);
    expect(hops.some((h) => h.target === 'random')).toBe(true);
  });

  it('builds staff, producer, tag and trait hops with random', () => {
    const staff: Staff = { id: 's1', name: 'Writer', original: null, lang: 'ja', gender: null };
    const staffHops = hopsFor(
      { id: 's1', kind: 's', label: 'Writer' },
      { staff, vns: [vn(), vn({ id: 'v12', title: 'Encore' }), vn({ id: 'v13', title: 'Third' })] },
      () => 0.5,
    );
    expect(staffHops.length).toBe(3);
    expect(staffHops.filter((h) => typeof h.target === 'object' && h.target.kind === 'v')).toHaveLength(2);
    expect(staffHops.some((h) => h.target === 'random')).toBe(true);

    const tag: Tag = { id: 'g596', name: 'Nakige' };
    const tagHops = hopsFor({ id: 'g596', kind: 'g', label: 'Nakige' }, { tag, vns: [vn()] }, () => 0.5);
    expect(tagHops.length).toBeGreaterThanOrEqual(3);
    expect(tagHops.some((h) => h.target === 'random')).toBe(true);

    const trait: Trait = { id: 'i1', name: 'Blue Eyes', spoiler: 0, group_id: null, group_name: null };
    const character: Character = { id: 'c1', name: 'Haruka', original: null, image: null, traits: [], vns: [] };
    const traitHops = hopsFor(
      { id: 'i1', kind: 'i', label: 'Blue Eyes' },
      { trait, characters: [character, { ...character, id: 'c2', name: 'Mio' }] },
      () => 0.5,
    );
    expect(traitHops.filter((h) => typeof h.target === 'object' && h.target.kind === 'c')).toHaveLength(2);
    expect(traitHops.some((h) => h.target === 'random')).toBe(true);
  });
});
