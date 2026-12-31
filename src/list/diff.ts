import type { UlistEntry } from '../api/types';

export interface EntryDraft {
  labels: number[];
  /** UI scale 1–10 */
  vote: number | null;
  notes: string;
  started: string | null;
  finished: string | null;
}

const RESERVED_LABELS = new Set([0, 7]);

export function toDraft(e: UlistEntry | null): EntryDraft {
  if (!e) {
    return { labels: [], vote: null, notes: '', started: null, finished: null };
  }
  return {
    labels: (e.labels ?? []).map((l) => l.id).filter((id) => !RESERVED_LABELS.has(id)),
    vote: e.vote == null ? null : e.vote / 10,
    notes: e.notes ?? '',
    started: e.started || null,
    finished: e.finished || null,
  };
}

/** UI vote (1–10, halves and tenths allowed) to VNDB's 10–100 scale. */
export function apiVote(vote: number | null): number | null {
  return vote == null ? null : Math.round(vote * 10);
}

function filterLabels(labels: number[]): number[] {
  return [...new Set(labels)].filter((id) => Number.isInteger(id) && id >= 1 && !RESERVED_LABELS.has(id));
}

/**
 * Compute a minimal PATCH body from two drafts. Only changed fields appear;
 * labels are added/removed individually so existing labels/notes/dates are never wiped.
 */
export function diffEntry(before: EntryDraft, after: EntryDraft): Record<string, unknown> | null {
  const body: Record<string, unknown> = {};

  const beforeLabels = filterLabels(before.labels);
  const afterLabels = filterLabels(after.labels);
  const added = afterLabels.filter((id) => !beforeLabels.includes(id));
  const removed = beforeLabels.filter((id) => !afterLabels.includes(id));
  if (added.length) body.labels_set = added;
  if (removed.length) body.labels_unset = removed;

  // Compared on VNDB's 10–100 scale: votes such as 7.5 are real and must survive.
  const beforeVote = apiVote(before.vote);
  const afterVote = apiVote(after.vote);
  if (beforeVote !== afterVote) {
    body.vote = afterVote;
  }

  const beforeNotes = before.notes ?? '';
  const afterNotes = after.notes ?? '';
  if (beforeNotes !== afterNotes) {
    body.notes = afterNotes === '' ? null : afterNotes;
  }

  const beforeStarted = before.started || null;
  const afterStarted = after.started || null;
  if (beforeStarted !== afterStarted) body.started = afterStarted;

  const beforeFinished = before.finished || null;
  const afterFinished = after.finished || null;
  if (beforeFinished !== afterFinished) body.finished = afterFinished;

  return Object.keys(body).length ? body : null;
}
