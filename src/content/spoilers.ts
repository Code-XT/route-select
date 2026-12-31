export type SpoilerLevel = 0 | 1 | 2;

/** Highest spoiler level that may be shown at all. Level-2 items only appear at level 2. */
export function visibleBySpoiler<T extends { spoiler: number }>(
  items: T[],
  level: SpoilerLevel,
): T[] {
  return items.filter((item) => !(item.spoiler >= 2 && level < 2));
}

const TAG_ORDER: Record<string, number> = { cont: 0, tech: 1, ero: 2 };

/** What a story is about comes first, then how it is built; strongest tags lead. */
export function byRelevance(
  a: { category?: string | null; rating: number },
  b: { category?: string | null; rating: number },
): number {
  const order = (t: { category?: string | null }) => TAG_ORDER[t.category ?? 'cont'] ?? 0;
  return order(a) - order(b) || b.rating - a.rating;
}

/** Whether an item (already visible) should be blurred/hidden behind a spoiler veil. */
export function isSpoiler(item: { spoiler: number }, level: SpoilerLevel): boolean {
  return item.spoiler > level;
}

/**
 * For compact summaries with no room for a veil: only items that are safe to
 * print outright. Sexual traits stay out unless every spoiler is allowed.
 */
export function spoilerFree<T extends { spoiler: number; lie?: boolean; sexual?: boolean }>(
  items: T[] | null | undefined,
  level: SpoilerLevel,
): T[] {
  return (items ?? []).filter(
    (item) => item.spoiler <= level && !item.lie && !(item.sexual && level === 0),
  );
}
