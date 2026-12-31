/**
 * Public VNDB lookups as plain GETs, so browsers and Vercel's CDN can keep the
 * answer and many readers cost VNDB one request. Runs as a Vercel Function, and
 * inside Vite for dev and preview (see vite.config.ts).
 *
 * It never sees a token: anything personal goes through /api/kana instead.
 */

const ENDPOINTS = new Set(['vn', 'release', 'producer', 'character', 'staff', 'tag', 'trait', 'quote']);
const KEYS = new Set(['filters', 'fields', 'sort', 'reverse', 'results', 'page', 'count']);
const MAX_QUERY = 6000;
const TIMEOUT_MS = 15_000;

function refuse(status: number, message: string, headers: Record<string, string> = {}): Response {
  return new Response(message, {
    status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers },
  });
}

/** `label` depends on who asks; `random` must differ every time. */
function mentionsUncacheable(filter: unknown): boolean {
  if (!Array.isArray(filter)) return false;
  return filter[0] === 'label' || filter[0] === 'random' || filter.some(mentionsUncacheable);
}

export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const endpoint = params.get('e') ?? '';
  const raw = params.get('q') ?? '';
  if (!ENDPOINTS.has(endpoint)) return refuse(404, 'Unknown endpoint');
  if (raw.length > MAX_QUERY) return refuse(414, 'Query too long');

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return refuse(400, 'Query is not JSON');
  }
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return refuse(400, 'Bad query');
  if (Object.keys(body).some((key) => !KEYS.has(key))) return refuse(400, 'Unknown query field');
  if (mentionsUncacheable(body.filters)) return refuse(400, 'This filter cannot be cached');

  let upstream: Response;
  let text: string;
  try {
    upstream = await fetch(`https://api.vndb.org/kana/${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    text = await upstream.text();
  } catch {
    return refuse(502, 'VNDB could not be reached');
  }

  if (!upstream.ok) {
    const retryAfter = upstream.headers.get('Retry-After');
    return refuse(upstream.status, text.slice(0, 500), retryAfter ? { 'Retry-After': retryAfter } : {});
  }

  // Something missing today may be added soon, so an empty answer is kept briefly.
  const empty = /"results":\s*\[\]/.test(text);
  return new Response(text, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': `public, max-age=${empty ? 60 : 600}`,
      'Vercel-CDN-Cache-Control': empty ? 'max-age=60' : 'max-age=3600, stale-while-revalidate=86400',
    },
  });
}
