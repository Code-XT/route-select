import { describe, expect, it } from 'vitest';
import { listStats } from '../../../src/pages/list/stats';
import type { UlistEntry } from '../../../src/api/types';

function entry(
  id: string,
  opts: {
    labels?: { id: number; label: string }[];
    vote?: number | null;
    minutes?: number | null;
  } = {},
): UlistEntry {
  return {
    id,
    vote: opts.vote ?? null,
    notes: null,
    started: null,
    finished: null,
    added: 1,
    lastmod: 1,
    labels: opts.labels ?? [],
    vn: {
      id,
      title: `VN ${id}`,
      alttitle: null,
      image: null,
      rating: null,
      votecount: 0,
      released: null,
      length: null,
      length_minutes: opts.minutes ?? null,
    },
  };
}

describe('listStats', () => {
  it('counts entries, finished, reading hours and average vote', () => {
    const entries = [
      entry('v1', { labels: [{ id: 1, label: 'Playing' }], vote: 80, minutes: 1800 }),
      entry('v2', {
        labels: [
          { id: 2, label: 'Finished' },
          { id: 7, label: 'Voted' },
        ],
        vote: 70,
        minutes: 600,
      }),
      entry('v3', { labels: [{ id: 2, label: 'Finished' }], minutes: null }),
    ];
    expect(listStats(entries)).toEqual({
      total: 3,
      finished: 2,
      hours: 40,
      avgVote: 7.5,
    });
  });

  it('returns null avgVote and 0 hours for an empty list', () => {
    expect(listStats([])).toEqual({ total: 0, finished: 0, hours: 0, avgVote: null });
  });

  it('rounds hours and averages to one decimal on the 1-10 scale', () => {
    const entries = [
      entry('v1', { vote: 85, minutes: 50 }),
      entry('v2', { vote: 90, minutes: 40 }),
      entry('v3', { vote: 70, minutes: 0 }),
    ];
    const stats = listStats(entries);
    expect(stats.hours).toBe(2);
    expect(stats.avgVote).toBe(8.2);
  });
});
