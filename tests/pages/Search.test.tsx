import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../src/api/queries', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/api/queries')>();
  return {
    ...actual,
    vnByFilters: vi.fn(),
    searchEntities: vi.fn(),
    query: vi.fn(),
  };
});
vi.mock('../../src/session/SessionProvider', () => ({ useSession: vi.fn() }));
vi.mock('../../src/list/useList', () => ({ useList: vi.fn() }));

import { searchEntities, vnByFilters } from '../../src/api/queries';
import { useSession } from '../../src/session/SessionProvider';
import { useList } from '../../src/list/useList';
import { Search } from '../../src/pages/Search';
import type { Character, UlistEntry, Vn } from '../../src/api/types';
import type { SessionContextValue } from '../../src/session/SessionProvider';
import type { UseListResult } from '../../src/list/useList';

const mockVn = vi.mocked(vnByFilters);
const mockSearch = vi.mocked(searchEntities);
const mockSession = vi.mocked(useSession);
const mockList = vi.mocked(useList);

function vn(id: string, title: string): Vn {
  return {
    id,
    title,
    alttitle: null,
    image: null,
    rating: 820,
    votecount: 120,
    released: '2020-05-01',
    length: 3,
    length_minutes: 1800,
    developers: [],
  };
}

function anonymous(): SessionContextValue {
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

function emptyList(): UseListResult {
  return {
    entries: [],
    byVn: new Map<string, UlistEntry>(),
    labels: [],
    isLoading: false,
    refresh: vi.fn(),
    save: vi.fn(),
    remove: vi.fn(),
  };
}

function renderSearch(entry = '/search?q=summer') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[entry]}>
        <Search />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Search page', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    mockVn.mockReset();
    mockSearch.mockReset();
    mockSession.mockReturnValue(anonymous());
    mockList.mockReturnValue(emptyList());
    mockVn.mockResolvedValue({
      results: [vn('v17', 'Ever17'), vn('v1', 'Summer Pockets')],
      more: false,
      count: 2,
    });
  });

  it('runs the VN query with the search filter and shows results and count', async () => {
    renderSearch();
    expect(await screen.findByText('Ever17')).toBeInTheDocument();
    expect(screen.getByText('Summer Pockets')).toBeInTheDocument();
    expect(screen.getByText('2 visual novels')).toBeInTheDocument();
    expect(screen.getByText(/Yuzu:/i)).toBeInTheDocument();
    expect(mockVn).toHaveBeenCalledTimes(1);
    expect(mockVn).toHaveBeenCalledWith(
      ['search', '=', 'summer'],
      expect.objectContaining({ results: 24, page: 1, count: true }),
    );
    expect(mockSearch).not.toHaveBeenCalled();
  });

  it('debounces typing and updates the query after 300 ms', async () => {
    renderSearch();
    await screen.findByText('Ever17');
    const input = screen.getByLabelText('Search VNDB');
    fireEvent.change(input, { target: { value: 'winter' } });
    expect(mockVn).toHaveBeenCalledTimes(1);
    await waitFor(
      () => {
        expect(mockVn).toHaveBeenLastCalledWith(
          ['search', '=', 'winter'],
          expect.objectContaining({ page: 1, count: true }),
        );
      },
      { timeout: 2000 },
    );
  });

  it('queries only the active tab and shows counts only there', async () => {
    const haruka: Character = {
      id: 'c123',
      name: 'Haruka Minase',
      original: '水無瀬 遥',
      image: null,
      vns: [{ id: 'v17', role: 'main', spoiler: 0 }],
    };
    mockSearch.mockResolvedValue({ results: [haruka], more: false, count: 1 });
    renderSearch();
    await screen.findByText('Ever17');

    fireEvent.click(screen.getByRole('tab', { name: /Characters/ }));
    expect(await screen.findByText('Haruka Minase')).toBeInTheDocument();
    expect(mockSearch).toHaveBeenCalledTimes(1);
    expect(mockSearch).toHaveBeenCalledWith(
      'character',
      'summer',
      expect.objectContaining({ page: 1, count: true, results: 24 }),
    );
    expect(mockVn).toHaveBeenCalledTimes(1);
    const tabs = screen.getAllByRole('tab');
    expect(tabs[1]).toHaveAttribute('aria-selected', 'true');
    expect(tabs[1].textContent).toContain('1');
    expect(tabs[0].textContent).not.toContain('2');
  });

  it('applies length filters and updates the query and URL state', async () => {
    renderSearch();
    await screen.findByText('Ever17');
    fireEvent.click(screen.getByRole('button', { name: 'Long' }));
    await waitFor(() => {
      expect(mockVn).toHaveBeenLastCalledWith(
        ['and', ['search', '=', 'summer'], ['length', '=', 4]],
        expect.objectContaining({ page: 1 }),
      );
    });
    expect(screen.getByRole('button', { name: 'Long' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Reset' })).toBeEnabled();
  });

  it('loads the next page on Load more and appends results', async () => {
    mockVn.mockImplementation(async (_filters, opts) => {
      if (opts?.page === 2) {
        return { results: [vn('v3', 'Third VN')], more: false, count: 3 };
      }
      return { results: [vn('v1', 'First VN'), vn('v2', 'Second VN')], more: true, count: 3 };
    });
    renderSearch();
    await screen.findByText('First VN');
    const more = screen.getByRole('button', { name: 'Load more' });
    fireEvent.click(more);
    expect(await screen.findByText('Third VN')).toBeInTheDocument();
    expect(screen.getByText('First VN')).toBeInTheDocument();
    expect(mockVn).toHaveBeenLastCalledWith(
      ['search', '=', 'summer'],
      expect.objectContaining({ page: 2, count: false }),
    );
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  });

  it('shows a Yuzu empty state when nothing matches', async () => {
    mockVn.mockResolvedValue({ results: [], more: false, count: 0 });
    renderSearch();
    expect(await screen.findByText(/Nothing matched that/)).toBeInTheDocument();
    expect(screen.getByText('0 visual novels')).toBeInTheDocument();
  });

  it('switches between grid and list view', async () => {
    renderSearch();
    await screen.findByText('Ever17');
    fireEvent.click(screen.getByRole('button', { name: 'List view' }));
    expect(screen.getByRole('button', { name: 'List view' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByText('Ever17')).toBeInTheDocument();
  });

  it('disables list filters for anonymous users', async () => {
    renderSearch();
    await screen.findByText('Ever17');
    expect(screen.getByRole('button', { name: 'Hide finished' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Only wishlist' })).toBeDisabled();
  });

  it('asks for a word instead of calling VNDB on tabs that need one', async () => {
    mockVn.mockResolvedValue({ results: [], more: false, count: 0 });
    mockSearch.mockResolvedValue({ results: [], more: false, count: 0 });
    renderSearch('/search');
    for (const name of [/Characters/, /Staff/, /Producers/, /Tags/, /Traits/, /Releases/]) {
      fireEvent.click(screen.getByRole('tab', { name }));
    }
    expect(screen.getByText(/Editions, ports and translations/)).toBeInTheDocument();
    expect(mockSearch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Clannad' }));
    await waitFor(() => expect(mockSearch).toHaveBeenCalledTimes(1));
    expect(mockSearch.mock.calls[0].slice(0, 2)).toEqual(['release', 'Clannad']);
  });

  it('keeps both the text and the tab when a tab is clicked mid-typing', async () => {
    mockVn.mockResolvedValue({ results: [], more: false, count: 0 });
    mockSearch.mockResolvedValue({ results: [], more: false, count: 0 });
    renderSearch('/search');
    fireEvent.change(screen.getByLabelText('Search VNDB'), { target: { value: 'rin' } });
    fireEvent.click(screen.getByRole('tab', { name: /Characters/ }));
    await waitFor(() => expect(mockSearch).toHaveBeenCalledTimes(1));
    expect(mockSearch.mock.calls[0].slice(0, 2)).toEqual(['character', 'rin']);
    await new Promise((done) => setTimeout(done, 400));
    expect(screen.getByRole('tab', { name: /Characters/ })).toHaveAttribute('aria-selected', 'true');
    expect(mockSearch).toHaveBeenCalledTimes(1);
  });
});
