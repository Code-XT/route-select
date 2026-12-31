import { usePageTitle } from '../layout/usePageTitle';
import { useState, type FormEvent } from 'react';
import { DEFAULT_SETTINGS, useSettings, type Settings } from '../settings/settings';
import { useSession } from '../session/SessionProvider';
import { applyRemember, readStoredToken, type Session } from '../session/session';
import { rewriteSavedCache } from '../queryClient';
import { TipLink } from '../ui/TipLink';
import styles from './Config.module.css';

interface Preset {
  id: string;
  label: string;
  note: string;
  values: Pick<
    Settings,
    'sexualShowBelow' | 'sexualBlurBelow' | 'violenceShowBelow' | 'violenceBlurBelow'
  >;
}

export const IMAGE_PRESETS: Preset[] = [
  {
    id: 'safe',
    label: 'Safe',
    note: 'Show only clearly safe images; blur mildly suggestive ones; hide the rest.',
    values: {
      sexualShowBelow: DEFAULT_SETTINGS.sexualShowBelow,
      sexualBlurBelow: DEFAULT_SETTINGS.sexualBlurBelow,
      violenceShowBelow: DEFAULT_SETTINGS.violenceShowBelow,
      violenceBlurBelow: DEFAULT_SETTINGS.violenceBlurBelow,
    },
  },
  {
    id: 'relaxed',
    label: 'Relaxed',
    note: 'Show more, blur up to suggestive, hide only the most explicit.',
    values: {
      sexualShowBelow: 1.0,
      sexualBlurBelow: 2.01,
      violenceShowBelow: 1.5,
      violenceBlurBelow: 2.01,
    },
  },
  {
    id: 'strict',
    label: 'Hide all non-safe',
    note: 'Anything not safe enough to show is hidden outright — no blurred images.',
    values: {
      sexualShowBelow: DEFAULT_SETTINGS.sexualShowBelow,
      sexualBlurBelow: DEFAULT_SETTINGS.sexualShowBelow,
      violenceShowBelow: DEFAULT_SETTINGS.violenceShowBelow,
      violenceBlurBelow: DEFAULT_SETTINGS.violenceShowBelow,
    },
  },
];

const TEXT_SPEEDS: { value: Settings['textSpeed']; label: string }[] = [
  { value: 'slow', label: 'Slow' },
  { value: 'normal', label: 'Normal' },
  { value: 'fast', label: 'Fast' },
  { value: 'instant', label: 'Instant' },
];

const SPOILER_LEVELS: { value: 0 | 1 | 2; label: string; hint: string }[] = [
  { value: 0, label: '0 — Hide all spoilers', hint: 'Tags and traits marked as spoilers are blurred or hidden.' },
  { value: 1, label: '1 — Show minor spoilers', hint: 'Minor spoilers are shown; major ones stay behind a veil.' },
  { value: 2, label: '2 — Show everything', hint: 'Nothing is hidden. Only if you have already finished it.' },
];

function matchesPreset(settings: Settings, preset: Preset): boolean {
  return (
    settings.sexualShowBelow === preset.values.sexualShowBelow &&
    settings.sexualBlurBelow === preset.values.sexualBlurBelow &&
    settings.violenceShowBelow === preset.values.violenceShowBelow &&
    settings.violenceBlurBelow === preset.values.violenceBlurBelow
  );
}

function pct(n: number): string {
  return n.toFixed(2).replace(/\.?0+$/, '');
}

export function Config() {
  const session = useSession();
  const [settings, update] = useSettings();
  usePageTitle('Config');

  const [token, setToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState(false);
  const [unreachable, setUnreachable] = useState(false);
  const [connected, setConnected] = useState<Session | null>(null);
  const [dismissed, setDismissed] = useState(false);

  const account = dismissed
    ? null
    : session.status === 'ready'
      ? session
      : connected?.status === 'ready'
        ? connected
        : null;

  const savedToken = readStoredToken();

  async function handleConnect(e: FormEvent) {
    e.preventDefault();
    const trimmed = token.trim();
    if (!trimmed || connecting) return;
    setConnecting(true);
    setError(false);
    try {
      const result = await session.connect(trimmed);
      if (result?.status === 'ready') {
        setConnected(result);
        setDismissed(false);
        setToken('');
      } else if (result) {
        setError(true);
        setUnreachable(Boolean(result.unreachable));
      }
    } catch {
      setError(true);
    } finally {
      setConnecting(false);
    }
  }

  function handleSignOut() {
    session.disconnect();
    setConnected(null);
    setDismissed(true);
    setError(false);
  }

  return (
    <div className={`wrap ${styles.page}`}>
      <header className={styles.head}>
        <small>CONFIG</small>
        <h1>Settings</h1>
      </header>

      <section className={styles.panel} aria-label="VNDB account">
        <h2>VNDB account</h2>
        <p className={styles.lead}>
          Your token is stored only in this browser and only sent to VNDB through this
          app&apos;s own proxy. It is never shared with anyone else.
        </p>

        {account && (
          <div className={styles.account}>
            <p>
              Connected as <strong>{account.user?.username}</strong>
            </p>
            <span className={styles.permLabel}>Permissions</span>
            {(account.user?.permissions ?? []).map((perm) => (
              <span key={perm} className="chip">
                {perm}
              </span>
            ))}
            {!account.canWrite && (
              <span className="muted" style={{ fontSize: 11.5 }}>
                (read-only — listwrite is off)
              </span>
            )}
            <button type="button" className={`btn small ${styles.signout}`} onClick={handleSignOut}>
              Sign out
            </button>
          </div>
        )}

        {session.status === 'checking' && !account && (
          <p className={styles.hint}>Checking your saved token…</p>
        )}

        <form onSubmit={(e) => void handleConnect(e)}>
          <h6>{account ? 'Replace token' : 'API token'}</h6>
          <div className={styles.form}>
            <input
              id="vndb-token"
              className={styles.tokenInput}
              aria-label="VNDB API token"
              type={showToken ? 'text' : 'password'}
              value={token}
              placeholder="Paste your VNDB API token"
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => setToken(e.target.value)}
            />
            <button
              type="button"
              className="btn small"
              aria-label={showToken ? 'Hide token' : 'Show token'}
              aria-pressed={showToken}
              onClick={() => setShowToken((s) => !s)}
            >
              {showToken ? 'Hide' : 'Show'}
            </button>
            <button
              type="submit"
              className="btn main"
              disabled={!token.trim() || connecting}
            >
              {connecting ? 'Connecting…' : 'Connect'}
            </button>
          </div>
          {(error || (!account && session.status === 'invalid')) && (
            <p className={styles.error} role="alert">
              {(error ? unreachable : session.unreachable)
                ? "Couldn't reach VNDB to check your token. Check your connection and try again."
                : "VNDB didn't accept that token"}
              {!error && session.unreachable && savedToken && (
                <button
                  type="button"
                  className="btn small"
                  style={{ marginLeft: 10 }}
                  onClick={() => void session.connect(savedToken)}
                >
                  Try again
                </button>
              )}
            </p>
          )}
          <p className={styles.hint}>
            Create a token on your{' '}
            <a href="https://vndb.org/u/tokens" target="_blank" rel="noopener noreferrer">
              VNDB account settings ↗
            </a>
            . Give it the <code>listread</code> permission to load your list, and{' '}
            <code>listwrite</code> if you want to edit entries from here.
          </p>
        </form>

        <label className={styles.check}>
          <input
            type="checkbox"
            checked={settings.rememberToken}
            onChange={(e) => {
              update({ rememberToken: e.target.checked });
              applyRemember();
              rewriteSavedCache();
            }}
          />
          Remember on this device
        </label>
        <p className={styles.hint}>
          On: you stay signed in on this browser. Off: your token is forgotten when this
          tab closes, and your list isn&apos;t saved on this device.
        </p>
      </section>

      <section className={styles.panel} aria-label="Image filters">
        <h2>Image filters</h2>
        <p className={styles.lead}>
          Covers, character portraits, screenshots and backgrounds all follow these
          thresholds. Images below the show threshold are displayed; below the blur
          threshold they are blurred behind a tap-to-reveal veil; everything else is
          hidden without even requesting the file.
        </p>

        <h6>Presets</h6>
        <div className={styles.presets}>
          {IMAGE_PRESETS.map((preset) => {
            const active = matchesPreset(settings, preset);
            return (
              <button
                key={preset.id}
                type="button"
                className={`tg ${active ? 'on' : ''}`}
                aria-pressed={active}
                title={preset.note}
                onClick={() => update(preset.values)}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
        <p className={styles.presetNote}>
          Safe: show &lt; {pct(IMAGE_PRESETS[0].values.sexualShowBelow)} sexual /{' '}
          {pct(IMAGE_PRESETS[0].values.violenceShowBelow)} violence, blur &lt;{' '}
          {pct(IMAGE_PRESETS[0].values.sexualBlurBelow)}. Relaxed: show &lt;{' '}
          {pct(IMAGE_PRESETS[1].values.sexualShowBelow)} /{' '}
          {pct(IMAGE_PRESETS[1].values.violenceShowBelow)}, blur &lt;{' '}
          {pct(IMAGE_PRESETS[1].values.sexualBlurBelow)}. Hide all non-safe: blur
          thresholds match the show thresholds.
        </p>

        <h6>Thresholds</h6>
        <div className={styles.sliders}>
          <div className={styles.sliderField}>
            <label htmlFor="sexual-show">
              Sexual — show below <b>{pct(settings.sexualShowBelow)}</b>
            </label>
            <input
              id="sexual-show"
              className={styles.slider}
              type="range"
              min={0}
              max={2.5}
              step={0.05}
              value={settings.sexualShowBelow}
              onChange={(e) => update({ sexualShowBelow: Number(e.target.value) })}
            />
          </div>
          <div className={styles.sliderField}>
            <label htmlFor="sexual-blur">
              Sexual — blur below <b>{pct(settings.sexualBlurBelow)}</b>
            </label>
            <input
              id="sexual-blur"
              className={styles.slider}
              type="range"
              min={0}
              max={2.5}
              step={0.05}
              value={settings.sexualBlurBelow}
              onChange={(e) => update({ sexualBlurBelow: Number(e.target.value) })}
            />
          </div>
          <div className={styles.sliderField}>
            <label htmlFor="violence-show">
              Violence — show below <b>{pct(settings.violenceShowBelow)}</b>
            </label>
            <input
              id="violence-show"
              className={styles.slider}
              type="range"
              min={0}
              max={2.5}
              step={0.05}
              value={settings.violenceShowBelow}
              onChange={(e) => update({ violenceShowBelow: Number(e.target.value) })}
            />
          </div>
          <div className={styles.sliderField}>
            <label htmlFor="violence-blur">
              Violence — blur below <b>{pct(settings.violenceBlurBelow)}</b>
            </label>
            <input
              id="violence-blur"
              className={styles.slider}
              type="range"
              min={0}
              max={2.5}
              step={0.05}
              value={settings.violenceBlurBelow}
              onChange={(e) => update({ violenceBlurBelow: Number(e.target.value) })}
            />
          </div>
        </div>
      </section>

      <section className={styles.panel} aria-label="Spoilers">
        <h2>Spoilers</h2>
        <p className={styles.lead}>
          Controls how tags, traits and other marked details are shown across the site.
        </p>
        <div className={styles.radios} role="radiogroup" aria-label="Spoiler level">
          {SPOILER_LEVELS.map((opt) => (
            <label key={opt.value} className={styles.radio}>
              <input
                type="radio"
                name="spoiler-level"
                value={opt.value}
                checked={settings.spoilerLevel === opt.value}
                onChange={() => update({ spoilerLevel: opt.value })}
              />
              <span style={{ color: 'var(--paper)', fontSize: 13 }}>
                {opt.label}
                <span>{opt.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </section>

      <section className={styles.panel} aria-label="Reading">
        <h2>Reading</h2>
        <h6>Text speed</h6>
        <div className={styles.row}>
          <label htmlFor="text-speed" className="muted" style={{ fontSize: 13 }}>
            Text speed
          </label>
          <select
            id="text-speed"
            className={styles.select}
            value={settings.textSpeed}
            onChange={(e) => update({ textSpeed: e.target.value as Settings['textSpeed'] })}
          >
            {TEXT_SPEEDS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          <span className={styles.hint} style={{ marginTop: 0 }}>
            Instant shows the whole line at once.
          </span>
        </div>

        <label className={styles.check}>
          <input
            type="checkbox"
            checked={settings.reduceMotion}
            onChange={(e) => update({ reduceMotion: e.target.checked })}
          />
          Reduce motion
        </label>
        <p className={styles.hint}>
          Turns off petals, tilts and fades, and makes text appear instantly. Your
          system&apos;s reduced-motion setting is honoured automatically too.
        </p>
      </section>

      <TipLink className={styles.hint} before="Route Select is free, with no ads. If it found you a good read, you can">
        leave a tip
      </TipLink>
      <p className={styles.hint}>
        Page visits are counted anonymously and without cookies, so we know what gets used. Your
        searches, filters, list and account are never part of that.
      </p>
    </div>
  );
}
