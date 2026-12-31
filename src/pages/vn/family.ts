import { query } from '../../api/queries';
import type { Filter, Vn } from '../../api/types';

const FIELDS =
  'id,title,alttitle,released,rating,image{url,thumbnail,dims,sexual,violence},relations{id,title,relation,relation_official}';
/** Real families stay under 40 titles; these stop a runaway one from eating the rate limit. */
const MAX_TITLES = 90;
const MAX_ROUNDS = 10;
const PER_REQUEST = 60;

export type MapVn = Pick<Vn, 'id' | 'title' | 'alttitle' | 'released' | 'rating' | 'image' | 'relations'>;

export interface MapNode {
  vn: MapVn;
  /** A fan work or crossover of the opened VN, not part of the official family. */
  extra: boolean;
}

export interface Family {
  nodes: MapNode[];
  /** Some titles were left out by the limits above. */
  cut: boolean;
}

type Relation = NonNullable<MapVn['relations']>[number];

/** Cameos and fan works link everything to everything, so the family doesn't follow them. */
const isFamily = (r: Relation) => r.relation_official !== false && r.relation !== 'char';

async function fetchVns(ids: string[]): Promise<MapVn[]> {
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += PER_REQUEST) chunks.push(ids.slice(i, i + PER_REQUEST));
  const pages = await Promise.all(
    chunks.map((chunk) => {
      const each: Filter[] = chunk.map((id) => ['id', '=', id]);
      return query<MapVn>('vn', {
        filters: each.length === 1 ? each[0] : ['or', ...each],
        fields: FIELDS,
        results: chunk.length,
      });
    }),
  );
  return pages.flatMap((page) => page.results);
}

/** Follows official relations outwards from one VN until the family is complete. */
export async function loadFamily(rootId: string): Promise<Family> {
  const known = new Map<string, MapVn>();
  const family = new Set([rootId]);
  const asked = new Set([rootId]);
  let next = [rootId];
  let cut = false;

  for (let round = 0; next.length > 0; round += 1) {
    if (round >= MAX_ROUNDS) {
      cut = true;
      break;
    }
    for (const vn of await fetchVns(next)) known.set(vn.id, vn);

    const found = new Set<string>();
    for (const id of family) {
      for (const r of known.get(id)?.relations ?? []) if (isFamily(r)) found.add(r.id);
    }
    found.forEach((id) => family.add(id));
    // The opened VN's fan works and cameos are fetched along the way, but not followed.
    const extras = round === 0 ? (known.get(rootId)?.relations ?? []).map((r) => r.id) : [];
    const wanted = [...new Set([...found, ...extras])].filter((id) => !asked.has(id));
    next = wanted.slice(0, Math.max(0, MAX_TITLES - asked.size));
    next.forEach((id) => asked.add(id));
    if (next.length < wanted.length) cut = true;
  }

  return {
    nodes: [...known.values()].map((vn) => ({ vn, extra: !family.has(vn.id) })),
    cut,
  };
}

export type EdgeKind = 'story' | 'spinoff' | 'loose';

export interface MapEdge {
  from: string;
  to: string;
  kind: EdgeKind;
}

const KINDS: Record<string, EdgeKind> = {
  seq: 'story',
  preq: 'story',
  side: 'spinoff',
  par: 'spinoff',
  fan: 'spinoff',
  orig: 'spinoff',
};

/** Each connection once, whichever side VNDB lists it on. */
export function edgesOf(nodes: MapNode[], rootId: string): MapEdge[] {
  const shown = new Map(nodes.map((n) => [n.vn.id, n]));
  const edges = new Map<string, MapEdge>();
  for (const { vn, extra } of nodes) {
    for (const r of vn.relations ?? []) {
      const other = shown.get(r.id);
      if (!other) continue;
      const touchesExtra = extra || other.extra;
      if (touchesExtra ? vn.id !== rootId && r.id !== rootId : !isFamily(r)) continue;
      const key = [vn.id, r.id].sort().join('-');
      if (!edges.has(key)) {
        edges.set(key, { from: vn.id, to: r.id, kind: KINDS[r.relation] ?? 'loose' });
      }
    }
  }
  return [...edges.values()];
}

/* ---- layout: one band per year, read top to bottom ---- */

export const CARD_H = 70;
const GAP_X = 22;
const GAP_Y = 34;
const TOP = 6;

export interface Placed {
  id: string;
  x: number;
  y: number;
  row: number;
}

export interface Layout {
  cards: Placed[];
  cardWidth: number;
  years: { label: string; y: number }[];
  height: number;
  paths: (MapEdge & { d: string })[];
}

export function yearLabel(released?: string | null): string {
  return released && /^\d{4}/.test(released) ? released.slice(0, 4) : 'TBA';
}

/** Joins points with straight lines and small rounded corners. */
function roundedPath(points: [number, number][]): string {
  const [start, ...rest] = points.filter(
    (p, i) => i === 0 || p[0] !== points[i - 1][0] || p[1] !== points[i - 1][1],
  );
  let d = `M${start[0]} ${start[1]}`;
  let prev = start;
  rest.forEach((p, i) => {
    const after = rest[i + 1];
    if (!after) {
      d += `L${p[0]} ${p[1]}`;
      return;
    }
    const inLen = Math.hypot(p[0] - prev[0], p[1] - prev[1]);
    const outLen = Math.hypot(after[0] - p[0], after[1] - p[1]);
    const r = Math.min(6, inLen / 2, outLen / 2);
    const a = [p[0] - ((p[0] - prev[0]) / inLen) * r, p[1] - ((p[1] - prev[1]) / inLen) * r];
    const b = [p[0] + ((after[0] - p[0]) / outLen) * r, p[1] + ((after[1] - p[1]) / outLen) * r];
    d += `L${a[0]} ${a[1]}Q${p[0]} ${p[1]} ${b[0]} ${b[1]}`;
    prev = p;
  });
  return d;
}

export function layoutMap(nodes: MapNode[], edges: MapEdge[], width: number, gutter: number): Layout {
  const room = Math.max(200, width - gutter);
  // No more columns than the busiest year needs, so small families get wide cards.
  const perYear = new Map<string, number>();
  for (const { vn } of nodes) {
    const year = yearLabel(vn.released);
    perYear.set(year, (perYear.get(year) ?? 0) + 1);
  }
  const fits = Math.min(4, Math.floor((room + GAP_X) / (150 + GAP_X)));
  const columns = Math.max(2, Math.min(fits, Math.max(...perYear.values())));
  // Lines run down the gaps between columns, and one spare gap on the right.
  const cardWidth = Math.floor((room - GAP_X * columns) / columns);
  const step = cardWidth + GAP_X;

  const sorted = [...nodes].sort((a, b) => {
    const [ya, yb] = [yearLabel(a.vn.released), yearLabel(b.vn.released)];
    if (ya !== yb) return ya === 'TBA' ? 1 : yb === 'TBA' ? -1 : ya.localeCompare(yb);
    return (a.vn.released ?? '').localeCompare(b.vn.released ?? '') || a.vn.id.localeCompare(b.vn.id);
  });

  const rows: MapNode[][] = [];
  const years: { label: string; y: number }[] = [];
  const rowY = (row: number) => TOP + row * (CARD_H + GAP_Y);
  let lastYear = '';
  for (const node of sorted) {
    const year = yearLabel(node.vn.released);
    if (year !== lastYear || rows[rows.length - 1].length >= columns) rows.push([]);
    if (year !== lastYear) years.push({ label: year, y: rowY(rows.length - 1) });
    lastYear = year;
    rows[rows.length - 1].push(node);
  }

  const linked = new Map<string, string[]>();
  for (const e of edges) {
    linked.set(e.from, [...(linked.get(e.from) ?? []), e.to]);
    linked.set(e.to, [...(linked.get(e.to) ?? []), e.from]);
  }

  // Each card takes the free column nearest to what it connects to further up.
  const column = new Map<string, number>();
  const cards: Placed[] = [];
  rows.forEach((row, r) => {
    const free = new Set(Array.from({ length: columns }, (_, i) => i));
    for (const { vn } of row) {
      const above = (linked.get(vn.id) ?? []).flatMap((id) => column.get(id) ?? []);
      const wish = above.length ? above.reduce((a, b) => a + b, 0) / above.length : 0;
      const col = [...free].sort((a, b) => Math.abs(a - wish) - Math.abs(b - wish) || a - b)[0];
      free.delete(col);
      column.set(vn.id, col);
      cards.push({ id: vn.id, x: gutter + col * step, y: rowY(r), row: r });
    }
  });

  const at = new Map(cards.map((c) => [c.id, c]));
  // Lines from different cards keep a few pixels apart where they share a gap.
  const lane = new Map(cards.map((c, i) => [c.id, ((i % 5) - 2) * 3]));
  const beside: Record<EdgeKind, number> = { story: -2.5, spinoff: 0, loose: 2.5 };
  const paths = edges.flatMap((edge) => {
    const [p, q] = [at.get(edge.from), at.get(edge.to)];
    if (!p || !q) return [];
    const [a, b] = p.row < q.row || (p.row === q.row && p.x < q.x) ? [p, q] : [q, p];
    const shift = lane.get(a.id)! + beside[edge.kind];
    const ax = a.x + cardWidth / 2 + shift;
    const bx = b.x + cardWidth / 2 + shift;
    const below = a.y + CARD_H + GAP_Y / 2 + shift;
    const bottom = a.y + CARD_H;
    let points: [number, number][];
    if (a.row === b.row) {
      points = [[ax, bottom], [ax, below], [bx, below], [bx, bottom]];
    } else if (b.row === a.row + 1) {
      points = [[ax, bottom], [ax, below], [bx, below], [bx, b.y]];
    } else {
      // Go round the rows in between, down the gap beside the lower card.
      const channel = b.x + cardWidth + GAP_X / 2 + shift;
      const above = b.y - GAP_Y / 2 + shift;
      points = [[ax, bottom], [ax, below], [channel, below], [channel, above], [bx, above], [bx, b.y]];
    }
    return [{ ...edge, d: roundedPath(points) }];
  });

  return { cards, cardWidth, years, height: rowY(rows.length - 1) + CARD_H + GAP_Y, paths };
}
