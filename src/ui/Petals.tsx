import { useMemo } from 'react';
import { useSettings } from '../settings/settings';
import { usePrefersReducedMotion } from '../settings/usePrefersReducedMotion';
import styles from './Petals.module.css';

function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export function Petals() {
  const [settings] = useSettings();
  const osReduced = usePrefersReducedMotion();
  const petals = useMemo(() => {
    const rand = seeded(20261220);
    return Array.from({ length: 16 }, (_, i) => ({
      id: i,
      left: `${rand() * 110}%`,
      duration: `${7 + rand() * 8}s`,
      delay: `${-rand() * 12}s`,
      size: 7 + Math.round(rand() * 5),
    }));
  }, []);

  if (settings.reduceMotion || osReduced) return null;

  return (
    <div className={styles.petals} aria-hidden="true">
      {petals.map((p) => (
        <span
          key={p.id}
          className={styles.petal}
          style={{
            left: p.left,
            animationDuration: p.duration,
            animationDelay: p.delay,
            width: p.size,
            height: p.size * 0.8,
          }}
        />
      ))}
    </div>
  );
}
