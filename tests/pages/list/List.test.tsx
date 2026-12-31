import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../../../src/list/useList', () => ({ useList: vi.fn() }));
vi.mock('../../../src/session/SessionProvider', () => ({ useSession: vi.fn() }));

import { useList } from '../../../src/list/useList';
import { useSession } from '../../../src/session/SessionProvider';
import { List } from '../../../src/pages/List';
import { ListEditContext } from '../../../src/list/editContext';
import type { UseListResult } from '../../../src/list/useList';
import type { SessionContextValue } from '../../../src/session/SessionProvider';
import type { UlistEntry, UlistLabel } from '../../../src/api/types';

const mockList = vi.mocked(useList);
const mockSession = vi.mocked(useSession);
const openEdit = vi.fn();

function entry(
  id: string,
  title: string,
  opts: {
    labels?: { id: number; label: string }[];
    vote?: number | null;
    minutes?: number | null;
    notes?: string | null;
    released?: string | null;
    lastmod?: number;
  } = {},
): UlistEntry {
  return {
    id,
    vote: opts.vote ?? null,
    notes: opts.notes ?? null,
    started: null,
    finished: null,
    added: 1,
    lastmod: opts.lastmod ?? 1,
    labels: opts.labels ?? [],
    vn: {
      id,
      title,
      alttitle: null,
      image: null,
      rating: 80,
      votecount: 100,
      released: opts.released ?? null,
      length: 3,
      length_minutes: opts.minutes ?? null,
    },
  };
}

const ENTRIES: UlistEntry[] = [
  entry('v1', 'Alpha Story', {
    labels: [
      { id: 1, label: 'Playing' },
      { id: 10, label: 'Comfort reads' },
      { id: 7, label: 'Voted' },
    ],
    vote: 90,
    minutes: 1800,
    notes: 'Read slowly',
    lastmod: 300,
  }),
  entry('v2', 'Beta Story', {
    labels: [
      { id: 2, label: 'Finished' },
      { id: 7, label: 'Voted' },
    ],
    vote: 70,
    minutes: 600,
    lastmod: 200,
  }),
  entry('v3', 'Gamma Story', {
    labels: [{ id: 5, label: 'Wishlist' }],
    minutes: 300,
    lastmod: 100,
  }),
];

const LABELS: UlistLabel[] = [
  { id: 1, private: false, label: 'Playing', count: 1 },
  { id: 2, private: false, label: 'Finished', count: 1 },
  { id: 3, private: false, label: 'Stalled', count: 0 },
  { id: 4, private: false, label: 'Dropped', count: 0 },
  { id: 5, private: false, label: 'Wishlist', count: 1 },
  { id: 6, private: false, label: 'Blacklist', count: 0 },
  { id: 7, private: false, label: 'Voted', count: 2 },
  { id: 10, private: false, label: 'Comfort reads', count: 1 },
];

function signedIn(): SessionContextValue {
  return {
    status: 'ready',
    token: 'tok',
    user: { id: 'u1', username: 'reader', permissions: ['listread', 'listwrite'] },
    canRead: true,
    canWrite: true,
    connect: vi.fn(),
    disconnect: vi.fn(),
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

function listResult(entries: UlistEntry[]): UseListResult {
  return {
    entries,
    byVn: new Map(entries.map((e) => [e.id, e])),
    labels: LABELS,
    isLoading: false,
    refresh: vi.fn(),
    save: vi.fn(),
    remove: vi.fn(),
  };
}

function renderList(path = '/list') {
  return render(
    <ListEditContext.Provider value={{ canEdit: true, openEdit }}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/list" element={<List />} />
          <Route path="/list/:label" element={<List />} />
          <Route path="/config" element={<h1>Config page</h1>} />
        </Routes>
      </MemoryRouter>
    </ListEditContext.Provider>,
  );
}

describe('List page', () => {
  beforeEach(() => {
    localStorage.clear();
    openEdit.mockReset();
    mockSession.mockReturnValue(signedIn());
    mockList.mockReturnValue(listResult(ENTRIES));
  });

  it('shows a connect prompt for anonymous visitors', () => {
    mockSession.mockReturnValue(anonymous());
    mockList.mockReturnValue(listResult([]));
    renderList();
    expect(screen.getByText(/Connect your VNDB account in Config/)).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'Connect your VNDB account' });
    expect(link).toHaveAttribute('href', '/config');
    expect(screen.queryByText('Alpha Story')).toBeNull();
  });

  it('renders header stats and label tabs with counts', () => {
    renderList();
    expect(screen.getByRole('heading', { level: 1, name: /Your saves/ })).toBeInTheDocument();
    expect(screen.getByText('LOAD GAME · reader')).toBeInTheDocument();
    expect(screen.getByText('~45 h')).toBeInTheDocument();
    expect(screen.getByText('8.0')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /All/ })).toHaveAttribute('href', '/list');
    expect(screen.getByRole('link', { name: /Finished/ })).toHaveAttribute('href', '/list/2');
    expect(screen.getByRole('link', { name: /Voted/ })).toHaveAttribute('href', '/list/7');
    expect(screen.getByRole('link', { name: /Comfort reads/ })).toHaveAttribute('href', '/list/10');
    const newLabel = screen.getByRole('link', { name: '+ new label' });
    expect(newLabel).toHaveAttribute('href', 'https://vndb.org/u1/ulist');
  });

  it('lists all entries sorted by last modified and opens the edit dialog from its button', () => {
    renderList();
    const titles = screen.getAllByRole('heading', { level: 5 }).map((h) => h.textContent);
    expect(titles).toEqual(['Alpha Story', 'Beta Story', 'Gamma Story']);
    expect(screen.getByText('Read slowly')).toBeInTheDocument();
    expect(screen.getByText('9')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Edit entry for Alpha Story' }));
    expect(openEdit).toHaveBeenCalledWith({ id: 'v1', title: 'Alpha Story' });
  });

  it('links each title and cover to its VN page without opening the edit dialog', () => {
    renderList();
    const link = screen.getByRole('link', { name: 'Alpha Story' });
    const cover = screen.getByRole('link', { name: 'Open Alpha Story page' });
    expect(link).toHaveAttribute('href', '/v/1');
    expect(cover).toHaveAttribute('href', '/v/1');
    fireEvent.click(cover);
    expect(openEdit).not.toHaveBeenCalled();
    fireEvent.click(link);
    expect(openEdit).not.toHaveBeenCalled();
  });

  it('edits using the top-level entry id even when vn.id is missing', () => {
    const apiEntry = entry('v9', 'No Nested Id', { lastmod: 50 });
    apiEntry.vn.id = undefined as unknown as string;
    mockList.mockReturnValue(listResult([apiEntry]));
    renderList();
    fireEvent.click(screen.getByRole('button', { name: 'Edit entry for No Nested Id' }));
    expect(openEdit).toHaveBeenCalledWith({ id: 'v9', title: 'No Nested Id' });
  });

  it('filters by label page route', () => {
    renderList('/list/2');
    expect(screen.getByText('Beta Story')).toBeInTheDocument();
    expect(screen.queryByText('Alpha Story')).toBeNull();
    expect(screen.getByRole('link', { name: /Finished/ })).toHaveAttribute('aria-current', 'page');
  });

  it('filters by the virtual Voted label', () => {
    renderList('/list/7');
    expect(screen.getByText('Alpha Story')).toBeInTheDocument();
    expect(screen.getByText('Beta Story')).toBeInTheDocument();
    expect(screen.queryByText('Gamma Story')).toBeNull();
  });

  it('sorts by title when chosen', () => {
    renderList();
    fireEvent.change(screen.getByLabelText('Sort list'), { target: { value: 'title' } });
    const titles = screen.getAllByRole('heading', { level: 5 }).map((h) => h.textContent);
    expect(titles).toEqual(['Alpha Story', 'Beta Story', 'Gamma Story']);
    fireEvent.change(screen.getByLabelText('Sort list'), { target: { value: 'vote' } });
    const byVote = screen.getAllByRole('heading', { level: 5 }).map((h) => h.textContent);
    expect(byVote).toEqual(['Alpha Story', 'Beta Story', 'Gamma Story']);
  });

  it('shows an empty slot message for a label with no entries', () => {
    renderList('/list/3');
    expect(screen.getByText(/Nothing filed under Stalled/)).toBeInTheDocument();
  });

  it('finds entries by title or note', () => {
    renderList();
    const box = screen.getByLabelText('Find in your list');
    fireEvent.change(box, { target: { value: 'slowly' } });
    expect(screen.getByText('1 entry')).toBeInTheDocument();
    fireEvent.change(box, { target: { value: 'gamma' } });
    expect(screen.getByRole('link', { name: 'Gamma Story' })).toBeInTheDocument();
    fireEvent.change(box, { target: { value: 'zzz' } });
    expect(screen.getByText(/matches “zzz”/)).toBeInTheDocument();
  });

  it('draws long lists a page at a time', () => {
    const many = Array.from({ length: 130 }, (_, i) =>
      entry(`v${i + 1}`, `Story ${i + 1}`, { labels: [], minutes: 1, lastmod: i }),
    );
    mockList.mockReturnValue(listResult(many));
    renderList();
    expect(screen.getAllByRole('article')).toHaveLength(60);
    fireEvent.click(screen.getByRole('button', { name: /Show 60 more/ }));
    expect(screen.getAllByRole('article')).toHaveLength(120);
  });
});
