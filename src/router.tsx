import type { ReactNode } from 'react';
import {
  createBrowserRouter,
  RouterProvider,
  type RouteObject,
} from 'react-router-dom';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { QueryClientProvider } from '@tanstack/react-query';
import { PERSIST_MAX_AGE, persister, queryClient, shouldPersist } from './queryClient';
import { SessionProvider } from './session/SessionProvider';
import { AppShell } from './layout/AppShell';
import { prefetchPath } from './prefetch';
import { NotFound } from './pages/NotFound';
import { RouteErrorBoundary } from './pages/RouteErrorBoundary';
import { Home } from './pages/Home';
import { ListEditProvider } from './pages/list/EditEntryProvider';

/** Each page is its own download; the title screen comes with the app. */
const page = {
  Search: async () => ({ Component: (await import('./pages/Search')).Search }),
  Vn: async () => ({ Component: (await import('./pages/Vn')).Vn }),
  Character: async () => ({ Component: (await import('./pages/Character')).Character }),
  Staff: async () => ({ Component: (await import('./pages/Staff')).Staff }),
  Producer: async () => ({ Component: (await import('./pages/Producer')).Producer }),
  Tag: async () => ({ Component: (await import('./pages/Tag')).Tag }),
  Trait: async () => ({ Component: (await import('./pages/Trait')).Trait }),
  Release: async () => ({ Component: (await import('./pages/Release')).Release }),
  List: async () => ({ Component: (await import('./pages/List')).List }),
  Config: async () => ({ Component: (await import('./pages/Config')).Config }),
  Discover: async () => ({ Component: (await import('./pages/Discover')).Discover }),
  Route: async () => ({ Component: (await import('./pages/Route')).Route }),
  FreeTime: async () => ({ Component: (await import('./pages/FreeTime')).FreeTime }),
};

/** Fetches the other pages while the reader is still on the first one. */
export function warmPages(): void {
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
  // A failed download is retried by the router when the page is opened.
  for (const load of Object.values(page)) void load().catch(() => undefined);
}

export const routes: RouteObject[] = [
  {
    element: <AppShell />,
    errorElement: <RouteErrorBoundary />,
    // Blank for the moment a deep link needs to fetch its page.
    HydrateFallback: () => null,
    children: [
      {
        errorElement: <RouteErrorBoundary />,
        children: [
          { path: '/', element: <Home /> },
          { path: '/search', lazy: page.Search },
          { path: '/v/:n', lazy: page.Vn },
          { path: '/c/:n', lazy: page.Character },
          { path: '/s/:n', lazy: page.Staff },
          { path: '/p/:n', lazy: page.Producer },
          { path: '/g/:n', lazy: page.Tag },
          { path: '/i/:n', lazy: page.Trait },
          { path: '/r/:n', lazy: page.Release },
          { path: '/list', lazy: page.List },
          { path: '/list/:label', lazy: page.List },
          { path: '/discover', lazy: page.Discover },
          { path: '/discover/route', lazy: page.Route },
          { path: '/discover/free', lazy: page.FreeTime },
          { path: '/config', lazy: page.Config },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
];

const browserRouter = createBrowserRouter(routes);

function Providers({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <ListEditProvider>{children}</ListEditProvider>
    </SessionProvider>
  );
}

export function AppProviders({ children }: { children: ReactNode }) {
  if (!persister) {
    return (
      <QueryClientProvider client={queryClient}>
        <Providers>{children}</Providers>
      </QueryClientProvider>
    );
  }
  return (
    <PersistQueryClientProvider
      client={queryClient}
      // A direct link asks for its data alongside its code, once the saved copy is checked.
      onSuccess={() => prefetchPath(queryClient, window.location.pathname)}
      persistOptions={{
        persister,
        maxAge: PERSIST_MAX_AGE,
        dehydrateOptions: {
          shouldDehydrateQuery: shouldPersist,
        },
      }}
    >
      <Providers>{children}</Providers>
    </PersistQueryClientProvider>
  );
}

export function AppRouter() {
  return (
    <AppProviders>
      <RouterProvider router={browserRouter} />
    </AppProviders>
  );
}
