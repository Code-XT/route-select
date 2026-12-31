import { useEffect, useRef, useState } from 'react';
import { useSettings } from '../../settings/settings';
import styles from './vn.module.css';

function scrollToSection(id: string, reduceMotion: boolean): (() => void) | undefined {
  const node = document.getElementById(id);
  if (!node) return undefined;
  const osReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (!node.hasAttribute('tabindex')) node.setAttribute('tabindex', '-1');
  node.focus({ preventScroll: true });
  node.scrollIntoView({
    behavior: reduceMotion || osReduced ? 'auto' : 'smooth',
    block: 'start',
  });
  return holdInPlace(node);
}

const HOLD_MS = 4000;

/**
 * Sections above load as they scroll past and push the target down. Line it up
 * again each time that happens, until things settle or the reader takes over.
 */
function holdInPlace(node: HTMLElement): (() => void) | undefined {
  const page = node.closest('article');
  if (!page || typeof ResizeObserver === 'undefined') return undefined;
  let height = page.offsetHeight;
  const observer = new ResizeObserver(() => {
    if (page.offsetHeight === height) return;
    height = page.offsetHeight;
    node.scrollIntoView({ behavior: 'auto', block: 'start' });
  });
  const takeover = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
  const stop = () => {
    observer.disconnect();
    window.clearTimeout(timer);
    takeover.forEach((type) => window.removeEventListener(type, stop));
  };
  const timer = window.setTimeout(stop, HOLD_MS);
  takeover.forEach((type) => window.addEventListener(type, stop, { passive: true }));
  observer.observe(page);
  return stop;
}

/** Beside the title on wide screens; on phones, a strip that stays at the top. */
export function SectionMenu({ items }: { items: { id: string; label: string }[] }) {
  const [settings] = useSettings();
  const [current, setCurrent] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const release = useRef<(() => void) | undefined>(undefined);

  useEffect(() => () => release.current?.(), []);

  const ids = items.map((item) => item.id).join(' ');

  // The section crossing a line near the top of the screen is the one being read.
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setCurrent(entry.target.id);
          else setCurrent((now) => (now === entry.target.id ? null : now));
        }
      },
      { rootMargin: '-20% 0px -79% 0px' },
    );
    for (const id of ids.split(' ')) {
      const node = document.getElementById(id);
      if (node) observer.observe(node);
    }
    return () => observer.disconnect();
  }, [ids]);

  // Keep the current name in sight when the strip is wider than the screen.
  useEffect(() => {
    const nav = navRef.current;
    const link = nav?.querySelector<HTMLElement>('[aria-current]');
    if (!nav || !link || nav.scrollWidth <= nav.clientWidth) return;
    nav.scrollTo?.({ left: link.offsetLeft - (nav.clientWidth - link.offsetWidth) / 2 });
  }, [current]);

  return (
    <nav ref={navRef} className={styles.vnmenu} aria-label="Sections">
      {items.map((item) => (
        <a
          key={item.id}
          href={`#${item.id}`}
          aria-current={item.id === current ? 'location' : undefined}
          onClick={(e) => {
            e.preventDefault();
            release.current?.();
            release.current = scrollToSection(item.id, settings.reduceMotion);
          }}
        >
          {item.label}
        </a>
      ))}
    </nav>
  );
}
