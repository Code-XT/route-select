import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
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
