export type SpoilerLevel = 0 | 1 | 2;

/** Highest spoiler level that may be shown at all. Level-2 items only appear at level 2. */
export function visibleBySpoiler<T extends { spoiler: number }>(
  items: T[],
  level: SpoilerLevel,
): T[] {
  return items.filter((item) => !(item.spoiler >= 2 && level < 2));
}

/** Whether an item (already visible) should be blurred/hidden behind a spoiler veil. */
export function isSpoiler(item: { spoiler: number }, level: SpoilerLevel): boolean {
  return item.spoiler > level;
}
