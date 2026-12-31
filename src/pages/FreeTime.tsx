import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { entityPath } from '../api/ids';
import { CHAR_CARD, VN_CARD } from '../api/fields';
import {
  getCharacter,
  getCharacterVoiceActors,
  getProducer,
  getStaff,
  getTag,
  getTrait,
  getVn,
  getVnCharacters,
  query,
} from '../api/queries';
import type { Character, Producer, Quote, Staff, Tag, Trait, Vn } from '../api/types';
import { BBCode } from '../bbcode/Render';
import { lengthLabel, monthDay, ratingText, yearOf } from '../content/format';
import { spoilerFree } from '../content/spoilers';
import { hopsFor, type Hop, type Node, type NodeKind } from '../discover/hops';
import { randomQuote, randomVn } from '../discover/random';
import {
  deleteRun,
  loadRun,
  loadRuns,
  saveRun,
  startRun,
  visit,
  type Run,
} from '../discover/runs';
import { getSettings, useSettings } from '../settings/settings';
import { useVisit } from '../history/useVisit';
import { useList } from '../list/useList';
import { Chip } from '../ui/Chip';
import { Cover } from '../ui/Cover';
import { Textbox } from '../ui/Textbox';
import { Flowchart } from './free/Flowchart';
import { EndingScreen } from './route/EndingScreen';
import styles from './FreeTime.module.css';

function kindFromId(id: string): NodeKind {
  switch (id[0]) {
    case 'c':
      return 'c';
    case 's':
      return 's';
    case 'p':
      return 'p';
    case 'g':
      return 'g';
    case 'i':
      return 'i';
    case 'q':
      return 'quote';
    case 'v':
    default:
      return 'v';
  }
}

function quoteNodeId(id: string): string {
  return id.startsWith('q') ? id : `q${id}`;
}

function entityOf<T>(data: unknown, key: string): T | null {
  if (!data || typeof data !== 'object') return null;
  const rec = data as Record<string, unknown>;
  const inner = rec[key];
  if (inner && typeof inner === 'object') return inner as T;
  return data as T;
}

function stringField(obj: unknown, key: string): string | null {
  if (!obj || typeof obj !== 'object') return null;
  const value = (obj as Record<string, unknown>)[key];
  return typeof value === 'string' && value ? value : null;
}

async function loadNodeData(node: Node): Promise<unknown> {
  const level = getSettings().spoilerLevel;
  switch (node.kind) {
    case 'v': {
      const [vn, chars] = await Promise.all([getVn(node.id), getVnCharacters(node.id)]);
      return { vn, characters: chars.results };
    }
    case 'c': {
      const [character, va] = await Promise.all([
        getCharacter(node.id),
        getCharacterVoiceActors(node.id),
      ]);
      return { character, voiceActors: va.results };
    }
    case 's': {
      const [staff, vns] = await Promise.all([
        getStaff(node.id),
        query<Vn>('vn', {
          filters: ['staff', '=', ['id', '=', node.id]],
          fields: VN_CARD,
          results: 2,
          sort: 'rating',
          reverse: true,
        }),
      ]);
      return { staff, vns: vns.results };
    }
    case 'p': {
      const [producer, vns] = await Promise.all([
        getProducer(node.id),
        query<Vn>('vn', {
          filters: ['developer', '=', ['id', '=', node.id]],
          fields: VN_CARD,
          results: 2,
          sort: 'rating',
          reverse: true,
        }),
      ]);
      return { producer, vns: vns.results };
    }
    case 'g': {
      const [tag, vns] = await Promise.all([
        getTag(node.id),
        query<Vn>('vn', {
          filters: ['tag', '=', [node.id, level, 0]],
          fields: VN_CARD,
          results: 2,
          sort: 'rating',
          reverse: true,
        }),
      ]);
      return { tag, vns: vns.results };
    }
    case 'i': {
      const [trait, chars] = await Promise.all([
        getTrait(node.id),
        query<Character>('character', {
          filters: ['trait', '=', [node.id, level]],
          fields: CHAR_CARD,
          results: 2,
          sort: 'name',
        }),
      ]);
      return { trait, characters: chars.results };
    }
    case 'quote': {
      const res = await query<Quote>('quote', {
        filters: ['id', '=', node.id],
        fields: 'id,quote,vn{id,title},character{id,name}',
        results: 1,
      });
      return res.results[0] ?? null;
    }
    default:
      return null;
  }
}

function labelFor(kind: NodeKind, data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const rec = data as Record<string, unknown>;
  switch (kind) {
    case 'v':
      return stringField(rec.vn, 'title') ?? stringField(data, 'title');
    case 'c':
      return stringField(rec.character, 'name') ?? stringField(data, 'name');
    case 's':
      return stringField(rec.staff, 'name') ?? stringField(data, 'name');
    case 'p':
      return stringField(rec.producer, 'name') ?? stringField(data, 'name');
    case 'g':
      return stringField(rec.tag, 'name') ?? stringField(data, 'name');
    case 'i':
      return stringField(rec.trait, 'name') ?? stringField(data, 'name');
    case 'quote':
      return stringField(rec.quote, 'quote') ?? stringField(rec, 'quote') ?? stringField(data, 'quote');
    default:
      return null;
  }
}

function extractVn(data: unknown): Vn | null {
  if (!data || typeof data !== 'object') return null;
  const rec = data as Record<string, unknown>;
  if (rec.vn && typeof rec.vn === 'object') return rec.vn as Vn;
  if (typeof rec.id === 'string' && typeof rec.title === 'string') return data as Vn;
  return null;
}

function SceneSummary({ kind, data }: { kind: NodeKind; data: unknown }) {
  const [{ spoilerLevel }] = useSettings();
  if (!data) return null;

  switch (kind) {
    case 'v': {
      const vn = entityOf<Vn>(data, 'vn');
      if (!vn) return null;
      return (
        <div className={styles.summary}>
          <Cover image={vn.image} alt={vn.title} ratio="3/4" className={styles.cover} />
          <div className={styles.summaryBody}>
            <div className={styles.kind}>VISUAL NOVEL</div>
            <h2 className={styles.name}>
              <Link to={`/v/${vn.id.replace(/^v/, '')}`}>{vn.title}</Link>
            </h2>
            {vn.alttitle && <div className={styles.alt}>{vn.alttitle}</div>}
            <div className={styles.chips}>
              <Chip>★ {ratingText(vn.rating)}</Chip>
              {lengthLabel(vn.length, vn.length_minutes) && (
                <Chip>{lengthLabel(vn.length, vn.length_minutes)}</Chip>
              )}
              {yearOf(vn.released) && <Chip>{yearOf(vn.released)}</Chip>}
              {(vn.developers ?? []).map((dev) => (
                <Chip key={dev.id} href={`/p/${dev.id.replace(/^p/, '')}`}>
                  {dev.name}
                </Chip>
              ))}
            </div>
            {spoilerFree(vn.tags, spoilerLevel).length > 0 && (
              <div className={styles.chips}>
                {spoilerFree(vn.tags, spoilerLevel).slice(0, 5).map((tag) => (
                  <Chip key={tag.id} href={entityPath(tag.id) ?? `/g/${tag.id.replace(/^g/, '')}`}>
                    {tag.name}
                  </Chip>
                ))}
              </div>
            )}
            {vn.description && (
              <div className={styles.summaryText}>
                <BBCode source={vn.description} />
              </div>
            )}
          </div>
        </div>
      );
    }

    case 'quote': {
      const quote = entityOf<Quote>(data, 'quote');
      if (!quote) return null;
      const vnPath = quote.vn ? entityPath(quote.vn.id) : null;
      return (
        <div>
          <div className={styles.kind}>QUOTE</div>
          <div className={styles.quoteBox}>
            <Textbox name={quote.character?.name ?? 'Someone'} caret>
              <p className={styles.quoteLine}>&ldquo;{quote.quote}&rdquo;</p>
            </Textbox>
          </div>
          <div className={styles.chips} style={{ marginTop: 12 }}>
            {quote.vn && (
              <Chip href={vnPath ?? `/v/${quote.vn.id.replace(/^v/, '')}`}>{quote.vn.title}</Chip>
            )}
            {quote.character && (
              <Chip href={entityPath(quote.character.id) ?? `/c/${quote.character.id.replace(/^c/, '')}`}>
                {quote.character.name}
              </Chip>
            )}
          </div>
        </div>
      );
    }

    case 'c': {
      const character = entityOf<Character>(data, 'character');
      if (!character) return null;
      const birthday = character.birthday
        ? monthDay(character.birthday[0], character.birthday[1])
        : '';
      return (
        <div className={styles.summary}>
          <Cover
            image={character.image}
            alt={character.name}
            ratio="3/4"
            className={styles.cover}
          />
          <div className={styles.summaryBody}>
            <div className={styles.kind}>CHARACTER</div>
            <h2 className={styles.name}>
              <Link to={`/c/${character.id.replace(/^c/, '')}`}>{character.name}</Link>
            </h2>
            {character.original && <div className={styles.alt}>{character.original}</div>}
            <div className={styles.chips}>
              {birthday && <Chip>Birthday {birthday}</Chip>}
              {character.blood_type && <Chip>Blood {character.blood_type.toUpperCase()}</Chip>}
              {spoilerFree(character.traits, spoilerLevel).slice(0, 4).map((trait) => (
                <Chip key={trait.id} href={entityPath(trait.id) ?? undefined}>
                  {trait.name}
                </Chip>
              ))}
            </div>
            {character.description && (
              <div className={styles.summaryText}>
                <BBCode source={character.description} />
              </div>
            )}
          </div>
        </div>
      );
    }

    case 's': {
      const staff = entityOf<Staff>(data, 'staff');
      if (!staff) return null;
      return (
        <div>
          <div className={styles.kind}>STAFF</div>
          <h2 className={styles.name}>
            <Link to={`/s/${staff.id.replace(/^s/, '')}`}>{staff.name}</Link>
          </h2>
          {staff.original && <div className={styles.alt}>{staff.original}</div>}
          <div className={styles.chips}>
            {staff.lang && <Chip>{staff.lang}</Chip>}
            {staff.gender && <Chip>{staff.gender}</Chip>}
          </div>
          {staff.description && (
            <div className={styles.summaryText}>
              <BBCode source={staff.description} />
            </div>
          )}
        </div>
      );
    }

    case 'p': {
      const producer = entityOf<Producer>(data, 'producer');
      if (!producer) return null;
      return (
        <div>
          <div className={styles.kind}>PRODUCER</div>
          <h2 className={styles.name}>
            <Link to={`/p/${producer.id.replace(/^p/, '')}`}>{producer.name}</Link>
          </h2>
          {producer.original && <div className={styles.alt}>{producer.original}</div>}
          <div className={styles.chips}>
            {producer.type && <Chip>{producer.type}</Chip>}
            {producer.lang && <Chip>{producer.lang}</Chip>}
          </div>
          {producer.description && (
            <div className={styles.summaryText}>
              <BBCode source={producer.description} />
            </div>
          )}
        </div>
      );
    }

    case 'g': {
      const tag = entityOf<Tag>(data, 'tag');
      if (!tag) return null;
      return (
        <div>
          <div className={styles.kind}>TAG</div>
          <h2 className={styles.name}>
            <Link to={`/g/${tag.id.replace(/^g/, '')}`}>{tag.name}</Link>
          </h2>
          <div className={styles.chips}>
            {tag.category && <Chip>{tag.category}</Chip>}
            {typeof tag.vn_count === 'number' && <Chip>{tag.vn_count} VNs</Chip>}
          </div>
          {tag.description && (
            <div className={styles.summaryText}>
              <BBCode source={tag.description} />
            </div>
          )}
        </div>
      );
    }

    case 'i': {
      const trait = entityOf<Trait>(data, 'trait');
      if (!trait) return null;
      return (
        <div>
          <div className={styles.kind}>TRAIT</div>
          <h2 className={styles.name}>
            <Link to={`/i/${trait.id.replace(/^i/, '')}`}>{trait.name}</Link>
          </h2>
          <div className={styles.chips}>
            {trait.group_name && <Chip>{trait.group_name}</Chip>}
            {typeof trait.char_count === 'number' && <Chip>{trait.char_count} characters</Chip>}
          </div>
          {trait.description && (
            <div className={styles.summaryText}>
              <BBCode source={trait.description} />
            </div>
          )}
        </div>
      );
    }

    default:
      return null;
  }
}

function runTitle(run: Run): string {
  const first = run.nodes[0]?.label ?? 'Untitled wander';
  return first.length > 44 ? `${first.slice(0, 43)}…` : first;
}

function shortLabel(label: string, max = 26): string {
  return label.length > max ? `${label.slice(0, max - 1)}…` : label;
}

export function FreeTime() {
  const [searchParams, setSearchParams] = useSearchParams();
  const from = searchParams.get('from');
  const list = useList();
  useVisit('/discover/free', 'Free Time', 'page');

  const [run, setRun] = useState<Run | null>(() => (from ? null : loadRun()));
  const [runs, setRuns] = useState<Run[]>(() => loadRuns());
  const [seedData, setSeedData] = useState<Record<string, unknown>>({});
  const [starting, setStarting] = useState(() => !from && loadRun() === null);
  const [startError, setStartError] = useState<string | null>(null);
  const [rolling, setRolling] = useState(false);
  const [rollError, setRollError] = useState<string | null>(null);
  const [lockedVn, setLockedVn] = useState<Vn | null>(null);
  const [lockingId, setLockingId] = useState<string | null>(null);
  const [lockError, setLockError] = useState<string | null>(null);
  const bootedRef = useRef(false);
  const lastFromRef = useRef<string | null>(null);

  const persist = useCallback((next: Run) => {
    saveRun(next);
    setRuns(loadRuns());
  }, []);

  const clearFrom = useCallback(() => {
    if (!from) return;
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('from');
        return next;
      },
      { replace: true },
    );
  }, [from, setSearchParams]);

  const startRandom = useCallback(async () => {
    bootedRef.current = true;
    setStarting(true);
    setStartError(null);
    try {
      const quote = await randomQuote();
      if (!quote) {
        setStartError('The quote deck came up empty. Try again in a moment.');
        return;
      }
      const id = quoteNodeId(quote.id);
      const node: Node = { id, kind: 'quote', label: quote.quote };
      const next = startRun(node);
      setSeedData({ [id]: quote });
      persist(next);
      clearFrom();
      setLockedVn(null);
      setLockError(null);
      setRollError(null);
      setRun(next);
    } catch {
      setStartError("Yuzu couldn't reach the quote deck. Check your connection and try again.");
    } finally {
      setStarting(false);
    }
  }, [clearFrom, persist]);

  useEffect(() => {
    if (from) {
      if (lastFromRef.current === from) return;
      lastFromRef.current = from;
      bootedRef.current = true;
      const node: Node = { id: from, kind: kindFromId(from), label: from };
      const next = startRun(node);
      persist(next);
      setSeedData({});
      setLockedVn(null);
      setLockError(null);
      setRollError(null);
      setStartError(null);
      setRun(next);
      clearFrom();
      return;
    }
    lastFromRef.current = null;
    if (run || bootedRef.current) return;
    bootedRef.current = true;
    void startRandom();
  }, [from, run, startRandom, persist, clearFrom]);

  const current = run ? (run.nodes[run.current] ?? null) : null;
  const seed = current ? seedData[current.id] : undefined;

  const nodeQuery = useQuery({
    queryKey: ['free-node', current?.kind, current?.id],
    queryFn: () => loadNodeData(current as Node),
    enabled: Boolean(current) && seed === undefined,
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });

  const nodeData = seed !== undefined ? seed : (nodeQuery.data ?? null);

  useEffect(() => {
    if (!run || !current || !nodeData) return;
    const label = labelFor(current.kind, nodeData);
    if (!label || label === current.label) return;
    const next = {
      ...run,
      nodes: run.nodes.map((n, i) => (i === run.current ? { ...n, label } : n)),
    };
    persist(next);
    setRun(next);
  }, [run, current, nodeData, persist]);

  const hops = useMemo<Hop[]>(
    () => (current && nodeData ? hopsFor(current, nodeData) : []),
    [current, nodeData],
  );

  const trailVns = useMemo(
    () =>
      (run?.nodes ?? []).filter(
        (node, i, nodes) =>
          node.kind === 'v' && nodes.findIndex((other) => other.id === node.id) === i,
      ),
    [run],
  );

  async function rollRandom() {
    if (!run || rolling) return;
    setRolling(true);
    setRollError(null);
    try {
      const vn = await randomVn();
      if (!vn) {
        setRollError(
          'Yuzu: "Three tries and only gaps. The dice are being dramatic — try again."',
        );
        return;
      }
      const target: Node = { id: vn.id, kind: 'v', label: vn.title };
      const next = visit(run, target, run.current);
      persist(next);
      setRun(next);
    } catch {
      setRollError('Yuzu: "That random thread snapped. Check your connection and try again."');
    } finally {
      setRolling(false);
    }
  }

  function handleHop(hop: Hop) {
    if (!run || !current) return;
    if (hop.target === 'random') {
      void rollRandom();
      return;
    }
    if (hop.kicker === 'VN ★' || hop.target.id === current.id) {
      const vn = extractVn(nodeData);
      if (vn) setLockedVn(vn);
      return;
    }
    const next = visit(run, hop.target, run.current);
    persist(next);
    setRun(next);
    setRollError(null);
  }

  function handleSelectNode(index: number) {
    if (!run) return;
    const next = { ...run, current: index };
    persist(next);
    setRun(next);
    setRollError(null);
  }

  function handleOpenRun(id: string) {
    const saved = loadRuns().find((r) => r.id === id);
    if (!saved) return;
    clearFrom();
    setSeedData({});
    setLockedVn(null);
    setLockError(null);
    setRollError(null);
    setStartError(null);
    setRun(saved);
    setRuns(loadRuns());
  }

  function handleDeleteRun(id: string) {
    deleteRun(id);
    const remaining = loadRuns();
    setRuns(remaining);
    if (run?.id === id) {
      setRun(remaining.length > 0 ? remaining[remaining.length - 1] : null);
      setSeedData({});
      setLockedVn(null);
      setLockError(null);
      setRollError(null);
    }
  }

  async function lockInNode(node: Node) {
    if (node.kind !== 'v' || lockingId) return;
    setLockingId(node.id);
    setLockError(null);
    try {
      const cached = current?.id === node.id ? extractVn(nodeData) : null;
      const vn = cached ?? (await getVn(node.id));
      if (vn) setLockedVn(vn);
    } catch {
      setLockError(
        `Yuzu: "Couldn't open ${node.label}. Check your connection and try again."`,
      );
    } finally {
      setLockingId(null);
    }
  }

  const header = (
    <div className={styles.head}>
      <div>
        <small>FREE TIME</small>
        <h1>Wander</h1>
      </div>
      <div className={styles.headActions}>
        {run && (
          <button
            type="button"
            className="btn small"
            disabled={starting}
            onClick={() => void startRandom()}
          >
            ↻ New wander
          </button>
        )}
        <Link to="/discover" className={styles.back}>
          ← Discover
        </Link>
      </div>
    </div>
  );

  if (lockedVn) {
    return (
      <EndingScreen
        vn={lockedVn}
        byVn={list.byVn}
        via="free"
        scene={{ time: 'night', weather: 'fireflies', town: 'town', lights: 0.5 }}
        onStepBack={() => setLockedVn(null)}
      />
    );
  }

  if (!run) {
    return (
      <div className={`wrap ${styles.page}`}>
        {header}
        <div className={styles.loading}>
          {startError ? (
            <div className="error-box" role="alert">
              <p>{startError}</p>
              <button
                type="button"
                className="btn main"
                onClick={() => void startRandom()}
              >
                Try again
              </button>
            </div>
          ) : starting ? (
            <Textbox name="Yuzu" caret>
              <p>Shuffling the quote deck…</p>
            </Textbox>
          ) : (
            <Textbox name="Yuzu">
              <p>
                Nothing on the trail yet. Start with a random quote, or open any visual
                novel, character, creator or tag and choose “Wander from here”.
              </p>
              <button
                type="button"
                className="btn main"
                style={{ marginTop: 12 }}
                onClick={() => void startRandom()}
              >
                Start a random quote
              </button>
            </Textbox>
          )}
        </div>
      </div>
    );
  }

  const sceneLoading = !nodeData && nodeQuery.isLoading;

  return (
    <div className={`wrap ${styles.page}`}>
      {header}

      <div className={styles.layout}>
        <section className={styles.sceneCard} aria-label="Current scene">
          {nodeData ? (
            <SceneSummary kind={current?.kind ?? 'v'} data={nodeData} />
          ) : nodeQuery.isError ? (
            <div className="error-box" role="alert">
              <p>
                That thread went nowhere.{' '}
                {nodeQuery.error instanceof Error ? nodeQuery.error.message : ''}
              </p>
              <button
                type="button"
                className="btn small"
                onClick={() => void nodeQuery.refetch()}
              >
                Try again
              </button>
            </div>
          ) : sceneLoading ? (
            <Textbox name="Yuzu" caret>
              <p>Pulling the thread…</p>
            </Textbox>
          ) : null}

          {nodeData && (
            <>
              <h3 className={styles.hopsTitle}>Follow a thread</h3>
              <div className={styles.hops}>
                {hops.map((hop, i) => {
                  const lockIn = hop.target !== 'random' && hop.kicker === 'VN ★';
                  const random = hop.target === 'random';
                  return (
                    <button
                      key={`${hop.kicker}-${hop.label}-${i}`}
                      type="button"
                      className={`${styles.hop} ${lockIn ? styles.hopLock : ''}`}
                      disabled={random && rolling}
                      onClick={() => handleHop(hop)}
                    >
                      <span className={styles.hopKicker}>{hop.kicker}</span>
                      <span>{hop.label}</span>
                    </button>
                  );
                })}
              </div>
              {rolling && (
                <p className={`${styles.error} muted`} role="status">
                  Rolling a random thread…
                </p>
              )}
              {rollError && (
                <p className={`${styles.error} yuzu-line`} role="alert">
                  {rollError}
                </p>
              )}
            </>
          )}
        </section>

        <aside className={styles.side} aria-label="Wander panel">
          <div className={styles.sidePanel}>
            <h2 className={styles.sideTitle}>Route flowchart</h2>
            <Flowchart run={run} onSelect={handleSelectNode} />
            <p style={{ marginTop: 10 }}>
              Click any node to branch from there. Your trail is saved automatically, so you
              can leave and pick it back up later.
            </p>
          </div>

          <div className={styles.sidePanel}>
            <h2 className={styles.sideTitle}>Visual novels on this trail</h2>
            {trailVns.length === 0 ? (
              <p>No visual novels yet — follow a thread to one and it will appear here.</p>
            ) : (
              <ul className={styles.trailList}>
                {trailVns.map((node) => (
                  <li key={node.id} className={styles.trailVn}>
                    <Link
                      className={`link ${styles.trailLink}`}
                      to={`/v/${node.id.replace(/^v/, '')}`}
                    >
                      {node.label}
                    </Link>
                    <button
                      type="button"
                      className="btn small"
                      disabled={lockingId === node.id}
                      aria-label={`Lock in ${node.label}`}
                      onClick={() => void lockInNode(node)}
                    >
                      {lockingId === node.id ? 'Opening…' : 'Lock in'}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {lockError && (
              <p className={styles.error} role="alert">
                {lockError}
              </p>
            )}
            <p>
              Lock in any VN you found to turn it into an ending card. The trail stays saved.
            </p>
          </div>

          <div className={styles.sidePanel}>
            <h2 className={styles.sideTitle}>Past wanders</h2>
            <ul className={styles.historyList}>
              {[...runs].reverse().map((saved) => {
                const active = saved.id === run.id;
                const at = saved.nodes[saved.current]?.label ?? saved.nodes[0]?.label ?? '';
                return (
                  <li
                    key={saved.id}
                    className={`${styles.historyItem} ${active ? styles.historyActive : ''}`}
                  >
                    <button
                      type="button"
                      className={styles.historyOpen}
                      onClick={() => handleOpenRun(saved.id)}
                      aria-current={active ? 'true' : undefined}
                    >
                      <span className={styles.historyTitle}>{runTitle(saved)}</span>
                      <span className={styles.historyMeta}>
                        {saved.nodes.length} {saved.nodes.length === 1 ? 'stop' : 'stops'} ·
                        now at {shortLabel(at)}
                      </span>
                    </button>
                    <button
                      type="button"
                      className={styles.historyDelete}
                      aria-label={`Delete wander: ${runTitle(saved)}`}
                      title="Delete wander"
                      onClick={() => handleDeleteRun(saved.id)}
                    >
                      ×
                    </button>
                  </li>
                );
              })}
            </ul>
            <p>
              The last ten wanders stay on this device. “New wander” starts a fresh quote
              without losing this one.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
