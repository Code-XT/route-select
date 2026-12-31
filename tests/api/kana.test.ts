import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  KanaError,
  __resetKanaForTests,
  kanaFetch,
  onThrottle,
  setTokenProvider,
} from '../../src/api/kana';

const jsonResponse = (body: unknown = { results: [] }, status = 200) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(),
    json: async () => body,
    text: async () => JSON.stringify(body),
  }) as unknown as Response;

const flush = async (times = 20) => {
  for (let i = 0; i < times; i++) await Promise.resolve();
};

describe('kanaFetch', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers();
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    __resetKanaForTests();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    __resetKanaForTests();
  });

  it('sends POST with JSON body to /api/kana for lookups that depend on the reader', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ results: [{ id: 'v17' }] }));
    const p = kanaFetch('/vn', { method: 'POST', body: { filters: ['label', '=', 5], fields: 'title' } });
    await vi.runAllTimersAsync();
    const result = await p;
    expect(result).toEqual({ results: [{ id: 'v17' }] });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/kana/vn');
    expect(init.method).toBe('POST');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(init.body)).toEqual({ filters: ['label', '=', 5], fields: 'title' });
  });

  it('sends public lookups as cacheable GETs without the token', async () => {
    fetchMock.mockResolvedValue(jsonResponse());
    setTokenProvider(() => 'secret');
    const body = { filters: ['and', ['id', '=', 'v17'], ['lang', '=', 'en']], fields: 'title' };
    void kanaFetch('/vn', { method: 'POST', body });
    await vi.runAllTimersAsync();
    const [url, init] = fetchMock.mock.calls[0];
    const params = new URL(url, 'http://x').searchParams;
    expect(params.get('e')).toBe('vn');
    expect(JSON.parse(params.get('q')!)).toEqual(body);
    expect(init.method).toBe('GET');
    expect(init.headers.Authorization).toBeUndefined();
  });

  it.each([
    ['/vn', { filters: ['and', ['lang', '=', 'en'], ['label', '=', 5]] }],
    ['/quote', { filters: ['random', '=', 1] }],
    ['/ulist', { user: 'u2' }],
  ])('keeps personal and random lookups out of the shared cache: %s', async (path, body) => {
    fetchMock.mockResolvedValue(jsonResponse());
    setTokenProvider(() => 'secret');
    void kanaFetch(path, { method: 'POST', body });
    await vi.runAllTimersAsync();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`/api/kana${path}`);
    expect(init.headers.Authorization).toBe('Token secret');
  });

  it('adds Token header when a token is provided', async () => {
    fetchMock.mockResolvedValue(jsonResponse({}));
    const p = kanaFetch('/authinfo', { token: 'abc' });
    await vi.runAllTimersAsync();
    await p;
    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers.Authorization).toBe('Token abc');
  });

  it('uses the token provider when no explicit token is given', async () => {
    fetchMock.mockResolvedValue(jsonResponse({}));
    setTokenProvider(() => 'provider-token');
    const p = kanaFetch('/authinfo');
    await vi.runAllTimersAsync();
    await p;
    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers.Authorization).toBe('Token provider-token');
  });

  it('never more than 4 requests in flight', async () => {
    const resolvers: Array<(r: Response) => void> = [];
    fetchMock.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolvers.push(resolve);
        }),
    );
    const ps = [1, 2, 3, 4, 5].map((n) => kanaFetch(`/x${n}`));
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(4);
    resolvers.forEach((r) => r(jsonResponse({})));
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(5);
    resolvers.forEach((r) => r(jsonResponse({})));
    await flush();
    await Promise.all(ps);
  });

  it('spaces requests to stay under 200 per 5 minutes', async () => {
    fetchMock.mockImplementation(async () => jsonResponse({}));
    const ps = Array.from({ length: 200 }, (_, i) => kanaFetch(`/x${i}`));
    await flush(4000);
    expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(180);
    expect(fetchMock.mock.calls.length).toBeLessThanOrEqual(200);
    // Before the window rolls, the 181st must not be issued.
    expect(fetchMock.mock.calls.length).toBe(180);
    await vi.advanceTimersByTimeAsync(300_000);
    expect(fetchMock).toHaveBeenCalledTimes(200);
    await Promise.all(ps);
  });

  it('on 429 pauses the whole queue and retries with backoff', async () => {
    const listener = vi.fn();
    const unsubscribe = onThrottle(listener);
    fetchMock
      .mockResolvedValueOnce({
        ok: false,
        status: 429,
        headers: new Headers(),
        text: async () => 'slow down',
      } as unknown as Response)
      .mockImplementation(async () => jsonResponse({ ok: true }));

    const first = kanaFetch('/a');
    const second = kanaFetch('/b');
    await flush();
    // 2 in flight initially: first gets 429, second gets 200. Now queue paused.
    const callsAfterFirstWave = fetchMock.mock.calls.length;
    await flush();
    expect(fetchMock.mock.calls.length).toBe(callsAfterFirstWave);
    expect(listener).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1999);
    expect(fetchMock.mock.calls.length).toBe(callsAfterFirstWave);
    await vi.advanceTimersByTimeAsync(1);
    await flush();
    expect(fetchMock.mock.calls.length).toBe(callsAfterFirstWave + 1);

    const [r1, r2] = await Promise.all([first, second]);
    expect(r1).toEqual({ ok: true });
    expect(r2).toEqual({ ok: true });
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('gives up after 4 throttled attempts with KanaError status 429', async () => {
    fetchMock.mockImplementation(async () => ({
      ok: false,
      status: 429,
      headers: new Headers(),
      text: async () => 'throttled',
    }) as unknown as Response);
    const p = kanaFetch('/a');
    const assertion = expect(p).rejects.toMatchObject({ status: 429 });
    await vi.runAllTimersAsync();
    await assertion;
    expect(fetchMock).toHaveBeenCalledTimes(4);
    await expect(p).rejects.toBeInstanceOf(KanaError);
  });

  it('non-2xx throws KanaError with text body', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 400,
      headers: new Headers(),
      text: async () => 'bad filter',
    } as unknown as Response);
    const p = kanaFetch('/vn', { method: 'POST', body: {} });
    const assertion = expect(p).rejects.toBeInstanceOf(KanaError);
    await vi.runAllTimersAsync();
    await assertion;
    await p.catch((e: KanaError) => {
      expect(e.status).toBe(400);
      expect(e.body).toBe('bad filter');
    });
  });

  it('204 resolves undefined', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 204,
      headers: new Headers(),
      json: async () => {
        throw new Error('no body');
      },
      text: async () => '',
    } as unknown as Response);
    const p = kanaFetch('/ulist/v1', { method: 'DELETE' });
    await vi.runAllTimersAsync();
    await expect(p).resolves.toBeUndefined();
  });

  it('respects Retry-After when present', async () => {
    const listener = vi.fn();
    onThrottle(listener);
    fetchMock
      .mockResolvedValueOnce({
        ok: false,
        status: 429,
        headers: new Headers({ 'Retry-After': '5' }),
        text: async () => 'slow',
      } as unknown as Response)
      .mockImplementation(async () => jsonResponse({ fine: true }));
    const p = kanaFetch('/a');
    await flush();
    expect(listener).toHaveBeenCalledWith(expect.any(Number));
    const calledAt = listener.mock.calls[0][0] as number;
    expect(calledAt - Date.now()).toBeGreaterThanOrEqual(4999);
    await vi.advanceTimersByTimeAsync(5000);
    await expect(p).resolves.toEqual({ fine: true });
  });
});
