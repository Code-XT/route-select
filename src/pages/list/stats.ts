import type { UlistEntry } from '../../api/types';

export interface ListStats {
  total: number;
  finished: number;
  hours: number;
  avgVote: number | null;
}

export function listStats(entries: UlistEntry[]): ListStats {
  let finished = 0;
  let minutes = 0;
  let voteSum = 0;
  let voteCount = 0;

  for (const entry of entries) {
    if ((entry.labels ?? []).some((label) => label.id === 2)) finished += 1;
    minutes += entry.vn?.length_minutes ?? 0;
    if (entry.vote != null) {
      voteSum += entry.vote;
      voteCount += 1;
    }
  }

  return {
    total: entries.length,
    finished,
    hours: Math.round(minutes / 60),
    avgVote: voteCount > 0 ? Math.round(voteSum / voteCount) / 10 : null,
  };
}
