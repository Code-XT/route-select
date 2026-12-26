import type { Character, Producer, Quote, Staff, Trait, Vn, VnTag } from '../api/types';
import { relationLabel } from '../content/labels';
import { getSettings } from '../settings/settings';

export type NodeKind = 'quote' | 'v' | 'c' | 's' | 'p' | 'g' | 'i';

export interface Node {
  id: string;
  kind: NodeKind;
  label: string;
}

export interface Hop {
  label: string;
  kicker: string;
  target: Node | 'random';
}

const RANDOM_HOP: Hop = {
  label: 'Somewhere random',
  kicker: 'RANDOM',
  target: 'random',
};

function shuffle<T>(items: T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function vnNode(vn: Pick<Vn, 'id' | 'title'>): Node {
  return { id: vn.id, kind: 'v', label: vn.title || vn.id };
}

function characterNode(character: Pick<Character, 'id' | 'name'>): Node {
  return { id: character.id, kind: 'c', label: character.name || character.id };
}

function staffNode(staff: { id: string; name: string }): Node {
  return { id: staff.id, kind: 's', label: staff.name || staff.id };
}

function producerNode(producer: { id: string; name: string }): Node {
  return { id: producer.id, kind: 'p', label: producer.name || producer.id };
}

function tagNode(tag: { id: string; name: string }): Node {
  return { id: tag.id, kind: 'g', label: tag.name || tag.id };
}

function traitNode(trait: { id: string; name: string }): Node {
  return { id: trait.id, kind: 'i', label: trait.name || trait.id };
}

function asRecord(data: unknown): Record<string, unknown> {
  return data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
}

function unwrap<T>(data: unknown, key: string, looksLike: (value: T) => boolean): T | null {
  const rec = asRecord(data);
  const inner = rec[key];
  if (inner && typeof inner === 'object' && looksLike(inner as T)) return inner as T;
  if (looksLike(data as T)) return data as T;
  return null;
}

function ensureAtLeastThree(hops: Hop[]): Hop[] {
  while (hops.length < 3) {
    hops.push({ ...RANDOM_HOP, label: 'Another random thread' });
  }
  return hops.slice(0, 5);
}

function randomAsLast(others: Hop[]): Hop[] {
  return [...others.slice(0, 4), RANDOM_HOP].slice(0, 5);
}

function nonSpoilerTags(tags: VnTag[] | undefined, level: number): VnTag[] {
  return (tags ?? []).filter(
    (tag) => tag.spoiler <= level && !(level === 0 && (tag as { sexual?: boolean }).sexual),
  );
}

function nonSpoilerTraits(traits: Trait[] | undefined, level: number): Trait[] {
  return (traits ?? []).filter(
    (trait) => (trait.spoiler ?? 0) <= level && !(level === 0 && trait.sexual),
  );
}

function vnHops(node: Node, data: unknown, rng: () => number): Hop[] {
  const rec = asRecord(data);
  const vn = unwrap<Vn>(data, 'vn', (v) => Boolean(v) && typeof v.title === 'string');
  const characters = Array.isArray(rec.characters) ? (rec.characters as Character[]) : [];
  if (!vn) return ensureAtLeastThree([RANDOM_HOP]);

  const level = getSettings().spoilerLevel;
  const pool: Hop[] = [];

  for (const character of characters.slice(0, 2)) {
    pool.push({
      label: character.name,
      kicker: 'CHARACTER',
      target: characterNode(character),
    });
  }

  const credits = vn.staff ?? [];
  if (credits.length > 0) {
    const scenario =
      credits.find((c) => c.role === 'scenario') ??
      credits.find((c) => c.role === 'writer') ??
      credits[0];
    pool.push({
      label: scenario.name,
      kicker: scenario.role === 'scenario' ? 'SCENARIO' : 'STAFF',
      target: staffNode(scenario),
    });
  }

  const developer = vn.developers?.[0];
  if (developer) {
    pool.push({
      label: developer.name,
      kicker: 'DEVELOPER',
      target: producerNode(developer),
    });
  }

  const tags = nonSpoilerTags(vn.tags, level);
  if (tags.length > 0) {
    const tag = tags.find((t) => !t.lie) ?? tags[0];
    pool.push({ label: tag.name, kicker: 'TAG', target: tagNode(tag) });
  }

  const relation = vn.relations?.[0];
  if (relation) {
    pool.push({
      label: relation.title || relation.id,
      kicker: relationLabel(relation.relation) || 'RELATION',
      target: vnNode({ id: relation.id, title: relation.title || relation.id }),
    });
  }

  const picked = shuffle(pool, rng).slice(0, 3);
  const lockIn: Hop = {
    label: `Lock in: ${vn.title}`,
    kicker: 'VN ★',
    target: node,
  };

  const hops: Hop[] = [lockIn, RANDOM_HOP, ...picked];
  return ensureAtLeastThree(hops);
}

function quoteHops(data: unknown): Hop[] {
  const quote = unwrap<Quote>(
    data,
    'quote',
    (q) => Boolean(q) && typeof q.quote === 'string' && typeof q.id === 'string',
  );
  if (!quote) return ensureAtLeastThree([RANDOM_HOP]);
  const hops: Hop[] = [];
  if (quote.vn?.id) {
    hops.push({
      label: quote.vn.title || quote.vn.id,
      kicker: 'VISUAL NOVEL',
      target: vnNode({ id: quote.vn.id, title: quote.vn.title || quote.vn.id }),
    });
  }
  if (quote.character?.id) {
    hops.push({
      label: quote.character.name || quote.character.id,
      kicker: 'CHARACTER',
      target: characterNode({ id: quote.character.id, name: quote.character.name || quote.character.id }),
    });
  }
  return ensureAtLeastThree(randomAsLast(hops));
}

function characterHops(data: unknown, rng: () => number): Hop[] {
  const rec = asRecord(data);
  const character = unwrap<Character>(
    data,
    'character',
    (c) => Boolean(c) && typeof c.name === 'string' && typeof c.id === 'string',
  );
  if (!character) return ensureAtLeastThree([RANDOM_HOP]);

  const level = getSettings().spoilerLevel;
  const pool: Hop[] = [];

  const visibleVns = (character.vns ?? []).filter((v) => (v.spoiler ?? 0) <= level);
  for (const v of visibleVns.slice(0, 2)) {
    const title = (v as { title?: string }).title ?? v.id;
    pool.push({
      label: title,
      kicker: 'VISUAL NOVEL',
      target: vnNode({ id: v.id, title }),
    });
  }

  for (const trait of nonSpoilerTraits(character.traits, level).slice(0, 2)) {
    pool.push({ label: trait.name, kicker: 'TRAIT', target: traitNode(trait) });
  }

  // Voice actors: either a pre-fetched Vn[] with va credits or a direct list.
  const vaVns = Array.isArray(rec.voiceActors) ? (rec.voiceActors as Vn[]) : [];
  const seenVa = new Set<string>();
  for (const v of vaVns) {
    for (const credit of v.va ?? []) {
      if (credit.character?.id !== character.id) continue;
      const staff = credit.staff;
      if (!staff?.id || seenVa.has(staff.id)) continue;
      seenVa.add(staff.id);
      pool.push({ label: staff.name, kicker: 'VOICE', target: staffNode(staff) });
      break;
    }
    if (seenVa.size >= 1) break;
  }

  const picked = shuffle(pool, rng).slice(0, 4);
  return ensureAtLeastThree(randomAsLast(picked));
}

function linkedVnHops(data: unknown): Hop[] {
  const rec = asRecord(data);
  const vns = Array.isArray(rec.vns) ? (rec.vns as Vn[]) : [];
  const hops: Hop[] = vns.slice(0, 2).map((v) => ({
    label: v.title,
    kicker: 'VISUAL NOVEL',
    target: vnNode(v),
  }));
  return ensureAtLeastThree(randomAsLast(hops));
}

function linkedCharacterHops(data: unknown): Hop[] {
  const rec = asRecord(data);
  const characters = Array.isArray(rec.characters) ? (rec.characters as Character[]) : [];
  const hops: Hop[] = characters.slice(0, 2).map((c) => ({
    label: c.name,
    kicker: 'CHARACTER',
    target: characterNode(c),
  }));
  return ensureAtLeastThree(randomAsLast(hops));
}

/**
 * Build 3–5 wandering hops for the current entity. Every list includes a
 * random hop, VNs additionally get a "Lock in" hop targeting themselves, and
 * spoiler tags/traits above the user's spoiler level are never offered.
 */
export function hopsFor(node: Node, data: unknown, rng: () => number = Math.random): Hop[] {
  switch (node.kind) {
    case 'v':
      return vnHops(node, data, rng);
    case 'quote':
      return quoteHops(data);
    case 'c':
      return characterHops(data, rng);
    case 's':
    case 'p': {
      const rec = asRecord(data);
      const entity = node.kind === 's'
        ? unwrap<Staff>(data, 'staff', (s) => Boolean(s) && typeof s.name === 'string')
        : unwrap<Producer>(data, 'producer', (p) => Boolean(p) && typeof p.name === 'string');
      if (!entity && !Array.isArray(rec.vns)) return ensureAtLeastThree([RANDOM_HOP]);
      return linkedVnHops(data);
    }
    case 'g':
      return linkedVnHops(data);
    case 'i':
      return linkedCharacterHops(data);
    default:
      return [RANDOM_HOP];
  }
}

