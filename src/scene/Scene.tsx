import { memo, useMemo, type CSSProperties } from 'react';
import { useSettings } from '../settings/settings';
import { usePrefersReducedMotion } from '../settings/usePrefersReducedMotion';
import type { SceneState, TimeOfDay, Weather } from './sceneState';
import { litPath, seeded, townscape, VIEW_H, VIEW_W } from './townscape';
import styles from './Scene.module.css';

const TIMES: TimeOfDay[] = ['dawn', 'day', 'dusk', 'night'];

const COUNT: Partial<Record<Weather, number>> = {
  petals: 22,
  leaves: 14,
  fireflies: 26,
  rain: 60,
  snow: 46,
  meteors: 4,
  rewind: 26,
};

function Particles({ weather }: { weather: Weather }) {
  const count = COUNT[weather] ?? 0;
  const bits = useMemo(() => {
    const rand = seeded(20261220 + count);
    return Array.from({ length: count }, () => ({
      '--x': `${(rand() * 108 - 4).toFixed(1)}%`,
      '--y': `${(rand() * 100).toFixed(1)}%`,
      '--r': rand().toFixed(2),
      '--t': (rand() * -1).toFixed(3),
    }));
  }, [count]);
  return (
    <div className={`${styles.particles} ${styles[weather] ?? ''}`}>
      {bits.map((bit, i) => (
        <i key={i} style={bit as CSSProperties} />
      ))}
    </div>
  );
}

function Stars() {
  const d = useMemo(() => {
    const rand = seeded(99);
    return Array.from({ length: 130 }, () => {
      const x = Math.round(rand() * 1600);
      const y = Math.round(rand() * rand() * 620);
      const r = (0.5 + rand() * 1.1).toFixed(1);
      return `M${x} ${y}m-${r} 0a${r} ${r} 0 1 0 ${Number(r) * 2} 0a${r} ${r} 0 1 0 -${Number(r) * 2} 0`;
    }).join('');
  }, []);
  return (
    <svg className={styles.stars} viewBox="0 0 1600 620" preserveAspectRatio="xMidYMin slice">
      <path d={d} />
    </svg>
  );
}

function Cloud({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 620 230">
      <path
        className={styles.cloudShade}
        d="M20 214c-26-34 14-70 52-62 2-46 62-66 96-38 14-58 92-84 138-42 34-44 116-32 128 26 44-20 92 10 86 54 48-6 92 26 80 62Z"
      />
      <path
        className={styles.cloudLight}
        d="M52 196c-14-26 14-46 44-38 4-38 56-54 84-28 16-52 88-72 126-34 34-38 104-24 114 24 34-18 78 6 74 42-60-16-96 8-142 6-58-2-96-26-150-10-52 14-98 14-150 38Z"
      />
    </svg>
  );
}

function Train() {
  return (
    <g className={styles.train}>
      {[0, 1, 2, 3].map((i) => (
        <g key={i} transform={`translate(${i * 164} 0)`}>
          <path className={styles.trainBody} d="M3 306h156q3 0 3 4v31H0v-31q0-4 3-4Z" />
          <path
            className={styles.trainWindows}
            d="M10 313h22v12h-22ZM38 313h22v12h-22ZM66 313h22v12h-22ZM94 313h22v12h-22ZM122 313h28v12h-28Z"
          />
          <path className={styles.trainStripe} d="M0 331h162v3H0Z" />
        </g>
      ))}
    </g>
  );
}

/** Poles stand on the near bank; each wire sags to the next one. */
const POLES = [-160, 210, 640, 1090, 1520, 1880];
const POLE_PATH = POLES.map(
  (x) => `M${x} 420V188h6v232ZM${x - 34} 204h74v5h-74ZM${x - 26} 226h58v4h-58ZM${x + 8} 238h13v26h-13Z`,
).join('');
const WIRE_PATH = [-30, 36, -22, 30]
  .map((dx, line) => {
    const y = line < 2 ? 203 : 225;
    return POLES.slice(1)
      .map((x, i) => {
        const from = POLES[i] + dx + 3;
        const to = x + dx + 3;
        return `M${from} ${y}Q${(from + to) / 2} ${y + 44 + line * 5} ${to} ${y}`;
      })
      .join('');
  })
  .join('');

const ARCHES = Array.from({ length: 17 }, (_, i) => `M${i * 100 + 12} 420v-32q38-26 76 0v32Z`).join('');

function TownLayer({ town, lights }: Pick<SceneState, 'town' | 'lights'>) {
  const scape = townscape(town);
  const lit = useMemo(() => litPath(scape.windows, lights), [scape, lights]);
  return (
    <g className={styles.townFade}>
      <path className={styles.far} d={scape.far} />
      <path className={styles.mid} d={scape.mid} />
      <path key={lights} className={styles.windows} d={lit} />
    </g>
  );
}

export interface SceneProps extends SceneState {
  className?: string;
}

/**
 * The site's backdrop: a sky, a town on the far side of the tracks and some
 * weather. It is decoration, so assistive technology skips it.
 */
export const Scene = memo(function Scene({ time, weather, town, lights, className }: SceneProps) {
  const [settings] = useSettings();
  const still = usePrefersReducedMotion() || settings.reduceMotion;

  return (
    <div
      className={`${styles.scene} ${className ?? ''}`}
      data-time={time}
      data-weather={weather}
      data-town={town}
      aria-hidden="true"
    >
      {TIMES.map((t) => (
        <div key={t} className={`${styles.sky} ${styles[t]}`} data-on={t === time} />
      ))}
      <Stars />
      <div className={styles.orb} />
      <Cloud className={`${styles.cloud} ${styles.cloudA}`} />
      <Cloud className={`${styles.cloud} ${styles.cloudB}`} />
      <svg
        className={styles.land}
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        preserveAspectRatio="xMidYMax slice"
      >
        <path
          className={styles.hills}
          d="M0 420V262q130-74 270-36 120-92 268-18 150-70 300 10 168-104 330-14 130-66 252 6 100-40 180-8v218Z"
        />
        <TownLayer key={town} town={town} lights={lights} />
        <Train />
        <path className={styles.near} d="M0 340h1600v80H0ZM0 336h1600v2H0Z" />
        <path className={styles.arches} d={ARCHES} />
        <path className={styles.wires} d={WIRE_PATH} />
        <path className={styles.poles} d={POLE_PATH} />
      </svg>
      <div className={styles.ground} />
      {weather === 'fog' && <div className={styles.fog} />}
      {!still && <Particles key={weather} weather={weather} />}
    </div>
  );
});
