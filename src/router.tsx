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
import { Placeholder } from './pages/Placeholder';
import { Home } from './pages/Home';
import { Search } from './pages/Search';
import { Vn } from './pages/Vn';
import { Character } from './pages/Character';
import { Staff } from './pages/Staff';
import { Producer } from './pages/Producer';
import { Tag } from './pages/Tag';
import { Trait } from './pages/Trait';
import { Release } from './pages/Release';

export const routes: RouteObject[] = [
  {
    element: <AppShell />,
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
      { path: '/list', element: <Placeholder title="My List" /> },
      { path: '/list/:label', element: <Placeholder title="My List" /> },
      { path: '/discover', element: <Placeholder title="Discover" /> },
      { path: '/discover/route', element: <Placeholder title="New Game" /> },
      { path: '/discover/free', element: <Placeholder title="Free Time" /> },
      { path: '/config', element: <Placeholder title="Config" /> },
      { path: '*', element: <Placeholder title="Not found" /> },
    ],
  },
];

const browserRouter = createBrowserRouter(routes);

export function AppProviders({ children }: { children: ReactNode }) {
  const content = (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>{children}</SessionProvider>
    </QueryClientProvider>
  );
  if (!persister) return content;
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
      <SessionProvider>{children}</SessionProvider>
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
