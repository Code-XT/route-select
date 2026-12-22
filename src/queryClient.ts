import { QueryClient } from '@tanstack/react-query';
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';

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
        return failureCount < 1;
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
    })
  : undefined;

export const PERSIST_MAX_AGE = DAY_MS;
