import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { vnByFilters } from '../api/queries';
import type { Vn } from '../api/types';
import {
  buildRouteFilters,
  pickEnding,
  ROUTE_RESULT_FIELDS,
} from '../discover/routeFilters';
import { findChoice, routeScript, type RouteChoice } from '../discover/routeScript';
import { useList } from '../list/useList';
import { ChoiceRibbon } from '../ui/ChoiceRibbon';
import { Textbox } from '../ui/Textbox';
import { Typewriter } from '../ui/Typewriter';
import { EndingScreen } from './route/EndingScreen';
import styles from './route/route.module.css';

const SAVE_KEY = 'rs-route-save';

interface SavedRoute {
  step: number;
  picks: string[];
}

function loadSavedPicks(): RouteChoice[] {
  try {
    if (typeof window === 'undefined') return [];
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Partial<SavedRoute>;
    if (!parsed || !Array.isArray(parsed.picks)) return [];
    const out: RouteChoice[] = [];
    for (let i = 0; i < routeScript.length; i += 1) {
      const key = parsed.picks[i];
      if (typeof key !== 'string') break;
      const choice = findChoice(key);
      if (!choice || !routeScript[i].choices.includes(choice)) break;
      out.push(choice);
    }
    return out;
  } catch {
    return [];
  }
}

function saveRoute(picks: RouteChoice[]): void {
  try {
    if (typeof window === 'undefined') return;
    const data: SavedRoute = { step: picks.length, picks: picks.map((p) => p.key) };
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Storage is optional; the route still plays without it.
  }
}

export function Route() {
  const list = useList();
  const [picks, setPicks] = useState<RouteChoice[]>(() => loadSavedPicks());
  const [lineIdx, setLineIdx] = useState(0);
  const [picked, setPicked] = useState<Vn | null>(null);
  const [badEnd, setBadEnd] = useState(false);

  const stepIndex = picks.length;
  const done = stepIndex >= routeScript.length;
  const step = done ? null : routeScript[stepIndex];

  const finalFilters = useMemo(() => buildRouteFilters(picks), [picks]);
  const filtersKey = useMemo(() => JSON.stringify(finalFilters), [finalFilters]);

  const query = useQuery({
    queryKey: ['route-ending', filtersKey],
    queryFn: () =>
      vnByFilters(finalFilters, {
        sort: 'rating',
        reverse: true,
        results: 100,
        fields: ROUTE_RESULT_FIELDS,
      }),
    enabled: done,
    staleTime: 10 * 60 * 1000,
  });

  const results = query.data?.results;

  useEffect(() => {
    if (!done || picked || badEnd || query.isError) return;
    if (list.isLoading) return;
    if (!results) return;
    const choice = pickEnding(results, list.byVn);
    if (choice) setPicked(choice);
    else setBadEnd(true);
  }, [done, picked, badEnd, results, query.isError, list.byVn, list.isLoading]);

  const handlePick = useCallback((choice: RouteChoice) => {
    setPicks((prev) => {
      if (prev.length >= routeScript.length) return prev;
      const next = [...prev, choice];
      saveRoute(next);
      return next;
    });
    setLineIdx(0);
    setPicked(null);
    setBadEnd(false);
  }, []);

  const lines = step?.lines ?? [];
  const lastLine = lines.length - 1;
  const caret = lineIdx < lastLine;

  function advanceLine() {
    if (step && lineIdx < step.lines.length - 1) setLineIdx((i) => i + 1);
  }

  useEffect(() => {
    if (done || badEnd || picked) return;
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'BUTTON' ||
          target.isContentEditable)
      ) {
        return;
      }
      const lineCount = routeScript[picks.length]?.lines.length ?? 1;
      if (e.ctrlKey && e.key === 'Control') {
        setLineIdx(Math.max(0, lineCount - 1));
        return;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        if (e.ctrlKey) {
          setLineIdx(Math.max(0, lineCount - 1));
          return;
        }
        e.preventDefault();
        setLineIdx((i) => Math.min(i + 1, Math.max(0, lineCount - 1)));
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [done, badEnd, picked, picks.length]);

  function handleBackOne() {
    setPicks((prev) => {
      const next = prev.slice(0, -1);
      saveRoute(next);
      return next;
    });
    setPicked(null);
    setBadEnd(false);
    setLineIdx(0);
  }

  function handleRestart() {
    setPicks([]);
    setPicked(null);
    setBadEnd(false);
    setLineIdx(0);
    saveRoute([]);
  }

  function handleReroll() {
    if (!results || !picked) return;
    const next = pickEnding(
      results.filter((vn) => vn.id !== picked.id),
      list.byVn,
    );
    if (next) setPicked(next);
  }

  if (done) {
    if (picked) {
      return (
        <div className={`wrap ${styles.page}`}>
          <EndingScreen vn={picked} byVn={list.byVn} via="route" onReroll={handleReroll} />
        </div>
      );
    }

    if (badEnd) {
      return (
        <div className={`wrap ${styles.page}`}>
          <div className={styles.badEnd} role="alert">
            <div className={styles.badEndKicker}>BAD END</div>
            <h1>Nobody told me the route was a dead end.</h1>
            <Textbox name="Yuzu">
              <p>
                Even I can&apos;t route around zero results. Your filters were too spicy — or
                your list already contains every gem VNDB has ever heard of. Go on, change one
                answer. I&apos;ll pretend I didn&apos;t notice.
              </p>
            </Textbox>
            <div className={styles.badEndActions}>
              <button type="button" className="btn main" onClick={handleBackOne}>
                Load last choice
              </button>
              <button type="button" className="btn" onClick={handleRestart}>
                Start over
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (query.isError) {
      return (
        <div className={`wrap ${styles.page}`}>
          <div className={`error-box ${styles.loadingBox}`} role="alert">
            <p>
              Yuzu dropped her list of candidates.{' '}
              {query.error instanceof Error ? query.error.message : ''}
            </p>
            <div className={styles.badEndActions}>
              <button type="button" className="btn main" onClick={() => void query.refetch()}>
                Try again
              </button>
              <button type="button" className="btn" onClick={handleBackOne}>
                Load last choice
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className={`wrap ${styles.page}`}>
        <div className={styles.loadingBox}>
          <Textbox name="Yuzu" caret>
            <p>
              <Typewriter text="Reading through the candidates… give me a second." />
            </p>
          </Textbox>
        </div>
      </div>
    );
  }

  return (
    <div className={`wrap ${styles.page}`}>
      <div className={styles.head}>
        <Link to="/discover" className={styles.back}>
          ← Discover
        </Link>
        <span className={styles.progress}>
          CHOICE {Math.min(stepIndex + 1, routeScript.length)} / {routeScript.length}
        </span>
      </div>

      <div className={styles.layout}>
        <div className={styles.scene}>
          {step && (
            <div className={styles.choices}>
              <ChoiceRibbon choices={step.choices} onPick={handlePick} />
            </div>
          )}

          <div className={styles.stage}>
            <div
              className={styles.lineBox}
              role="button"
              tabIndex={0}
              aria-label="Next line"
              onClick={advanceLine}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault();
                  advanceLine();
                }
              }}
            >
              <Textbox name="Yuzu" caret={caret}>
                <p className={styles.line}>
                  <Typewriter text={lines[lineIdx] ?? ''} />
                </p>
              </Textbox>
            </div>
            <div className={styles.hintRow}>
              <span>Press 1–{step?.choices.length ?? 0} to choose · Space / Enter for the next line</span>
              <span>Ctrl skips the line</span>
            </div>
          </div>
        </div>

        <aside className={styles.log} aria-label="Route log">
          <h2>LOG</h2>
          {picks.length === 0 ? (
            <p className={styles.logEmpty}>
              Your answers and Yuzu&apos;s replies will collect here as you go.
            </p>
          ) : (
            picks.map((choice, i) => (
              <div className={styles.logEntry} key={`${i}-${choice.key}`}>
                {routeScript[i].lines.map((line, j) => (
                  <p key={j}>
                    <span className={styles.logWho}>Yuzu</span>
                    {line}
                  </p>
                ))}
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
        </aside>
      </div>
    </div>
  );
}
