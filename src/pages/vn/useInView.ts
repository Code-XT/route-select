import { useEffect, useRef, useState } from 'react';

/**
 * Tracks whether an element has scrolled near the viewport so that heavy
 * sections can fetch their data lazily. Falls back to "visible immediately"
 * when IntersectionObserver is unavailable (tests, very old browsers).
 */
export function useInView<T extends Element>(
  rootMargin = '400px',
): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(
    () => typeof IntersectionObserver === 'undefined',
  );

  useEffect(() => {
    if (inView) return;
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [inView, rootMargin]);

  return [ref, inView];
}
