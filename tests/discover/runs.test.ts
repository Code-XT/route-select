import { beforeEach, describe, expect, it } from 'vitest';
import {
  RUNS_KEY,
  deleteRun,
  loadRun,
  loadRuns,
  saveRun,
  startRun,
  visit,
  type Node,
} from '../../src/discover/runs';

function node(id: string, label = id): Node {
  return { id, kind: id.startsWith('q') ? 'quote' : 'v', label };
}

describe('runs', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('startRun seeds a single-node run at index 0', () => {
    const run = startRun(node('v1', 'One'));
    expect(run.nodes).toHaveLength(1);
    expect(run.current).toBe(0);
    expect(run.edges).toEqual([]);
    expect(typeof run.id).toBe('string');
    expect(typeof run.startedAt).toBe('number');
  });

  it('visit adds a new node and edge, moving current', () => {
    const a = node('v1', 'One');
    const b = node('v2', 'Two');
    const run = visit(startRun(a), b, 0);
    expect(run.nodes.map((n) => n.id)).toEqual(['v1', 'v2']);
    expect(run.edges).toEqual([[0, 1]]);
    expect(run.current).toBe(1);
  });

  it('visit with an existing id adds an edge but no node', () => {
    const a = node('v1', 'One');
    const b = node('v2', 'Two');
    let run = startRun(a);
    run = visit(run, b, 0);
    run = visit(run, a, 1);
    expect(run.nodes.map((n) => n.id)).toEqual(['v1', 'v2']);
    expect(run.edges).toEqual([
      [0, 1],
      [1, 0],
    ]);
    expect(run.current).toBe(0);
  });

  it('does not duplicate the same directed edge', () => {
    const a = node('v1', 'One');
    const b = node('v2', 'Two');
    let run = startRun(a);
    run = visit(run, b, 0);
    run = visit(run, a, 1);
    run = visit(run, b, 0);
    expect(run.nodes).toHaveLength(2);
    expect(run.edges).toEqual([
      [0, 1],
      [1, 0],
    ]);
    expect(run.current).toBe(1);
  });

  it('persists runs and keeps the last 10', () => {
    for (let i = 1; i <= 11; i += 1) {
      const run = visit(startRun(node(`v${i}`, `Run ${i}`)), node(`c${i}`, `Char ${i}`), 0);
      // Ensure distinct timestamps for ordering.
      saveRun({ ...run, startedAt: 1000 + i });
    }
    const all = loadRuns();
    expect(all).toHaveLength(10);
    expect(all[0].nodes[0].id).toBe('v2');
    expect(all[9].nodes[0].id).toBe('v11');
    expect(loadRun()?.id).toBe(all[9].id);
    const raw = JSON.parse(localStorage.getItem(RUNS_KEY) ?? '[]') as unknown[];
    expect(raw).toHaveLength(10);
  });

  it('saveRun updates an existing run in place rather than appending a duplicate', () => {
    const run = startRun(node('v1'));
    saveRun(run);
    const updated = visit(run, node('v2'), 0);
    saveRun(updated);
    expect(loadRuns()).toHaveLength(1);
    expect(loadRuns()[0].nodes).toHaveLength(2);
  });

  it('deleteRun removes only the matching run and updates loadRun', () => {
    const older = { ...startRun(node('v1', 'One')), startedAt: 1000 };
    const newer = { ...startRun(node('v2', 'Two')), startedAt: 2000 };
    saveRun(older);
    saveRun(newer);
    deleteRun(older.id);
    expect(loadRuns().map((r) => r.id)).toEqual([newer.id]);
    expect(loadRun()?.id).toBe(newer.id);
  });

  it('handles corrupt storage gracefully', () => {
    localStorage.setItem(RUNS_KEY, '{nope');
    expect(loadRuns()).toEqual([]);
    expect(loadRun()).toBeNull();
  });
});
