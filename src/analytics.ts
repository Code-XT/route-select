import { inject, pageview } from '@vercel/analytics';

/** Set while building on Vercel; local and preview copies count nothing. */
declare const __ON_VERCEL__: boolean;

/**
 * The page as it is counted: which kind it is and, for VNDB entries, which one.
 * Search words, filters and list labels stay in the browser.
 */
export function countedPage(pathname: string): { route: string; path: string } {
  const entry = /^\/([vcspgir])\/\d{1,9}$/.exec(pathname);
  if (entry) return { route: `/${entry[1]}/[id]`, path: pathname };
  if (pathname.startsWith('/list')) return { route: '/list', path: '/list' };
  const known = ['/', '/search', '/discover', '/discover/route', '/discover/free', '/config'];
  const path = known.includes(pathname) ? pathname : '/not-found';
  return { route: path, path };
}

/** The address with everything after the page itself removed. */
export function cleanUrl(url: string): string {
  const parsed = new URL(url);
  return parsed.origin + countedPage(parsed.pathname).path;
}

let started = false;

export function countPage(pathname: string): void {
  if (typeof __ON_VERCEL__ === 'undefined' || !__ON_VERCEL__) return;
  if (!started) {
    started = true;
    inject({
      disableAutoTrack: true,
      beforeSend: (event) => ({ ...event, url: cleanUrl(event.url) }),
    });
  }
  pageview(countedPage(pathname));
}
