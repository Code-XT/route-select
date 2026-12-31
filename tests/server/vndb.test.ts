import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '../../api/vndb';

const ask = (e: string, q: unknown, headers?: HeadersInit) =>
  GET(
    new Request(
      `http://x/api/vndb?e=${e}&q=${encodeURIComponent(typeof q === 'string' ? q : JSON.stringify(q))}`,
      { headers },
    ),
  );

describe('GET /api/vndb', () => {
  const upstream = vi.fn();
  beforeEach(() => {
    upstream.mockReset();
    vi.stubGlobal('fetch', upstream);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('passes a lookup on without credentials and lets the CDN keep it', async () => {
    upstream.mockResolvedValue(new Response('{"results":[{"id":"v7"}],"more":false}'));
    const body = { filters: ['id', '=', 'v7'], fields: 'title' };
    const res = await ask('vn', body, { Authorization: 'Token secret', Cookie: 'a=b' });
    const [url, init] = upstream.mock.calls[0];
    expect(url).toBe('https://api.vndb.org/kana/vn');
    expect(JSON.parse(init.body)).toEqual(body);
    expect(JSON.stringify(init.headers)).not.toMatch(/secret|a=b/);
    expect(res.headers.get('Vercel-CDN-Cache-Control')).toContain('max-age=3600');
  });

  it('refuses anything personal, random, unknown or malformed without calling VNDB', async () => {
    const bad = await Promise.all([
      ask('ulist', { user: 'u2' }),
      ask('../authinfo', {}),
      ask('vn', { filters: ['and', ['label', '=', 5]] }),
      ask('quote', { filters: ['random', '=', 1] }),
      ask('vn', { user: 'u2' }),
      ask('vn', 'not json'),
      ask('vn', 'null'),
      ask('vn', { fields: 'x'.repeat(7000) }),
    ]);
    expect(bad.map((r) => r.status)).toEqual([404, 404, 400, 400, 400, 400, 400, 414]);
    expect(bad.every((r) => r.headers.get('Cache-Control') === 'no-store')).toBe(true);
    expect(upstream).not.toHaveBeenCalled();
  });

  it('never caches failures and passes on how long to wait', async () => {
    upstream.mockResolvedValueOnce(new Response('slow down', { status: 429, headers: { 'Retry-After': '9' } }));
    const limited = await ask('vn', {});
    expect([limited.status, limited.headers.get('Retry-After')]).toEqual([429, '9']);
    expect(limited.headers.get('Cache-Control')).toBe('no-store');
    upstream.mockRejectedValueOnce(new TypeError('refused'));
    expect((await ask('vn', {})).status).toBe(502);
  });

  it('keeps an empty answer only briefly', async () => {
    upstream.mockResolvedValue(new Response('{"results":[],"more":false}'));
    expect((await ask('vn', {})).headers.get('Vercel-CDN-Cache-Control')).toBe('max-age=60');
  });
});
