/**
 * The single gateway to VNDB's Kana API. Every request in the app goes through
 * `kanaFetch`; nothing else may call `fetch('/api/kana/...')`.
 *
 * Responsibilities:
 *  - add `Authorization: Token <token>` when a token is known
 *  - send public lookups as cacheable GETs without the token (`/api/vndb`)
 *  - throttle: max 4 requests in flight, soft cap 180 per rolling 5 minutes
 *  - on HTTP 429: pause the whole queue, retry with exponential backoff
 *    (2s, 4s, 8s) respecting Retry-After, then surface a KanaError
 */

export class KanaError extends Error {
  status: number;
  body: string;

  constructor(status: number, body: string) {
    super(status === 429 ? 'VNDB asked us to slow down.' : `VNDB request failed (${status})`);
    this.name = 'KanaError';
    this.status = status;
    this.body = body;
  }
}

export interface KanaInit {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Explicit token. `undefined` falls back to the token provider. */
  token?: string | null;
  signal?: AbortSignal;
}

const MAX_IN_FLIGHT = 4;
const WINDOW_MS = 300_000;
const WINDOW_LIMIT = 180;
const MAX_ATTEMPTS = 4;
const BACKOFF_BASE_MS = 2000;

interface Job {
  url: string;
  init?: KanaInit;
  attempts: number;
  resolve: (value: unknown) => void;
  reject: (reason: unknown) => void;
}

type ThrottleListener = (until: number) => void;

let tokenProvider: (() => string | null) | null = null;
const throttleListeners = new Set<ThrottleListener>();

let queue: Job[] = [];
let inFlight = 0;
let issued: number[] = [];
let pausedUntil = 0;
let pumpTimer: ReturnType<typeof setTimeout> | null = null;

export function setTokenProvider(fn: (() => string | null) | null): void {
  tokenProvider = fn;
}

export function onThrottle(listener: ThrottleListener): () => void {
  throttleListeners.add(listener);
  return () => {
    throttleListeners.delete(listener);
  };
}

function emitThrottle(until: number): void {
  for (const listener of [...throttleListeners]) {
    try {
      listener(until);
    } catch {
      // a broken listener must not break the queue
    }
  }
}

function endpoint(path: string): string {
  if (path.startsWith('/api/')) return path;
  return `/api/kana/${path.replace(/^\/+/, '')}`;
}

function abortedError(): Error {
  return new DOMException('The request was aborted.', 'AbortError');
}

function parseRetryAfter(res: Response): number {
  const raw = res.headers?.get?.('Retry-After');
  if (!raw) return 0;
  const seconds = Number(raw);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(raw);
  if (Number.isFinite(date)) return Math.max(0, date - Date.now());
  return 0;
}

function pump(): void {
  if (pumpTimer !== null) {
    clearTimeout(pumpTimer);
    pumpTimer = null;
  }
  if (queue.length === 0) return;

  const now = Date.now();

  if (pausedUntil > now) {
    pumpTimer = setTimeout(pump, pausedUntil - now);
    return;
  }

  // Drop old issue timestamps outside the rolling window.
  while (issued.length > 0 && now - issued[0] >= WINDOW_MS) issued.shift();

  if (inFlight >= MAX_IN_FLIGHT) return;

  if (issued.length >= WINDOW_LIMIT) {
    const wait = issued[0] + WINDOW_MS - now;
    pumpTimer = setTimeout(pump, Math.max(1, wait));
    return;
  }

  const job = queue.shift()!;
  if (job.init?.signal?.aborted) {
    job.reject(abortedError());
    pump();
    return;
  }

  inFlight += 1;
  issued.push(now);
  void runJob(job).finally(() => {
    inFlight -= 1;
    pump();
  });

  // Fill the next concurrency slot if possible.
  if (inFlight < MAX_IN_FLIGHT && queue.length > 0) pump();
}

async function runJob(job: Job): Promise<void> {
  job.attempts += 1;
  const { url, init } = job;
  const token = init?.token !== undefined ? init.token : tokenProvider?.() ?? null;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (init?.body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Token ${token}`;

  const fetchInit: RequestInit = {
    method: init?.method ?? 'GET',
    headers,
    signal: init?.signal,
  };
  if (init?.body !== undefined) fetchInit.body = JSON.stringify(init.body);

  let res: Response;
  try {
    res = await fetch(url, fetchInit);
  } catch (err) {
    job.reject(err);
    return;
  }

  if (res.status === 429) {
    if (job.attempts >= MAX_ATTEMPTS) {
      let body = '';
      try {
        body = await res.text();
      } catch {
        // ignore
      }
      job.reject(new KanaError(429, body));
      return;
    }
    const retryAfter = parseRetryAfter(res);
    const backoff = BACKOFF_BASE_MS * 2 ** (job.attempts - 1);
    const delay = Math.max(backoff, retryAfter);
    pausedUntil = Math.max(pausedUntil, Date.now() + delay);
    emitThrottle(pausedUntil);
    queue.unshift(job);
    return;
  }

  if (!res.ok) {
    let body = '';
    try {
      body = await res.text();
    } catch {
      // ignore
    }
    job.reject(new KanaError(res.status, body));
    return;
  }

  if (res.status === 204) {
    job.resolve(undefined);
    return;
  }

  try {
    const text = await res.text();
    job.resolve(text ? JSON.parse(text) : undefined);
  } catch (err) {
    job.reject(err);
  }
}

const PUBLIC = /^\/(vn|release|producer|character|staff|tag|trait|quote)$/;
/** Past this, a GET address gets too long for some servers. */
const MAX_GET = 4000;

/** `label` needs the reader's token, and `random` must never be cached. */
function isPersonalOrRandom(filter: unknown): boolean {
  if (!Array.isArray(filter)) return false;
  return filter[0] === 'label' || filter[0] === 'random' || filter.some(isPersonalOrRandom);
}

/** The shared-cache address for a lookup anyone could make, or null. */
function publicUrl(path: string, init?: KanaInit): string | null {
  if (init?.method !== 'POST' || init.token !== undefined || !PUBLIC.test(path)) return null;
  const body = init.body as { filters?: unknown } | undefined;
  if (!body || isPersonalOrRandom(body.filters)) return null;
  const url = `/api/vndb?e=${path.slice(1)}&q=${encodeURIComponent(JSON.stringify(body))}`;
  return url.length <= MAX_GET ? url : null;
}

export function kanaFetch<T = unknown>(path: string, init?: KanaInit): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (init?.signal?.aborted) {
      reject(abortedError());
      return;
    }
    const shared = publicUrl(path, init);
    queue.push({
      url: shared ?? endpoint(path),
      init: shared ? { signal: init?.signal, token: null } : init,
      attempts: 0,
      resolve: resolve as (value: unknown) => void,
      reject,
    });
    pump();
  });
}

/** Test-only: clear queue, throttle state, listeners and token provider. */
export function __resetKanaForTests(): void {
  if (pumpTimer !== null) {
    clearTimeout(pumpTimer);
    pumpTimer = null;
  }
  const pending = queue;
  queue = [];
  for (const job of pending) job.reject(abortedError());
  inFlight = 0;
  issued = [];
  pausedUntil = 0;
  tokenProvider = null;
  throttleListeners.clear();
}
