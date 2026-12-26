import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildRouteFilters,
  pickEnding,
  ROUTE_RESULT_FIELDS,
} from '../../src/discover/routeFilters';
import { findChoice, routeScript, type RouteChoice } from '../../src/discover/routeScript';
import type { UlistEntry, Vn } from '../../src/api/types';

function pick(stepId: string, key: string): RouteChoice {
  const step = routeScript.find((s) => s.id === stepId);
  const choice = step?.choices.find((c) => c.key === key);
  if (!choice) throw new Error(`Missing choice ${stepId}/${key}`);
  return choice;
}

function vn(id: string, opts: Partial<Vn> = {}): Vn {
  return {
    id,
    title: `Title ${id}`,
    alttitle: null,
    image: null,
    rating: 80,
    votecount: 100,
    released: '2020-01-01',
    length: 3,
    length_minutes: 1200,
    developers: [],
    ...opts,
  };
}

function listEntry(id: string): UlistEntry {
  return {
    id,
    vote: null,
    notes: null,
    started: null,
    finished: null,
    added: 1,
    lastmod: 1,
    labels: [],
    vn: vn(id),
  };
}

function showImage() {
  return {
    id: 'img',
    url: 'https://t.vndb.org/cv/1.jpg',
    dims: [256, 360] as [number, number],
    sexual: 0.1,
    violence: 0,
    votecount: 2,
  };
}

describe('routeScript', () => {
  it('has five steps with keyed choices, Yuzu lines and replies', () => {
    expect(routeScript).toHaveLength(5);
    expect(routeScript.map((s) => s.id)).toEqual(['mood', 'length', 'era', 'fame', 'language']);
    for (const step of routeScript) {
      expect(step.lines.length).toBeGreaterThanOrEqual(1);
      expect(step.choices.length).toBeGreaterThanOrEqual(2);
      for (const choice of step.choices) {
        expect(choice.label.length).toBeGreaterThan(0);
        expect(choice.reply.length).toBeGreaterThan(0);
      }
    }
  });
});

describe('buildRouteFilters', () => {
  it('ANDs cry, long, any era, gem and english with the base vote floor', () => {
    const picks = [
      pick('mood', 'cry'),
      pick('length', 'long'),
      pick('era', 'any'),
      pick('fame', 'gem'),
      pick('language', 'english'),
    ];
    expect(buildRouteFilters(picks)).toEqual([
      'and',
      ['tag', '=', ['g596', 0, 0]],
      [
        'or',
        ['length', '=', 4],
        ['length', '=', 5],
      ],
      ['votecount', '>=', 30],
      ['votecount', '<=', 300],
      ['rating', '>=', 75],
      ['lang', '=', 'en'],
      ['votecount', '>=', 10],
    ]);
  });

  it('surprise adds nothing beyond later picks and the vote floor', () => {
    const surprise = pick('mood', 'surprise');
    const either = pick('fame', 'either');
    const anyLang = pick('language', 'any');
    expect(surprise.filters).toEqual([]);
    const filters = buildRouteFilters([surprise, either, anyLang]);
    expect(filters).toEqual(['votecount', '>=', 10]);
  });

  it('never produces an and with fewer than two children', () => {
    expect(buildRouteFilters([])).toEqual(['votecount', '>=', 10]);
    expect(buildRouteFilters([pick('mood', 'surprise')])).toEqual(['votecount', '>=', 10]);

    const only = buildRouteFilters([pick('mood', 'cry')]);
    expect(Array.isArray(only)).toBe(true);
    expect(only[0]).toBe('and');
    expect(only.length).toBeGreaterThanOrEqual(3);
  });

  it('maps the warm mood to Slice of Life and Friendship tags', () => {
    expect(buildRouteFilters([pick('mood', 'warm')])).toEqual([
      'and',
      ['tag', '=', ['g454', 0, 0]],
      ['tag', '=', ['g710', 0, 0]],
      ['votecount', '>=', 10],
    ]);
  });

  it('reads any tag from either the OR headache filter or a single tag', () => {
    const filters = buildRouteFilters([pick('mood', 'headhurt')]);
    expect(filters).toEqual([
      'and',
      ['or', ['tag', '=', ['g19', 0, 0]], ['tag', '=', ['g349', 0, 0]]],
      ['votecount', '>=', 10],
    ]);
    expect(findChoice('scary')?.filters).toEqual([['tag', '=', ['g7', 0, 0]]]);
    expect(findChoice('romance')?.filters).toEqual([['tag', '=', ['g96', 0, 0]]]);
  });

  it('requests description and tags in the result fields', () => {
    expect(ROUTE_RESULT_FIELDS).toContain('description');
    expect(ROUTE_RESULT_FIELDS).toContain('tags{');
  });
});

describe('pickEnding', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('returns null for an empty result list', () => {
    expect(pickEnding([], undefined, () => 0)).toBeNull();
  });

  it('skips entries already on the user list', () => {
    const results = [vn('v1'), vn('v2'), vn('v3')];
    const byVn = new Map([
      ['v1', listEntry('v1')],
      ['v2', listEntry('v2')],
    ]);
    expect(pickEnding(results, byVn, () => 0)?.id).toBe('v3');
  });

  it('returns null when every candidate is already on the list', () => {
    const results = [vn('v1'), vn('v2')];
    const byVn = new Map(results.map((v) => [v.id, listEntry(v.id)]));
    expect(pickEnding(results, byVn, () => 0)).toBeNull();
  });

  it('prefers candidates whose cover passes the show policy', () => {
    const hidden = vn('v1', {
      image: { ...showImage(), sexual: 2, violence: 0 },
    });
    const blurred = vn('v2', {
      image: { ...showImage(), sexual: 1 },
    });
    const shown = vn('v3', { image: showImage() });
    for (const roll of [0, 0.5, 0.99]) {
      expect(pickEnding([hidden, blurred, shown], undefined, () => roll)?.id).toBe('v3');
    }
  });

  it('falls back to all candidates when none has a show cover', () => {
    const results = [vn('v1'), vn('v2')];
    expect(pickEnding(results, undefined, () => 0)?.id).toBe('v1');
    expect(pickEnding(results, undefined, () => 0.9)?.id).toBe('v2');
  });
});
