import { QueryClient } from '@tanstack/react-query';
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import { persistQueryClientSave, removeOldestQuery } from '@tanstack/react-query-persist-client';
import { getSettings } from './settings/settings';

const TEN_MIN = 10 * 60 * 1000;
export const DAY_MS = 24 * 60 * 60 * 1000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: TEN_MIN,
      gcTime: DAY_MS,
      retry: (failureCount, error) => {
        const status = (error as { status?: number } | null)?.status;
        if (status === 400 || status === 404 || status === 401) return false;
        return failureCount < 2;
      },
      refetchOnWindowFocus: false,
    },
  },
});

function makeStorage(): Storage | undefined {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch {
    // storage unavailable (private mode, tests)
  }
  return undefined;
}

const storage = makeStorage();

export const persister = storage
  ? createSyncStoragePersister({
      storage,
      key: 'rs-cache-v1',
      throttleTime: 1000,
      // Past the storage quota, drop the oldest entries instead of saving nothing.
      retry: removeOldestQuery,
    })
  : undefined;

export const PERSIST_MAX_AGE = DAY_MS;

const PRIVATE_KEYS = new Set<unknown>(['list', 'list-labels']);

/** The user's list only touches disk when they asked to be remembered here. */
export function shouldPersist(query: { queryKey: readonly unknown[]; state: { status: string } }): boolean {
  if (query.state.status !== 'success') return false;
  return !PRIVATE_KEYS.has(query.queryKey[0]) || getSettings().rememberToken;
}

/** Rewrites the saved cache right away, after a change in what may be saved. */
export function rewriteSavedCache(client: QueryClient = queryClient): void {
  if (!persister) return;
  void persistQueryClientSave({
    queryClient: client,
    persister,
    dehydrateOptions: { shouldDehydrateQuery: shouldPersist },
  });
}

/** Forget every list, note and vote held in the cache (used on sign-out). */
export function forgetPrivateData(client: QueryClient = queryClient): void {
  client.removeQueries({ predicate: (q) => PRIVATE_KEYS.has(q.queryKey[0]) });
}
