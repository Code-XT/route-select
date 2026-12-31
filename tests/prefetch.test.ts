import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { findVnCard, prefetchOnHover } from '../src/prefetch';
import { getVn } from '../src/api/queries';

vi.mock('../src/api/queries', async (original) => ({
  ...(await original<typeof import('../src/api/queries')>()),
  getVn: vi.fn(async (id: string) => ({ id })),
}));

function hover(href: string, pointerType: string) {
  document.body.innerHTML = `<a href="${href}"><b>x</b></a>`;
  const event = new Event('pointerover', { bubbles: true });
  Object.assign(event, { pointerType });
  document.querySelector('b')!.dispatchEvent(event);
}

describe('prefetch', () => {
  let stop: () => void;
  let client: QueryClient;
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(getVn).mockClear();
    client = new QueryClient();
    stop = prefetchOnHover(client);
  });
  afterEach(() => {
    stop();
    vi.useRealTimers();
  });

  it('loads a VN once a mouse rests on its link, but not for touch or a quick pass', async () => {
    hover('/v/7', 'touch');
    await vi.advanceTimersByTimeAsync(200);
    hover('/v/8', 'mouse');
    await vi.advanceTimersByTimeAsync(50);
    hover('/v/7', 'mouse');
    await vi.advanceTimersByTimeAsync(200);
    expect(vi.mocked(getVn).mock.calls).toEqual([['v7']]);
  });

  it('stops after ten in a minute', async () => {
    for (let i = 1; i <= 15; i += 1) {
      hover(`/v/${i}`, 'mouse');
      await vi.advanceTimersByTimeAsync(150);
    }
    expect(getVn).toHaveBeenCalledTimes(10);
  });

  it('finds a card in search pages and shelves', () => {
    client.setQueryData(['search', 'vn', {}], { pages: [{ results: [{ id: 'v1', title: 'One' }] }] });
    client.setQueryData(['shelf', 'top'], { results: [{ id: 'v2', title: 'Two' }] });
    expect(findVnCard(client, 'v1')?.title).toBe('One');
    expect(findVnCard(client, 'v2')?.title).toBe('Two');
    expect(findVnCard(client, 'v3')).toBeUndefined();
  });
});
