export interface Visit {
  path: string;
  title: string;
  kind: string;
  at: number;
}

export const HISTORY_KEY = 'rs-history-v1';
const MAX = 100;

export function getHistory(): Visit[] {
  try {
    if (typeof window === 'undefined') return [];
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (v): v is Visit =>
        Boolean(v) &&
        typeof v === 'object' &&
        typeof (v as Visit).path === 'string' &&
        typeof (v as Visit).title === 'string',
    );
  } catch {
    return [];
  }
}

export function recordVisit(visit: { path: string; title: string; kind: string }): Visit[] {
  const existing = getHistory();
  const at = Date.now();
  let next: Visit[];
  const last = existing[0];
  if (last && (last.path === visit.path || (last.kind === 'search' && visit.kind === 'search'))) {
    // Repeats collapse into one line, and so does a search refined as it is typed.
    next = [{ ...visit, at }, ...existing.slice(1)];
  } else {
    next = [{ ...visit, at }, ...existing];
  }
  next = next.slice(0, MAX);
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

/** Drops one kind of page from the backlog; list pages carry private label names. */
export function forgetVisits(kind: string): void {
  try {
    const kept = getHistory().filter((v) => v.kind !== kind);
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(kept));
  } catch {
    // ignore storage errors
  }
}
