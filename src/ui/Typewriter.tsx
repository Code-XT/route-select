import { useCallback, useEffect, useRef, useState } from 'react';
import { useSettings } from '../settings/settings';
import { usePrefersReducedMotion } from '../settings/usePrefersReducedMotion';
import styles from './Typewriter.module.css';

const SPEED_MS: Record<'slow' | 'normal' | 'fast', number> = {
  slow: 55,
  normal: 28,
  fast: 12,
};

export interface TypewriterProps {
  text: string;
  speed?: 'slow' | 'normal' | 'fast' | 'instant';
  onDone?: () => void;
  /** Show the whole line now, for a parent that handles its own clicks and keys. */
  complete?: boolean;
  className?: string;
}

export function Typewriter({ text, speed, onDone, complete: forced, className }: TypewriterProps) {
  const [settings] = useSettings();
  const osReduced = usePrefersReducedMotion();
  const effective = speed ?? settings.textSpeed;
  const instant =
    effective === 'instant' ||
    settings.textSpeed === 'instant' ||
    settings.reduceMotion ||
    osReduced;
  const [count, setCount] = useState(instant ? text.length : 0);
  const doneRef = useRef(false);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    doneRef.current = false;
    if (instant) {
      setCount(text.length);
      return;
    }
    setCount(0);
    if (!text.length) return;
    const ms = SPEED_MS[effective as 'slow' | 'normal' | 'fast'] ?? SPEED_MS.normal;
    const id = window.setInterval(() => {
      setCount((c) => {
        if (c + 1 >= text.length) {
          window.clearInterval(id);
          return text.length;
        }
        return c + 1;
      });
    }, ms);
    return () => window.clearInterval(id);
  }, [text, instant, effective]);

  useEffect(() => {
    if ((instant || count >= text.length) && !doneRef.current) {
      doneRef.current = true;
      if (text.length > 0 || instant) onDoneRef.current?.();
    }
  }, [count, instant, text.length]);

  const complete = useCallback(() => {
    setCount(text.length);
  }, [text.length]);

  useEffect(() => {
    if (forced) complete();
  }, [forced, complete]);

  return (
    <span
      className={`${styles.text} ${className ?? ''}`}
      onClick={complete}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          complete();
        }
      }}
      title="Click or press Space to finish"
    >
      {text.slice(0, count)}
    </span>
  );
}
