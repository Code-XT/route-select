import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { vnByFilters } from '../api/queries';
import type { Vn } from '../api/types';
import { buildRouteFilters, pickEnding, ROUTE_RESULT_FIELDS } from '../discover/routeFilters';
import { findChoice, routeScript, type RouteChoice } from '../discover/routeScript';
import { useVisit } from '../history/useVisit';
import { useList } from '../list/useList';
import { Scene } from '../scene/Scene';
import { LOST_SCENE, sceneForPicks } from '../scene/sceneState';
import { ChoiceRibbon } from '../ui/ChoiceRibbon';
import { Dialog } from '../ui/Dialog';
import { Textbox } from '../ui/Textbox';
import { Typewriter } from '../ui/Typewriter';
import { EndingScreen } from './route/EndingScreen';
import styles from './route/route.module.css';

const SAVE_KEY = 'rs-route-save';
const TOTAL = routeScript.length;

function loadSavedPicks(): RouteChoice[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(SAVE_KEY) ?? 'null') as {
      picks?: unknown;
    } | null;
    if (!parsed || !Array.isArray(parsed.picks)) return [];
    const out: RouteChoice[] = [];
    for (let i = 0; i < TOTAL; i += 1) {
      const key: unknown = parsed.picks[i];
      const choice = typeof key === 'string' ? findChoice(key, i) : undefined;
      if (!choice) break;
      out.push(choice);
    }
    return out;
  } catch {
    return [];
  }
}

function saveRoute(picks: RouteChoice[]): void {
  try {
    window.localStorage.setItem(
      SAVE_KEY,
      JSON.stringify({ step: picks.length, picks: picks.map((p) => p.key) }),
    );
  } catch {
    // Storage is optional; the route still plays without it.
  }
}

/**
 * A finished save only counts while the address still names its ending, so Back
 * and refresh return to that ending and every other visit is a new game.
 */
function initialPicks(endingId: string | null, opening: string | undefined): RouteChoice[] {
  const first = opening ? findChoice(opening, 0) : undefined;
  if (first && !endingId) return [first];
  const saved = loadSavedPicks();
  return saved.length === TOTAL && !endingId ? [] : saved;
}

export function Route() {
  useVisit('/discover/route', 'New Game', 'page');
  const list = useList();
  const [params, setParams] = useSearchParams();
  const endingId = params.get('ending');
  const opening = (useLocation().state as { opening?: string } | null)?.opening;

  const [picks, setPicks] = useState<RouteChoice[]>(() => initialPicks(endingId, opening));
  /** What Yuzu says to the last answer, until the reader moves on. */
  const [reply, setReply] = useState<string | null>(() =>
    opening && !endingId ? (findChoice(opening, 0)?.reply ?? null) : null,
  );
  const [resumed, setResumed] = useState(() => !opening && picks.length > 0 && picks.length < TOTAL);
  const [lineIdx, setLineIdx] = useState(0);
  const [typed, setTyped] = useState(false);
  const [rush, setRush] = useState(false);
  const [auto, setAuto] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [picked, setPicked] = useState<Vn | null>(null);
  const [badEnd, setBadEnd] = useState(false);
  const seenRef = useRef(new Set<string>());

  const answered = picks.length === TOTAL;
  const done = answered && reply == null;
  const stepIndex = Math.min(reply == null ? picks.length : picks.length - 1, TOTAL - 1);
  const step = routeScript[stepIndex];
  const scene = useMemo(() => sceneForPicks(picks.map((p) => p.key)), [picks]);

  const lines = useMemo(() => {
    if (reply != null) return [reply];
    return resumed ? ['Welcome back. I kept your place.', ...step.lines] : step.lines;
  }, [reply, resumed, step]);
  const line = lines[Math.min(lineIdx, lines.length - 1)] ?? '';
  const choosing = !done && reply == null && lineIdx >= lines.length - 1 && typed;

  const finalFilters = useMemo(() => buildRouteFilters(picks), [picks]);
  const query = useQuery({
    queryKey: ['route-ending', JSON.stringify(finalFilters)],
    queryFn: () =>
      vnByFilters(finalFilters, {
        sort: 'rating',
        reverse: true,
        results: 100,
        fields: ROUTE_RESULT_FIELDS,
      }),
    // Starts during the last reply, so the ending is usually ready when it ends.
    enabled: answered,
    staleTime: 10 * 60 * 1000,
  });
  const results = query.data?.results;

  const showEnding = useCallback(
    (vn: Vn | null) => {
      setPicked(vn);
      if (vn) seenRef.current.add(vn.id);
      setParams(vn ? { ending: vn.id } : {}, { replace: true, preventScrollReset: true });
    },
    [setParams],
  );

  useEffect(() => {
    if (!done || picked || badEnd || query.isError || list.isLoading || !results) return;
    const choice = results.find((vn) => vn.id === endingId) ?? pickEnding(results, list.byVn);
    if (choice) showEnding(choice);
    else setBadEnd(true);
  }, [done, picked, badEnd, results, query.isError, list.byVn, list.isLoading, endingId, showEnding]);

  const sayFrom = useCallback((index: number) => {
    setLineIdx(index);
    setTyped(false);
    setRush(false);
  }, []);

  const playFrom = useCallback(
    (next: RouteChoice[]) => {
      setPicks(next);
      saveRoute(next);
      setReply(null);
      setResumed(false);
      setBadEnd(false);
      showEnding(null);
      sayFrom(0);
    },
    [sayFrom, showEnding],
  );

  const handlePick = useCallback(
    (choice: RouteChoice) => {
      playFrom([...picks, choice]);
      setReply(choice.reply);
    },
    [picks, playFrom],
  );

  const nextLine = useCallback(() => {
    if (reply != null) {
      setReply(null);
      sayFrom(0);
    } else if (lineIdx < lines.length - 1) {
      sayFrom(lineIdx + 1);
    }
  }, [reply, lineIdx, lines.length, sayFrom]);

  /** First press finishes the line, the next one moves on. */
  const advance = useCallback(() => {
    if (typed) nextLine();
    else setRush(true);
  }, [typed, nextLine]);

  const skip = useCallback(() => {
    if (reply != null) setReply(null);
    // After a reply the next question's own line count applies; the effect of
    // clamping `line` to the last one makes any large index safe.
    sayFrom(99);
    setRush(true);
  }, [reply, sayFrom]);

  useEffect(() => {
    if (!auto || !typed || choosing || done || logOpen) return;
    const id = window.setTimeout(nextLine, 900 + line.length * 32);
    return () => window.clearTimeout(id);
  }, [auto, typed, choosing, done, logOpen, line, nextLine]);

  useEffect(() => {
    if (done || logOpen) return;
    function onKey(e: KeyboardEvent) {
      if ((e.target as HTMLElement | null)?.closest?.('button, a, input, textarea, select')) return;
      if (e.key === 'Control') skip();
      else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        advance();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [done, logOpen, advance, skip]);

  const stepBack = () => playFrom(picks.slice(0, -1));
  const restart = () => {
    seenRef.current.clear();
    playFrom([]);
  };

  if (done && picked && results) {
    const others = results.filter((vn) => !seenRef.current.has(vn.id) && !list.byVn.has(vn.id));
    return (
      <EndingScreen
        vn={picked}
        byVn={list.byVn}
        via="route"
        scene={scene}
        onReroll={
          others.length > 0 ? () => showEnding(pickEnding(others, list.byVn)) : undefined
        }
        onStepBack={stepBack}
        onRestart={restart}
      />
    );
  }

  if (done && badEnd) {
    return (
      <div className={styles.stage}>
        <Scene {...LOST_SCENE} />
        <div className={styles.badEnd} role="alert">
          <div className={styles.badEndKicker}>BAD END</div>
          <h1>No visual novel fits all five answers.</h1>
          <Textbox name="Yuzu">
            <p>
              Even I can&apos;t route around zero results. Either that mix is too picky or
              you already own every match. Change one answer. I&apos;ll pretend I didn&apos;t
              notice.
            </p>
          </Textbox>
          <div className={styles.badEndActions}>
            <button type="button" className="btn main" onClick={stepBack}>
              Load last choice
            </button>
            <button type="button" className="btn" onClick={restart}>
              Start over
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.stage}>
      <Scene {...scene} />
      <h1 className="sr-only">New Game</h1>
      <div className={styles.head}>
        <Link to="/discover" className={styles.back}>
          ← Discover
        </Link>
        <span className={styles.progress}>
          <span className={styles.pips} aria-hidden="true">
            {routeScript.map((s, i) => (
              <i key={s.id} data-on={i < picks.length} />
            ))}
          </span>
          {`CHOICE ${stepIndex + 1} / ${TOTAL}`}
        </span>
      </div>

      <div className={styles.choices}>
        {choosing && <ChoiceRibbon choices={step.choices} onPick={handlePick} />}
      </div>

      <div className={styles.dialogue}>
        {done && query.isError ? (
          <Textbox name="Yuzu">
            <div role="alert">
              <p className={styles.line}>I dropped the list of candidates.</p>
              <p className="muted">
                VNDB didn&apos;t answer{query.error instanceof Error ? `: ${query.error.message}` : '.'}
              </p>
            </div>
            <div className={styles.errorActions}>
              <button type="button" className="btn main" onClick={() => void query.refetch()}>
                Try again
              </button>
              <button type="button" className="btn" onClick={stepBack}>
                Load last choice
              </button>
            </div>
          </Textbox>
        ) : done ? (
          <Textbox name="Yuzu">
            <p className={styles.line}>
              <Typewriter text="Reading through the candidates. Give me a second…" />
            </p>
          </Textbox>
        ) : (
          <>
            {/* The keyboard path is Space, Enter and the Next button below. */}
            <div className={styles.lineBox} onClick={advance}>
              <Textbox name="Yuzu" caret={typed && !choosing}>
                <p className={styles.line} aria-hidden="true">
                  <Typewriter
                    key={`${stepIndex}-${reply != null}-${lineIdx}`}
                    text={line}
                    complete={rush}
                    onDone={() => setTyped(true)}
                  />
                </p>
                <p className="sr-only" aria-live="polite">
                  {line}
                </p>
              </Textbox>
            </div>
            <div className={styles.controls} role="group" aria-label="Scene controls">
              <span className={styles.hint}>
                {choosing ? `Press 1 to ${step.choices.length} to choose` : 'Space for the next line'}
              </span>
              <button type="button" onClick={stepBack} disabled={picks.length === 0}>
                Back
              </button>
              <button type="button" onClick={() => setLogOpen(true)}>
                Log
              </button>
              <button type="button" aria-pressed={auto} onClick={() => setAuto((a) => !a)}>
                Auto
              </button>
              <button type="button" onClick={skip} disabled={choosing}>
                Skip
              </button>
              <button type="button" onClick={advance} disabled={choosing}>
                Next
              </button>
            </div>
          </>
        )}
      </div>

      <Dialog open={logOpen} onClose={() => setLogOpen(false)} nameplate="Log" title="This route so far">
        {picks.length === 0 ? (
          <p className="muted">Nothing yet. Answer a question and it is written down here.</p>
        ) : (
          picks.map((choice, i) => (
            <div className={styles.logEntry} key={routeScript[i].id}>
              <p>
                <span className={styles.logWho}>Yuzu</span>
                {routeScript[i].lines.join(' ')}
              </p>
              <p className={styles.logAnswer}>
                <span className={styles.logWho}>You</span>
                {choice.label}
              </p>
              <p>
                <span className={styles.logWho}>Yuzu</span>
                {choice.reply}
              </p>
            </div>
          ))
        )}
      </Dialog>
    </div>
  );
}
