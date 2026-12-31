import { useEffect } from 'react';

const SITE = 'Route Select';

/** Names the browser tab after the page; `null` while the name is still loading. */
export function usePageTitle(title?: string | null): void {
  useEffect(() => {
    document.title = title ? `${title} · ${SITE}` : SITE;
  }, [title]);
}
