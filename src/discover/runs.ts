export interface Node {
  id: string;
  kind: 'quote' | 'v' | 'c' | 's' | 'p' | 'g' | 'i';
  label: string;
}

export interface Run {
  id: string;
  nodes: Node[];
  edges: [number, number][];
  current: number;
  startedAt: number;
}

export const RUNS_KEY = 'rs-runs-v1';

const MAX_RUNS = 10;

function newRunId(): string {
  return `run-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function startRun(from: Node): Run {
  return {
    id: newRunId(),
    nodes: [from],
    edges: [],
    current: 0,
    startedAt: Date.now(),
  };
}

/**
 * Move to a node. Existing nodes are reused (index kept, not duplicated) and
 * an edge from the previous position is recorded unless it already exists in
 * that direction. The new current node becomes the target.
 */
export function visit(run: Run, node: Node, fromIndex: number): Run {
  const existing = run.nodes.findIndex((n) => n.id === node.id);
  const targetIndex = existing >= 0 ? existing : run.nodes.length;
  const nodes = existing >= 0 ? run.nodes : [...run.nodes, node];

  const validFrom = fromIndex >= 0 && fromIndex < run.nodes.length;
  let edges = run.edges;
  if (validFrom && fromIndex !== targetIndex) {
    const exists = run.edges.some(([a, b]) => a === fromIndex && b === targetIndex);
    if (!exists) edges = [...run.edges, [fromIndex, targetIndex]];
  }

  return { ...run, nodes, edges, current: targetIndex };
}

function readRuns(): Run[] {
  try {
    if (typeof window === 'undefined') return [];
    const raw = window.localStorage.getItem(RUNS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (r): r is Run =>
        typeof r === 'object' &&
        r !== null &&
        typeof (r as Run).id === 'string' &&
        Array.isArray((r as Run).nodes) &&
        Array.isArray((r as Run).edges) &&
        typeof (r as Run).startedAt === 'number',
    );
  } catch {
    return [];
  }
}

function writeRuns(runs: Run[]): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(RUNS_KEY, JSON.stringify(runs));
  } catch {
    // Storage may be unavailable; wandering still works for this visit.
  }
}

/** Save a run, replacing an earlier copy with the same id and keeping the last 10. */
export function saveRun(run: Run): void {
  const runs = readRuns();
  const without = runs.filter((r) => r.id !== run.id);
  without.push(run);
  without.sort((a, b) => a.startedAt - b.startedAt);
  writeRuns(without.slice(-MAX_RUNS));
}

/** Remove a stored run by id. */
export function deleteRun(id: string): void {
  writeRuns(readRuns().filter((r) => r.id !== id));
}

/** All stored runs, oldest first. */
export function loadRuns(): Run[] {
  return readRuns();
}

/** The most recent stored run, if any. */
export function loadRun(): Run | null {
  const runs = readRuns();
  return runs.length > 0 ? runs[runs.length - 1] : null;
}
