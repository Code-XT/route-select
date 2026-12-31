import {
  getCharacter,
  getProducer,
  getRelease,
  getStaff,
  getTag,
  getTrait,
  getVn,
  qk,
} from './api/queries';
import type { QueryClient } from '@tanstack/react-query';
import type { Vn } from './api/types';

const HALF_HOUR = 30 * 60 * 1000;
const DWELL_MS = 120;
/** Leaves most of VNDB's 200 requests per 5 minutes for pages actually opened. */
const MAX_PER_MINUTE = 10;

const LOADERS = {
  v: { key: qk.vn, get: getVn },
  c: { key: qk.character, get: getCharacter },
  s: { key: qk.staff, get: getStaff },
  p: { key: qk.producer, get: getProducer },
  g: { key: qk.tag, get: getTag },
  i: { key: qk.trait, get: getTrait },
  r: { key: qk.release, get: getRelease },
} as const;

/** Starts loading what an address like `/v/7` will need, unless it's already here. */
export function prefetchPath(client: QueryClient, path: string): void {
  const match = /^\/([vcspgir])\/(\d{1,9})$/.exec(path);
  if (!match) return;
  const loader = LOADERS[match[1] as keyof typeof LOADERS];
  const id = match[1] + match[2];
  void client.prefetchQuery({
    queryKey: loader.key(id),
    queryFn: (): Promise<unknown> => loader.get(id),
    staleTime: HALF_HOUR,
  });
}

/**
 * Loads a page's data once a mouse rests on its link. Touch is left out: a
 * finger landing on a card is usually the start of a scroll.
 */
export function prefetchOnHover(client: QueryClient): () => void {
  let timer: number | undefined;
  let recent: number[] = [];

  function onOver(event: PointerEvent) {
    window.clearTimeout(timer);
    if (event.pointerType !== 'mouse' || !(event.target instanceof Element)) return;
    const link = event.target.closest<HTMLAnchorElement>('a[href^="/"]');
    if (!link) return;
    timer = window.setTimeout(() => {
      const saveData = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
      const now = Date.now();
      recent = recent.filter((at) => now - at < 60_000);
      if (saveData || recent.length >= MAX_PER_MINUTE) return;
      recent.push(now);
      prefetchPath(client, link.pathname);
    }, DWELL_MS);
  }

  document.addEventListener('pointerover', onOver, { passive: true });
  return () => {
    window.clearTimeout(timer);
    document.removeEventListener('pointerover', onOver);
  };
}

/** What a shelf or search result already told us about a VN, to show while the rest loads. */
export function findVnCard(client: QueryClient, id: string): Vn | undefined {
  for (const query of client.getQueryCache().getAll()) {
    if (query.queryKey[0] !== 'search' && query.queryKey[0] !== 'shelf') continue;
    const data = query.state.data as
      | { results?: Partial<Vn>[]; pages?: { results?: Partial<Vn>[] }[] }
      | undefined;
    const lists = data?.pages?.map((p) => p.results) ?? [data?.results];
    for (const list of lists) {
      const hit = list?.find((item) => item?.id === id);
      if (hit?.title) return hit as Vn;
    }
  }
  return undefined;
}
