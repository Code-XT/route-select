import { describe, expect, it } from 'vitest';
import { diffEntry, toDraft, type EntryDraft } from '../../src/list/diff';
import type { UlistEntry } from '../../src/api/types';

const base: EntryDraft = { labels: [1], vote: null, notes: '', started: null, finished: null };

describe('diffEntry', () => {
  it('only notes changed', () => {
    expect(diffEntry(base, { ...base, notes: 'x' })).toEqual({ notes: 'x' });
  });

  it('labels [1] -> [2]', () => {
    expect(diffEntry(base, { ...base, labels: [2] })).toEqual({
      labels_set: [2],
      labels_unset: [1],
    });
  });

  it('vote null -> 9 and 9 -> null', () => {
    expect(diffEntry(base, { ...base, vote: 9 })).toEqual({ vote: 90 });
    expect(diffEntry({ ...base, vote: 9 }, { ...base, vote: null })).toEqual({ vote: null });
  });

  it('clearing finished date sends null', () => {
    expect(diffEntry({ ...base, finished: '2026-12-01' }, { ...base, finished: null })).toEqual({
      finished: null,
    });
  });

  it('no change gives null', () => {
    expect(diffEntry(base, { ...base, labels: [1] })).toBeNull();
  });

  it('never emits label 7 or 0', () => {
    expect(diffEntry(base, { ...base, labels: [7, 0] })).toEqual({ labels_unset: [1] });
    expect(diffEntry({ ...base, labels: [7, 0] }, { ...base, labels: [7] })).toBeNull();
  });

  it('clears notes with null when emptied', () => {
    expect(diffEntry({ ...base, notes: 'x' }, { ...base, notes: '' })).toEqual({ notes: null });
  });

  it('only started changed', () => {
    expect(diffEntry(base, { ...base, started: '2026-12-02' })).toEqual({
      started: '2026-12-02',
    });
  });
});

describe('toDraft', () => {
  it('maps an API entry into a UI draft', () => {
    const entry: UlistEntry = {
      id: 'v17',
      vote: 80,
      notes: 'hi',
      started: '2026-01-01',
      finished: null,
      added: 1,
      lastmod: 2,
      labels: [
        { id: 1, label: 'Playing' },
        { id: 7, label: 'Voted' },
      ],
      vn: { id: 'v17', title: 'x', alttitle: null, image: null, rating: null, votecount: 0, released: null },
    };
    expect(toDraft(entry)).toEqual({
      labels: [1],
      vote: 8,
      notes: 'hi',
      started: '2026-01-01',
      finished: null,
    });
  });

  it('maps null entry to empty draft', () => {
    expect(toDraft(null)).toEqual({
      labels: [],
      vote: null,
      notes: '',
      started: null,
      finished: null,
    });
  });

  it('tells 7.5 from 8 and leaves 7.5 alone when it did not change', () => {
    const base = { labels: [], notes: '', started: null, finished: null };
    expect(diffEntry({ ...base, vote: 7.5 }, { ...base, vote: 8 })).toEqual({ vote: 80 });
    expect(diffEntry({ ...base, vote: 7.5 }, { ...base, vote: 7.5, notes: 'x' })).toEqual({ notes: 'x' });
  });
});
