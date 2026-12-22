export type EntityKind = 'v' | 'r' | 'c' | 's' | 'p' | 'g' | 'i' | 'u';

const PATH_KINDS = new Set<EntityKind>(['v', 'r', 'c', 's', 'p', 'g', 'i']);

export function parseVndbId(s: string): { kind: EntityKind; num: number } | null {
  const m = /^([vrcspgiu])(\d+(?:\.\d+)?)$/.exec(s);
  if (!m) return null;
  const num = Number(m[2]);
  if (!Number.isFinite(num)) return null;
  return { kind: m[1] as EntityKind, num };
}

export function entityPath(id: string): string | null {
  const parsed = parseVndbId(id);
  if (!parsed) return null;
  if (!PATH_KINDS.has(parsed.kind)) return null;
  return `/${parsed.kind}/${parsed.num}`;
}

/** Format a route parameter back into a canonical VNDB id, e.g. ('v', '17') -> 'v17'. */
export function toVndbId(kind: EntityKind, n: string | number): string {
  return `${kind}${n}`;
}
