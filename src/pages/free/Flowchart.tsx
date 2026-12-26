import type { Run } from '../../discover/runs';
import styles from './Flowchart.module.css';

export interface FlowchartProps {
  run: Run;
  onSelect: (index: number) => void;
}

interface Point {
  x: number;
  y: number;
  depth: number;
}

const COL_WIDTH = 196;
const ROW_HEIGHT = 78;
const PAD_X = 20;
const PAD_Y = 18;

function truncate(text: string, max = 20): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function layout(run: Run): { points: Point[]; width: number; height: number } {
  const n = run.nodes.length;
  if (n === 0) return { points: [], width: 260, height: 120 };

  const adjacency: number[][] = Array.from({ length: n }, () => []);
  for (const [a, b] of run.edges) {
    if (a < 0 || b < 0 || a >= n || b >= n) continue;
    adjacency[a].push(b);
    adjacency[b].push(a);
  }

  const depth = new Array<number>(n).fill(-1);
  depth[0] = 0;
  const queue = [0];
  while (queue.length > 0) {
    const cur = queue.shift() as number;
    for (const next of adjacency[cur]) {
      if (depth[next] === -1) {
        depth[next] = depth[cur] + 1;
        queue.push(next);
      }
    }
  }
  for (let i = 1; i < n; i += 1) {
    if (depth[i] === -1) depth[i] = depth[i - 1] + 1;
  }

  const perDepth = new Map<number, number[]>();
  depth.forEach((d, i) => {
    const arr = perDepth.get(d) ?? [];
    arr.push(i);
    perDepth.set(d, arr);
  });

  const maxPerRow = Math.max(...[...perDepth.values()].map((arr) => arr.length));
  const maxDepth = Math.max(...depth);
  const width = Math.max(260, maxPerRow * COL_WIDTH + PAD_X * 2);
  const height = (maxDepth + 1) * ROW_HEIGHT + PAD_Y * 2 + 8;

  const points: Point[] = depth.map((d, i) => {
    const row = perDepth.get(d) ?? [i];
    const pos = row.indexOf(i);
    const x = width / 2 + (pos - (row.length - 1) / 2) * COL_WIDTH;
    const y = PAD_Y + 24 + d * ROW_HEIGHT;
    return { x, y, depth: d };
  });

  return { points, width, height };
}

export function Flowchart({ run, onSelect }: FlowchartProps) {
  const { points, width, height } = layout(run);

  return (
    <div className={styles.wrap}>
      <svg
        className={styles.svg}
        viewBox={`0 0 ${width} ${height}`}
        role="group"
        aria-label="Route flowchart"
      >
        {run.edges.map(([a, b], i) => {
          const from = points[a];
          const to = points[b];
          if (!from || !to) return null;
          return (
            <line
              key={`${a}-${b}-${i}`}
              className={styles.edge}
              x1={from.x}
              y1={from.y + 20}
              x2={to.x}
              y2={to.y - 20}
            />
          );
        })}
        {run.nodes.map((node, i) => {
          const p = points[i];
          if (!p) return null;
          const active = i === run.current;
          return (
            <g
              key={`${node.id}-${i}`}
              className={`${styles.node} ${active ? styles.current : ''}`}
              transform={`translate(${p.x}, ${p.y})`}
              role="button"
              tabIndex={0}
              aria-label={`Go to ${node.label}`}
              aria-current={active ? 'step' : undefined}
              onClick={() => onSelect(i)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(i);
                }
              }}
            >
              <rect x={-86} y={-21} width={172} height={42} rx={11} className={styles.box} />
              <text textAnchor="middle" y={4} className={styles.text}>
                {truncate(node.label)}
              </text>
              <title>{node.label}</title>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
