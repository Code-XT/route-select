import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route as RouterRoute, Routes } from 'react-router-dom';

vi.mock('../../src/api/queries', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/api/queries')>();
  return { ...actual, vnByFilters: vi.fn() };
});
vi.mock('../../src/session/SessionProvider', () => ({ useSession: vi.fn() }));
vi.mock('../../src/list/useList', () => ({ useList: vi.fn() }));

import { vnByFilters } from '../../src/api/queries';
import { useSession } from '../../src/session/SessionProvider';
import { useList } from '../../src/list/useList';
import { Route } from '../../src/pages/Route';
import { listEndings } from '../../src/discover/endings';
import { toDraft } from '../../src/list/diff';
import { updateSettings } from '../../src/settings/settings';
import type { UlistEntry, Vn } from '../../src/api/types';
import type { UseListResult } from '../../src/list/useList';
import type { SessionContextValue } from '../../src/session/SessionProvider';

const mockVnByFilters = vi.mocked(vnByFilters);
const mockSession = vi.mocked(useSession);
const mockList = vi.mocked(useList);

function vn(id: string, title: string): Vn {
  return {
    id,
    title,
    alttitle: null,
    image: {
      id: 'img1',
      url: 'https://t.vndb.org/cv/1.jpg',
      dims: [256, 360],
      sexual: 0.1,
      violence: 0,
      votecount: 2,
    },
    rating: 86,
    votecount: 500,
    released: '2019-08-23',
    length: 4,
    length_minutes: 1800,
    developers: [{ id: 'p1', name: 'Studio One' }],
    tags: [
      { id: 'g596', name: 'Nakige', spoiler: 0, rating: 2.5 },
      { id: 'g1', name: 'Secret Twist', spoiler: 2, rating: 1.2 },
      { id: 'g2', name: 'Minor Twist', spoiler: 1, rating: 1.5 },
    ],
    description: 'A [b]very[/b] long summer.',
  };
}

const save = vi.fn();

function session(canWrite = true): SessionContextValue {
  return {
    status: 'ready',
    token: 'tok',
    user: { id: 'u1', username: 'reader', permissions: canWrite ? ['listread', 'listwrite'] : ['listread'] },
    canRead: true,
    canWrite,
    connect: vi.fn(),
    disconnect: vi.fn(),
  };
}

function listResult(entries: UlistEntry[] = []): UseListResult {
  return {
    entries,
    byVn: new Map(entries.map((e) => [e.id, e])),
    labels: [],
    isLoading: false,
    refresh: vi.fn(),
    save,
    remove: vi.fn(),
  };
}

function renderRoute(at = '/discover/route') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[at]}>
        <Routes>
          <RouterRoute path="/discover/route" element={<Route />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function pressDigit(n: number) {
  fireEvent.keyDown(document.body, { key: String(n) });
}

/** Reads on until the choices are up. */
function readOn() {
  for (let i = 0; i < 12 && !screen.queryByRole('group', { name: 'Choices' }); i += 1) {
    fireEvent.keyDown(document.body, { key: ' ' });
  }
}

/** Plays the whole route, answering `n` each time, up to the ending. */
function playThrough(n: number) {
  for (let i = 0; i < 5; i += 1) {
    readOn();
    pressDigit(n);
  }
  fireEvent.keyDown(document.body, { key: ' ' });
}

describe('New Game route', () => {
  beforeEach(() => {
    localStorage.clear();
    updateSettings({ textSpeed: 'instant' });
    mockVnByFilters.mockReset();
    save.mockReset();
    save.mockResolvedValue(undefined);
    mockSession.mockReturnValue(session(true));
    mockList.mockReturnValue(listResult());
  });

  it('pressing 2 picks the second choice, shows progress and saves to localStorage', () => {
    renderRoute();
    expect(screen.getByText('CHOICE 1 / 5')).toBeInTheDocument();
    expect(screen.getByText('Yuzu')).toBeInTheDocument();

    readOn();
    pressDigit(2);

    const saved = JSON.parse(localStorage.getItem('rs-route-save') ?? '{}') as {
      step: number;
      picks: string[];
    };
    expect(saved.step).toBe(1);
    expect(saved.picks).toEqual(['warm']);
    // Yuzu answers before the next question comes up.
    expect(screen.getAllByText(/keep the knives in the drawer/).length).toBeGreaterThan(0);
    expect(screen.queryByRole('group', { name: 'Choices' })).toBeNull();
    fireEvent.keyDown(document.body, { key: ' ' });
    expect(screen.getByText('CHOICE 2 / 5')).toBeInTheDocument();
  });

  it('finishes a line before moving on, by click or key', () => {
    updateSettings({ textSpeed: 'slow' });
    renderRoute();
    const first = /a reader with opinions/;
    const box = screen.getByTitle(/finish/i);
    fireEvent.click(box);
    expect(box.textContent).toMatch(first);
    fireEvent.click(box);
    expect(screen.getByTitle(/finish/i).textContent).not.toMatch(first);
  });

  it('keeps an "any" answer when a half-played route is resumed', () => {
    localStorage.setItem(
      'rs-route-save',
      JSON.stringify({ step: 3, picks: ['cry', 'any', 'any'] }),
    );
    renderRoute();
    expect(screen.getByText('CHOICE 4 / 5')).toBeInTheDocument();
    expect(screen.getAllByText(/I kept your place/).length).toBeGreaterThan(0);
  });

  it('starts over when the last route was finished', () => {
    localStorage.setItem(
      'rs-route-save',
      JSON.stringify({ step: 5, picks: ['cry', 'any', 'any', 'either', 'any'] }),
    );
    renderRoute();
    expect(screen.getByText('CHOICE 1 / 5')).toBeInTheDocument();
    expect(mockVnByFilters).not.toHaveBeenCalled();
  });

  it('returns to the same ending from its address, and New Game leaves it', async () => {
    localStorage.setItem(
      'rs-route-save',
      JSON.stringify({ step: 5, picks: ['cry', 'any', 'any', 'either', 'any'] }),
    );
    mockVnByFilters.mockResolvedValue({
      results: [vn('v2', 'Second'), vn('v3', 'Third'), vn('v4', 'Fourth')],
      more: false,
    });
    renderRoute('/discover/route?ending=v3');
    expect(await screen.findByRole('heading', { level: 1, name: 'Third' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'New Game' }));
    expect(screen.getByText('CHOICE 1 / 5')).toBeInTheDocument();
  });

  it('after the fifth pick queries VNDB and shows the ending title', async () => {
    mockVnByFilters.mockResolvedValue({
      results: [vn('v17', "Summer's Second Act")],
      more: false,
    });
    renderRoute();
    playThrough(2);

    expect(await screen.findByRole('heading', { level: 1, name: "Summer's Second Act" })).toBeInTheDocument();
    expect(await screen.findByText(/^ENDING 01 · The .+ Route$/)).toBeInTheDocument();
    expect(mockVnByFilters).toHaveBeenCalledTimes(1);
    const [filters, opts] = mockVnByFilters.mock.calls[0];
    expect(opts).toMatchObject({ sort: 'rating', reverse: true, results: 100 });
    expect(Array.isArray(filters) && filters[0]).toBe('and');
    expect(listEndings()).toHaveLength(1);
    expect(listEndings()[0]).toMatchObject({ no: 1, vnId: 'v17', via: 'route' });
    expect(screen.getByRole('link', { name: 'Wander from here' })).toHaveAttribute(
      'href',
      '/discover/free?from=v17',
    );
    expect(screen.getByRole('link', { name: 'Open page' })).toHaveAttribute('href', '/v/17');
    expect(screen.getByText('Nakige')).toBeInTheDocument();
    // Major spoilers are omitted at level 0; minor ones are veiled.
    expect(screen.queryByText('Secret Twist')).toBeNull();
    expect(screen.getByText('Minor Twist').closest('a')).toHaveAttribute('data-spoiler', 'true');
  });

  it('saves to the wishlist with label 5 through the list API', async () => {
    mockVnByFilters.mockResolvedValue({
      results: [vn('v17', "Summer's Second Act")],
      more: false,
    });
    renderRoute();
    playThrough(2);
    const wishlist = await screen.findByRole('button', { name: 'Save to Wishlist' });
    fireEvent.click(wishlist);
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    const [vnId, before, after] = save.mock.calls[0];
    expect(vnId).toBe('v17');
    expect(before).toEqual(toDraft(null));
    expect(after.labels).toEqual([5]);
    expect(await screen.findByRole('button', { name: 'On your wishlist ✓' })).toBeDisabled();
  });

  it('hides the wishlist button without write access', async () => {
    mockSession.mockReturnValue(session(false));
    mockVnByFilters.mockResolvedValue({
      results: [vn('v17', "Summer's Second Act")],
      more: false,
    });
    renderRoute();
    playThrough(2);
    await screen.findByRole('heading', { level: 1, name: "Summer's Second Act" });
    expect(screen.queryByRole('button', { name: 'Save to Wishlist' })).toBeNull();
  });

  it('shows BAD END on zero results and Load last choice returns to step 5', async () => {
    mockVnByFilters.mockResolvedValue({ results: [], more: false });
    renderRoute();
    playThrough(2);

    expect(await screen.findByText('BAD END')).toBeInTheDocument();
    expect(screen.getByRole('alert').textContent).toMatch(/route around zero results/i);

    fireEvent.click(screen.getByRole('button', { name: 'Load last choice' }));
    expect(screen.getByText('CHOICE 5 / 5')).toBeInTheDocument();
    readOn();
    expect(screen.getByText('English, please.')).toBeInTheDocument();
    expect(screen.queryByText('BAD END')).toBeNull();
  });

  it('skips list entries when choosing an ending and rerolls to another', async () => {
    const entries: UlistEntry[] = [
      {
        id: 'v1',
        vote: null,
        notes: null,
        started: null,
        finished: null,
        added: 1,
        lastmod: 1,
        labels: [{ id: 2, label: 'Finished' }],
        vn: vn('v1', 'Already Read'),
      },
    ];
    mockList.mockReturnValue(listResult(entries));
    mockVnByFilters.mockResolvedValue({
      results: [vn('v1', 'Already Read'), vn('v2', 'Second Choice'), vn('v3', 'Third Choice')],
      more: false,
    });
    renderRoute();
    playThrough(2);

    await screen.findByRole('article', { name: 'Ending' });
    const heading = screen.getByRole('heading', { level: 1 });
    expect(['Second Choice', 'Third Choice']).toContain(heading.textContent);
    const first = heading.textContent;
    fireEvent.click(screen.getByRole('button', { name: 'Show me another' }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 }).textContent).not.toBe(first);
    });
    expect(screen.getByRole('heading', { level: 1 }).textContent).not.toBe('Already Read');
    expect(listEndings()).toHaveLength(2);
    // Both candidates have been shown, so there is no third to offer.
    expect(screen.queryByRole('button', { name: 'Show me another' })).toBeNull();
  });

  it('gives Yuzu a teasing line when the ending is already on the list', async () => {
    const entries: UlistEntry[] = [
      {
        id: 'v17',
        vote: 80,
        notes: null,
        started: null,
        finished: null,
        added: 1,
        lastmod: 1,
        labels: [{ id: 1, label: 'Playing' }],
        vn: vn('v17', "Summer's Second Act"),
      },
    ];
    mockList.mockReturnValue(listResult(entries));
    mockVnByFilters.mockResolvedValue({
      results: [vn('v17', "Summer's Second Act"), vn('v18', 'Not On List')],
      more: false,
    });
    renderRoute();
    playThrough(2);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Not On List' }),
    ).toBeInTheDocument();
  });

  it('gives Yuzu a brave line for a studio behind a dropped VN', async () => {
    const entries: UlistEntry[] = [
      {
        id: 'v5',
        vote: null,
        notes: null,
        started: null,
        finished: null,
        added: 1,
        lastmod: 1,
        labels: [{ id: 4, label: 'Dropped' }],
        vn: vn('v5', 'Dropped Story'),
      },
    ];
    mockList.mockReturnValue(listResult(entries));
    mockVnByFilters.mockResolvedValue({
      results: [vn('v17', "Summer's Second Act")],
      more: false,
    });
    renderRoute();
    playThrough(2);
    expect(await screen.findByText(/Same studio as "Dropped Story", which you dropped/)).toBeInTheDocument();
  });
});
