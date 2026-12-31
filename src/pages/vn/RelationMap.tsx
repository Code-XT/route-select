import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { entityPath } from '../../api/ids';
import { qk } from '../../api/queries';
import { ratingText } from '../../content/format';
import { relationLabel } from '../../content/labels';
import { Cover } from '../../ui/Cover';
import { CARD_H, edgesOf, layoutMap, loadFamily, yearLabel, type MapNode } from './family';
import styles from './family.module.css';

/** Lets names like ROBOTICS;NOTES wrap at the punctuation instead of mid-word. */
const breakable = (title: string) => title.replace(/([;:/])(?=\S)/g, '$1\u200b');

const sentence = (text: string) => text.charAt(0) + text.slice(1).toLowerCase();

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(700);
  // Measured before the first paint, so a phone never sees the wide layout.
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const measure = () => setWidth(node.clientWidth || 700);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

function Map({ nodes, rootId, onLeave }: { nodes: MapNode[]; rootId: string; onLeave: () => void }) {
  const [ref, width] = useWidth();
  const [picked, setPicked] = useState(rootId);
  const byId = useMemo(() => new globalThis.Map(nodes.map((n) => [n.vn.id, n.vn])), [nodes]);
  // Turning extras off may remove the picked card.
  const selectedId = byId.has(picked) ? picked : rootId;
  const selected = byId.get(selectedId)!;

  const edges = useMemo(() => edgesOf(nodes, rootId), [nodes, rootId]);
  const layout = useMemo(
    () => layoutMap(nodes, edges, width, width < 480 ? 40 : 56),
    [nodes, edges, width],
  );
  // Long maps open at the title the reader came from.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const card = ref.current?.querySelector('[aria-pressed="true"]');
    card?.scrollIntoView?.({ block: 'center' });
  }, [ref]);

  const near = new Set(
    edges.flatMap((e) => (e.from === selectedId ? [e.to] : e.to === selectedId ? [e.from] : [])),
  );
  const isNear = (e: { from: string; to: string }) => e.from === selectedId || e.to === selectedId;
  // Drawn last, so the picked card's lines sit on top.
  const paths = [...layout.paths].sort((a, b) => Number(isNear(a)) - Number(isNear(b)));

  function roleOf(id: string): string {
    if (id === selectedId) return id === rootId ? 'You are here' : 'Selected';
    if (!near.has(id)) return id === rootId ? 'You are here' : '';
    const relation = selected.relations?.find((r) => r.id === id)?.relation;
    return relation ? sentence(relationLabel(relation)) : 'Related';
  }

  return (
    <>
      <div className={styles.map} ref={ref} style={{ height: layout.height }}>
        <svg className={styles.lines} width="100%" height={layout.height} aria-hidden="true">
          {paths.map((p) => (
            <path key={`${p.from}-${p.to}`} d={p.d} data-kind={p.kind} data-near={isNear(p)} />
          ))}
        </svg>
        {layout.years.map((y) => (
          <span key={y.label} className={styles.year} style={{ top: y.y }} aria-hidden="true">
            {y.label}
          </span>
        ))}
        {layout.cards.map((card) => {
          const vn = byId.get(card.id)!;
          const role = roleOf(card.id);
          return (
            <button
              key={card.id}
              type="button"
              className={styles.card}
              style={{ left: card.x, top: card.y, width: layout.cardWidth, height: CARD_H }}
              aria-pressed={card.id === selectedId}
              aria-label={[vn.title, yearLabel(vn.released), role].filter(Boolean).join(', ')}
              title={vn.title}
              data-near={near.has(card.id)}
              onClick={() => setPicked(card.id)}
            >
              <span className={styles.cardTitle}>{breakable(vn.title)}</span>
              {role && <small>{role}</small>}
            </button>
          );
        })}
      </div>

      <div className={styles.detail} aria-live="polite">
        <Cover image={selected.image} alt="" className={styles.cover} />
        <div>
          <b>{selected.title}</b>
          <p>
            {yearLabel(selected.released)}
            {selected.rating != null && `, rated ${ratingText(selected.rating)}`}
          </p>
        </div>
        {selectedId !== rootId && (
          <Link className="btn small" to={entityPath(selectedId) ?? '/search'} onClick={onLeave}>
            Open
          </Link>
        )}
      </div>
    </>
  );
}

export function RelationMap({ vnId, onLeave }: { vnId: string; onLeave: () => void }) {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: qk.vnFamily(vnId),
    queryFn: () => loadFamily(vnId),
    staleTime: 30 * 60 * 1000,
  });
  const [choice, setChoice] = useState<boolean | null>(null);

  const nodes = data?.nodes ?? [];
  const extras = nodes.filter((n) => n.extra).length;
  // With no official family there would be nothing to see, so start with the rest.
  const withExtras = choice ?? nodes.length - extras <= 1;
  const shown = useMemo(
    () => (data?.nodes ?? []).filter((n) => withExtras || !n.extra),
    [data, withExtras],
  );

  if (isLoading) return <p className="muted">Tracing the connections…</p>;
  if (isError || shown.length === 0) {
    return (
      <div className="error-box" role="alert">
        <p>VNDB didn&apos;t send the connections.</p>
        <button type="button" className="btn small" onClick={() => void refetch()}>
          Try again
        </button>
      </div>
    );
  }

  return (
    <>
      <div className={styles.top}>
        <ul className={styles.legend} aria-label="Lines">
          <li data-kind="story">Story continues</li>
          <li data-kind="spinoff">Spin-off or fandisc</li>
          <li data-kind="loose">Same world or series</li>
        </ul>
        {extras > 0 && (
          <label>
            <input
              type="checkbox"
              checked={withExtras}
              onChange={(e) => setChoice(e.target.checked)}
            />{' '}
            Fan works and crossovers ({extras})
          </label>
        )}
      </div>
      <Map nodes={shown} rootId={vnId} onLeave={onLeave} />
      {data?.cut && <p className="muted">This family is very large, so some titles are left out.</p>}
    </>
  );
}
