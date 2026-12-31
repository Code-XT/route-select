import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/fonts.css';
import './styles/global.css';
import { prefetchOnHover } from './prefetch';
import { queryClient } from './queryClient';
import { AppRouter, warmPages } from './router';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppRouter />
  </StrictMode>,
);

window.addEventListener('load', () => window.setTimeout(warmPages, 2500), { once: true });

prefetchOnHover(queryClient);

// After a new version goes live, an open tab may ask for page files that no
// longer exist. One reload picks up the new version.
window.addEventListener('vite:preloadError', (event) => {
  const last = Number(sessionStorage.getItem('rs-reloaded') ?? 0);
  if (Date.now() - last < 60_000) return;
  sessionStorage.setItem('rs-reloaded', String(Date.now()));
  event.preventDefault();
  window.location.reload();
});
