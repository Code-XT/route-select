import { gzipSync } from 'node:zlib';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import type { Connect, Plugin } from 'vite';
import { GET } from './api/vndb';

const KEEP_MS = 60 * 60 * 1000;
const KEEP_MAX = 500;

/** Stands in for the Vercel Function and its CDN cache in `dev` and `preview`. */
function vndbCache(): Plugin {
  interface Answer {
    status: number;
    headers: [string, string][];
    body: string;
    gzip: Buffer;
    at: number;
  }
  const kept = new Map<string, Promise<Answer>>();

  async function ask(url: string): Promise<Answer> {
    const res = await GET(new Request(new URL(url, 'http://localhost')));
    const body = await res.text();
    return { status: res.status, headers: [...res.headers], body, gzip: gzipSync(body), at: Date.now() };
  }

  const handler: Connect.NextHandleFunction = (req, res, next) => {
    const url = req.originalUrl ?? req.url ?? '';
    if (req.method !== 'GET') return next();
    void (async () => {
      let answer = await kept.get(url);
      const hit = answer != null && Date.now() - answer.at < KEEP_MS;
      if (!answer || !hit) {
        const pending = ask(url);
        kept.delete(url);
        kept.set(url, pending);
        if (kept.size > KEEP_MAX) kept.delete(kept.keys().next().value!);
        answer = await pending;
      }
      if (answer.status !== 200) kept.delete(url);
      res.statusCode = answer.status;
      for (const [name, value] of answer.headers) res.setHeader(name, value);
      res.setHeader('X-Local-Cache', hit ? 'HIT' : 'MISS');
      res.setHeader('Vary', 'Accept-Encoding');
      if (/\bgzip\b/.test(String(req.headers['accept-encoding']))) {
        res.setHeader('Content-Encoding', 'gzip');
        res.end(answer.gzip);
      } else {
        res.end(answer.body);
      }
    })().catch(next);
  };

  return {
    name: 'vndb-cache',
    configureServer: (server) => void server.middlewares.use('/api/vndb', handler),
    configurePreviewServer: (server) => void server.middlewares.use('/api/vndb', handler),
  };
}

export default defineConfig({
  plugins: [react(), vndbCache()],
  define: { __ON_VERCEL__: JSON.stringify(Boolean(process.env.VERCEL)) },
  build: {
    rollupOptions: {
      output: {
        // Libraries change far less often than the app, so returning readers keep them.
        manualChunks: (id) => (id.includes('/node_modules/') ? 'vendor' : undefined),
      },
    },
  },
  server: {
    proxy: {
      '/api/kana': {
        target: 'https://api.vndb.org',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/kana/, '/kana'),
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    css: true,
  },
});
