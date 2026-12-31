import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Filter, Vn } from '../api/types';
import { endingName, listEndings, unlockEnding, type Ending } from '../discover/endings';
import { routeScript } from '../discover/routeScript';
import { randomVn } from '../discover/random';
import { loadRun } from '../discover/runs';
import { useVisit } from '../history/useVisit';
import { Scene } from '../scene/Scene';
import { DEFAULT_SCENE } from '../scene/sceneState';
import { useSettings } from '../settings/settings';
import { ChoiceRibbon } from '../ui/ChoiceRibbon';
import { Cover } from '../ui/Cover';
import { Section } from '../ui/Section';
import { Textbox } from '../ui/Textbox';
import styles from './Discover.module.css';

const VIA_LABEL: Record<Ending['via'], string> = {
  route: 'New Game',
  free: 'Free Time',
  roll: 'Roll',
};

function todayIso(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function Discover() {
  const navigate = useNavigate();
  const [settings] = useSettings();
  const [rollOpen, setRollOpen] = useState(false);
  const [hasScreenshot, setHasScreenshot] = useState(false);
  const [minVotes, setMinVotes] = useState(false);
  const [released, setReleased] = useState(false);
  const [rolling, setRolling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flipping, setFlipping] = useState<Vn | null>(null);
  const [endings, setEndings] = useState<Ending[]>(() => listEndings());
  const timerRef = useRef<number | null>(null);
  const resumable = loadRun();

  useVisit('/discover', 'Discover', 'page');

  useEffect(() => {
    return () => {
      if (timerRef.current != null) window.clearTimeout(timerRef.current);
    };
  }, []);

  async function handleRoll() {
    if (rolling || flipping) return;
    setRolling(true);
    setError(null);
    const filters: Filter[] = [];
    if (hasScreenshot) filters.push(['has_screenshot', '=', 1]);
    if (minVotes) filters.push(['votecount', '>=', 50]);
    if (released) filters.push(['released', '<=', todayIso()]);

    try {
      const vn = await randomVn(filters);
      if (!vn) {
        setError(
          'Yuzu: "Three blind draws and nothing but gaps. The dice owe you one — try again."',
        );
        setRolling(false);
        return;
      }
      unlockEnding({
        name: endingName(vn.id),
        vnId: vn.id,
        title: vn.title,
        image: vn.image,
        via: 'roll',
      });
      setEndings(listEndings());
      const target = `/v/${vn.id.replace(/^v/, '')}`;
      const reduced =
        settings.reduceMotion ||
        (typeof window !== 'undefined' &&
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      if (reduced) {
        navigate(target);
        return;
      }
      setFlipping(vn);
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        navigate(target);
      }, 420);
    } catch {
      setError('The dice rolled off the table. Check your connection and try again.');
      setRolling(false);
    }
  }

  return (
    <div className={`wrap ${styles.page}`}>
      <Section kicker="DISCOVER" title="Don't know what to read?" />

      <div className={styles.doors}>
        <Link to="/discover/route" className={`${styles.door} ${styles.doorNew}`}>
          <div className={styles.k}>NEW GAME</div>
          <h3>Let Yuzu pick</h3>
          <p>
            Five choices about mood, length and how much you want to suffer. Each answer
            becomes a real VNDB filter. You finish with a named ending that&apos;s your
            next VN, minus anything already on your list.
          </p>
          <div className={styles.go}>Start →</div>
        </Link>

        <Link to="/discover/free" className={`${styles.door} ${styles.doorFree}`}>
          <div className={styles.k}>FREE TIME</div>
          <h3>Wander</h3>
          <p>
            Follow real connections across VNs, characters, creators and tags. Your trail
            map, found VNs and past wanders stay saved, so you can pick up where you left
            off — unlike a one-off roll.
          </p>
          <div className={styles.go}>
            {resumable ? 'Continue your wander →' : 'Start a wander →'}
          </div>
        </Link>

        <button
          type="button"
          className={`${styles.door} ${styles.doorRoll}`}
          aria-expanded={rollOpen}
          onClick={() => setRollOpen((open) => !open)}
        >
          <div className={styles.k}>ROLL</div>
          <h3>Random VN</h3>
          <p>
            One button, one random page from the whole database. Filters are optional:
            &quot;has screenshots&quot;, &quot;at least 50 votes&quot;, &quot;released&quot;.
            No questions asked, just spin and go.
          </p>
          <div className={styles.go}>Roll →</div>
        </button>
      </div>

      {rollOpen && (
        <section className={styles.rollPanel} aria-label="Random VN roll">
          <span className={styles.rollTitle}>Roll the dice</span>
          <div className={styles.rollToggles}>
            <label
              className={`${styles.rollToggle} ${hasScreenshot ? styles.rollToggleOn : ''}`}
            >
              <input
                type="checkbox"
                checked={hasScreenshot}
                onChange={(e) => setHasScreenshot(e.target.checked)}
              />
              Has screenshots
            </label>
            <label className={`${styles.rollToggle} ${minVotes ? styles.rollToggleOn : ''}`}>
              <input
                type="checkbox"
                checked={minVotes}
                onChange={(e) => setMinVotes(e.target.checked)}
              />
              At least 50 votes
            </label>
            <label className={`${styles.rollToggle} ${released ? styles.rollToggleOn : ''}`}>
              <input
                type="checkbox"
                checked={released}
                onChange={(e) => setReleased(e.target.checked)}
              />
              Released
            </label>
          </div>
          <button
            type="button"
            className={`btn main ${styles.rollBtn}`}
            disabled={rolling || flipping != null}
            onClick={() => void handleRoll()}
          >
            {rolling ? 'Rolling…' : 'Roll'}
          </button>
          <p className={styles.rollHint}>
            One random VN from the whole database. No list filtering — that&apos;s what New
            Game is for.
          </p>
          {error && (
            <p className={`${styles.rollError} yuzu-line`} role="alert">
              {error}
            </p>
          )}
        </section>
      )}

      <section className={styles.mini} aria-label="Start with a mood">
        <Scene {...DEFAULT_SCENE} />
        <div className={styles.miniChoices}>
          <ChoiceRibbon
            choices={routeScript[0].choices.slice(0, 5)}
            onPick={(choice) => navigate('/discover/route', { state: { opening: choice.key } })}
          />
        </div>
        <div className={styles.miniText}>
          <Textbox name="Yuzu">
            <p>What kind of night is it? Pick one and we&apos;ve already started.</p>
          </Textbox>
        </div>
      </section>

      <section className={styles.endings} aria-label="Endings gallery">
        <Section kicker="ENDINGS" title="Endings you've unlocked" />
        {endings.length === 0 ? (
          <p className="muted" style={{ fontSize: 13 }}>
            No endings yet. Play a New Game route, wander in Free Time, or roll the dice —
            every VN you land on gets an ending card here.
          </p>
        ) : (
          <div className={styles.endingGrid}>
            {[...endings].reverse().map((ending) => (
              <Link
                key={`${ending.no}-${ending.vnId}-${ending.at}`}
                to={`/v/${ending.vnId.replace(/^v/, '')}`}
                className={styles.endingCard}
              >
                <Cover
                  image={ending.image}
                  alt=""
                  ratio="3/4"
                  className={styles.endingCover}
                />
                <div className={styles.endingBody}>
                  <div className={styles.endingNo}>
                    ENDING {String(ending.no).padStart(2, '0')}
                  </div>
                  <h4>{ending.name}</h4>
                  <p>{ending.title}</p>
                  <span className={styles.endingVia}>{VIA_LABEL[ending.via]}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {flipping && (
        <div className={styles.flipOverlay} role="status" aria-live="polite">
          <div>
            <small>ROLLING…</small>
            <h2>{flipping.title}</h2>
          </div>
        </div>
      )}
    </div>
  );
}
