import type { ReactNode } from 'react';
import {
  createBrowserRouter,
  RouterProvider,
  type RouteObject,
} from 'react-router-dom';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { QueryClientProvider } from '@tanstack/react-query';
import { PERSIST_MAX_AGE, persister, queryClient } from './queryClient';
import { SessionProvider } from './session/SessionProvider';
import { AppShell } from './layout/AppShell';
import { NotFound } from './pages/NotFound';
import { RouteErrorBoundary } from './pages/RouteErrorBoundary';
import { Home } from './pages/Home';
import { Search } from './pages/Search';
import { Vn } from './pages/Vn';
import { Character } from './pages/Character';
import { Staff } from './pages/Staff';
import { Producer } from './pages/Producer';
import { Tag } from './pages/Tag';
import { Trait } from './pages/Trait';
import { Release } from './pages/Release';
import { List } from './pages/List';
import { Config } from './pages/Config';
import { Discover } from './pages/Discover';
import { Route } from './pages/Route';
import { FreeTime } from './pages/FreeTime';
import { ListEditProvider } from './pages/list/EditEntryProvider';

export const routes: RouteObject[] = [
  {
    element: <AppShell />,
    errorElement: <RouteErrorBoundary />,
    children: [
      {
        errorElement: <RouteErrorBoundary />,
        children: [
          { path: '/', element: <Home /> },
          { path: '/search', element: <Search /> },
          { path: '/v/:n', element: <Vn /> },
          { path: '/c/:n', element: <Character /> },
          { path: '/s/:n', element: <Staff /> },
          { path: '/p/:n', element: <Producer /> },
          { path: '/g/:n', element: <Tag /> },
          { path: '/i/:n', element: <Trait /> },
          { path: '/r/:n', element: <Release /> },
          { path: '/list', element: <List /> },
          { path: '/list/:label', element: <List /> },
          { path: '/discover', element: <Discover /> },
          { path: '/discover/route', element: <Route /> },
          { path: '/discover/free', element: <FreeTime /> },
          { path: '/config', element: <Config /> },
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
      persistOptions={{
        persister,
        maxAge: PERSIST_MAX_AGE,
        dehydrateOptions: {
          shouldDehydrateQuery: (query) => query.state.status === 'success',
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
