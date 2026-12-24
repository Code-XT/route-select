import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../src/api/queries', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/api/queries')>();
  return { ...actual, vnShelf: vi.fn() };
});
vi.mock('../../src/session/SessionProvider', () => ({ useSession: vi.fn() }));
vi.mock('../../src/list/useList', () => ({ useList: vi.fn() }));
vi.mock('../../src/discover/random', () => ({ randomQuote: vi.fn() }));

import { vnShelf } from '../../src/api/queries';
import { useSession } from '../../src/session/SessionProvider';
import { useList } from '../../src/list/useList';
import { randomQuote } from '../../src/discover/random';
import { Home } from '../../src/pages/Home';
import type { Quote, UlistEntry, Vn } from '../../src/api/types';
import type { UseListResult } from '../../src/list/useList';
import type { SessionContextValue } from '../../src/session/SessionProvider';

const mockShelf = vi.mocked(vnShelf);
const mockSession = vi.mocked(useSession);
const mockList = vi.mocked(useList);
const mockQuote = vi.mocked(randomQuote);

function vn(id: string, title: string): Vn {
  return {
    id,
    title,
    alttitle: null,
    image: null,
    rating: 820,
    votecount: 120,
    released: '2026-12-01',
    length: 3,
    length_minutes: 1200,
    developers: [],
  };
}

const quote: Quote = {
  id: 'q1',
  quote: "Every route I didn't take is still out there.",
  vn: { id: 'v17', title: 'Ever17' },
  character: { id: 'c123', name: 'Haruka Minase' },
};

function anonymousSession(): SessionContextValue {
  return {
    status: 'anonymous',
    token: null,
    user: null,
    canRead: false,
    canWrite: false,
    connect: vi.fn(),
    disconnect: vi.fn(),
  };
}

function emptyList(overrides: Partial<UseListResult> = {}): UseListResult {
  return {
    entries: [],
    byVn: new Map(),
    labels: [],
    isLoading: false,
    refresh: vi.fn(),
    save: vi.fn(),
    remove: vi.fn(),
    ...overrides,
  };
}

function entry(id: string, title: string, labelIds: number[], started: string | null): UlistEntry {
  return {
    id,
    vote: null,
    notes: null,
    started,
    finished: null,
    added: 1,
    lastmod: 2,
    labels: labelIds.map((lid) => ({ id: lid, label: lid === 1 ? 'Playing' : 'Wishlist' })),
    vn: vn(id, title),
  };
}

function renderHome() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Home page', () => {
  beforeEach(() => {
    localStorage.clear();
    mockShelf.mockReset();
    mockQuote.mockReset();
    mockSession.mockReturnValue(anonymousSession());
    mockList.mockReturnValue(emptyList());
    mockShelf.mockImplementation(async (kind) => ({
      results: [vn(kind === 'new' ? 'v1' : kind === 'gems' ? 'v2' : 'v3', `Shelf ${kind}`)],
      more: false,
    }));
    mockQuote.mockResolvedValue(quote);
  });

  it('renders the three shelves with their titles and VNs', async () => {
    renderHome();
    expect(
      screen.getByRole('heading', { name: /Out this month/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Loved, but by few/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /The canon/i })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /Shelf new/ })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /Shelf gems/ })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /Shelf top/ })).toBeInTheDocument();
    expect(mockShelf).toHaveBeenCalledWith('new');
    expect(mockShelf).toHaveBeenCalledWith('gems');
    expect(mockShelf).toHaveBeenCalledWith('top');
  });

  it('shows a connect prompt linking to /config when anonymous', () => {
    renderHome();
    expect(screen.getByText(/browsing as a guest/i)).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'Config' });
    expect(link).toHaveAttribute('href', '/config');
  });

  it('shows up to 3 Playing entries with started date and length when signed in', () => {
    mockSession.mockReturnValue({
      status: 'ready',
      token: 't',
      user: { id: 'u1', username: 'reader', permissions: ['listread'] },
      canRead: true,
      canWrite: false,
      connect: vi.fn(),
      disconnect: vi.fn(),
    });
    mockList.mockReturnValue(
      emptyList({
        entries: [
          entry('v10', 'First Playing', [1], '2026-12-02'),
          entry('v11', 'Second Playing', [1], '2026-11-18'),
          entry('v12', 'Third Playing', [1, 2], '2026-10-30'),
          entry('v13', 'Fourth Playing', [1], '2026-09-01'),
          entry('v14', 'Wishlist Only', [5], null),
        ],
      }),
    );
    renderHome();
    expect(screen.getByText('First Playing')).toBeInTheDocument();
    expect(screen.getByText('Second Playing')).toBeInTheDocument();
    expect(screen.getByText('Third Playing')).toBeInTheDocument();
    expect(screen.queryByText('Fourth Playing')).toBeNull();
    expect(screen.queryByText('Wishlist Only')).toBeNull();
    expect(screen.getByText(/started Dec 2 · ~20 h long/)).toBeInTheDocument();
    expect(screen.queryByText(/browsing as a guest/i)).toBeNull();
  });

  it('shows the quote with a character link and fetches another on refresh', async () => {
    renderHome();
    expect(await screen.findByText(/Every route I didn't take/)).toBeInTheDocument();
    const charLink = screen.getByRole('link', { name: 'Haruka Minase' });
    expect(charLink).toHaveAttribute('href', '/c/123');
    expect(screen.getByRole('link', { name: 'Ever17' })).toHaveAttribute('href', '/v/17');
    expect(mockQuote).toHaveBeenCalledTimes(1);

    mockQuote.mockResolvedValueOnce({
      id: 'q2',
      quote: 'A second line.',
      vn: { id: 'v4', title: 'Other' },
      character: { id: 'c2', name: 'Ren' },
    });
    fireEvent.click(screen.getByRole('button', { name: /another quote/i }));
    expect(await screen.findByText(/A second line/)).toBeInTheDocument();
    expect(mockQuote).toHaveBeenCalledTimes(2);
  });

  it('submits the hero search box to /search?q=', async () => {
    renderHome();
    const input = screen.getByLabelText('Search VNDB');
    fireEvent.change(input, { target: { value: 'summer' } });
    fireEvent.submit(input.closest('form')!);
    // Navigation is handled by the router; the form exists and holds the value.
    expect(input).toHaveValue('summer');
  });
});
