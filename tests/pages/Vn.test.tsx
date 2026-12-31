import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../../src/api/queries', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/api/queries')>();
  return {
    ...actual,
    getVn: vi.fn(),
    getVnCharacters: vi.fn(),
    getVnReleases: vi.fn(),
    getVnQuotes: vi.fn(),
  };
});
vi.mock('../../src/session/SessionProvider', () => ({ useSession: vi.fn() }));
vi.mock('../../src/list/useList', () => ({ useList: vi.fn() }));

import {
  getVn,
  getVnCharacters,
  getVnQuotes,
  getVnReleases,
} from '../../src/api/queries';
import { useSession } from '../../src/session/SessionProvider';
import { useList } from '../../src/list/useList';
import { Vn } from '../../src/pages/Vn';
import type { UlistEntry, Vn as VnType } from '../../src/api/types';
import type { SessionContextValue } from '../../src/session/SessionProvider';
import type { UseListResult } from '../../src/list/useList';

const mockGetVn = vi.mocked(getVn);
const mockChars = vi.mocked(getVnCharacters);
const mockReleases = vi.mocked(getVnReleases);
const mockQuotes = vi.mocked(getVnQuotes);
const mockSession = vi.mocked(useSession);
const mockList = vi.mocked(useList);

function fixture(overrides: Partial<VnType> = {}): VnType {
  return {
    id: 'v17',
    title: "Summer's Second Act",
    alttitle: '夏のセカンドアクト',
    image: {
      id: 'img1',
      url: 'https://t.vndb.org/cv/1.jpg',
      dims: [256, 360],
      sexual: 0.2,
      violence: 0,
      votecount: 3,
    },
    screenshots: [
      {
        id: 'sf1',
        url: 'https://t.vndb.org/sf/1.jpg',
        dims: [1920, 1080],
        sexual: 1.8,
        violence: 0,
        votecount: 2,
      },
      {
        id: 'sf2',
        url: 'https://t.vndb.org/sf/2.jpg',
        dims: [1920, 1080],
        sexual: 0.1,
        violence: 0,
        votecount: 2,
      },
    ],
    relations: [
      { id: 'v11', title: 'First Act', relation: 'preq', relation_official: true },
      { id: 'v12', title: 'Encore', relation: 'fan', relation_official: true },
    ],
    tags: [
      { id: 'g596', name: 'Nakige', category: 'Themes', spoiler: 0, rating: 2.8 },
      { id: 'g7', name: 'Secret Twist', category: 'Plot', spoiler: 2, rating: 2.0 },
      { id: 'g19', name: 'Mystery', category: 'Genre', spoiler: 1, rating: 1.5 },
    ],
    developers: [{ id: 'p1', name: 'Placeholder Studio' }],
    staff: [{ id: 's1', name: 'Writer Name', role: 'scenario' }],
    va: [],
    description: 'A [b]bold[/b] summer tale.',
    length: 4,
    length_minutes: 1800,
    rating: 84.2,
    votecount: 2310,
    released: '2019-08-23',
    ...overrides,
  };
}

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

function listWith(entries: UlistEntry[]): UseListResult {
  const byVn = new Map(entries.map((e) => [e.vn.id, e]));
  return {
    entries,
    byVn,
    labels: [],
    isLoading: false,
    refresh: vi.fn(),
    save: vi.fn(),
    remove: vi.fn(),
  };
}

function entryFor(label: string): UlistEntry {
  return {
    id: 'v17',
    vote: 80,
    notes: null,
    started: '2026-12-02',
    finished: null,
    added: 1764547200,
    lastmod: 1764633600,
    labels: [
      { id: 7, label: 'Voted' },
      { id: 1, label },
    ],
    vn: {
      id: 'v17',
      title: "Summer's Second Act",
      alttitle: null,
      image: null,
      released: '2019-08-23',
      rating: 842,
      votecount: 2310,
      length: 4,
      length_minutes: 1800,
    },
  };
}

function renderVn() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/v/17']}>
        <Routes>
          <Route path="/v/:n" element={<Vn />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('VN page', () => {
  beforeEach(() => {
    localStorage.clear();
    mockGetVn.mockReset();
    mockChars.mockReset();
    mockReleases.mockReset();
    mockQuotes.mockReset();
    mockGetVn.mockResolvedValue(fixture());
    mockChars.mockResolvedValue({ results: [], more: false });
    mockReleases.mockResolvedValue({ results: [], more: false });
    mockQuotes.mockResolvedValue({ results: [], more: false });
    mockSession.mockReturnValue(signedIn());
    mockList.mockReturnValue(listWith([entryFor('Playing')]));
  });

  it('renders title, alttitle and facts', async () => {
    renderVn();
    expect(await screen.findByRole('heading', { level: 1, name: "Summer's Second Act" })).toBeInTheDocument();
    expect(screen.getByText('夏のセカンドアクト')).toBeInTheDocument();
    expect(screen.getByText('8.42')).toBeInTheDocument();
    expect(screen.getByText(/2,310 votes/)).toBeInTheDocument();
    expect(screen.getByText('~30 h')).toBeInTheDocument();
    expect(screen.getByText('2019')).toBeInTheDocument();
  });

  it('uses the first show-policy screenshot as hero background, else gradient', async () => {
    const { unmount } = renderVn();
    await screen.findByRole('heading', { level: 1 });
    const bg = document.querySelector('[data-hero-bg]');
    expect(bg?.getAttribute('data-hero-bg')).toBe('image');
    expect(bg?.querySelector('img')?.getAttribute('src')).toBe('https://t.vndb.org/sf/2.jpg');
    unmount();

    mockGetVn.mockResolvedValue(
      fixture({
        screenshots: [
          {
            id: 'sf1',
            url: 'https://t.vndb.org/sf/1.jpg',
            dims: [1920, 1080],
            sexual: 1.8,
            violence: 0,
            votecount: 2,
          },
        ],
      }),
    );
    renderVn();
    await screen.findByRole('heading', { level: 1 });
    expect(document.querySelector('[data-hero-bg]')?.getAttribute('data-hero-bg')).toBe('gradient');
    expect(document.querySelector('[data-hero-bg] img')).toBeNull();
  });

  it('blurs spoiler tags and omits level-2 tags at spoiler level 0', async () => {
    renderVn();
    await screen.findByRole('heading', { level: 1 });
    const nakige = screen.getByRole('link', { name: /Nakige/ });
    expect(nakige).not.toHaveAttribute('data-spoiler');
    const mystery = screen.getByRole('link', { name: /Mystery/ });
    expect(mystery).toHaveAttribute('data-spoiler', 'true');
    expect(screen.queryByText('Secret Twist')).toBeNull();
  });

  it('reveals a spoiler tag on first click before following its link', async () => {
    renderVn();
    await screen.findByRole('heading', { level: 1 });
    const mystery = screen.getByRole('link', { name: /Mystery/ });
    expect(mystery).toHaveAttribute('data-spoiler', 'true');
    fireEvent.click(mystery);
    expect(mystery).not.toHaveAttribute('data-spoiler');
    expect(mystery).toHaveAttribute('href', '/g/19');
  });

  it('shows a locked veil without an img for hidden gallery screenshots', async () => {
    renderVn();
    await screen.findByRole('heading', { level: 1 });
    const gallery = document.getElementById('gallery')!;
    const locked = gallery.querySelector('[data-policy="hide"]') as HTMLElement;
    expect(locked).not.toBeNull();
    expect(within(locked).getByText('image veiled')).toBeInTheDocument();
    expect(locked.querySelector('img')).toBeNull();
    const shown = gallery.querySelector('[data-policy="show"]') as HTMLElement;
    expect(shown.querySelector('img')?.getAttribute('src')).toContain('sf/2.jpg');
  });

  it('fetches the screenshots either side once one has loaded, but never hidden ones', async () => {
    const asked: string[] = [];
    vi.stubGlobal(
      'Image',
      class {
        set src(url: string) {
          asked.push(url);
        }
      },
    );
    const shot = (n: number, sexual = 0) => ({
      id: `sf${n}`,
      url: `https://t.vndb.org/sf/${n}.jpg`,
      thumbnail: `https://t.vndb.org/st/${n}.jpg`,
      dims: [800, 600] as [number, number],
      sexual,
      violence: 0,
      votecount: 5,
    });
    mockGetVn.mockResolvedValue(fixture({ screenshots: [shot(1), shot(2), shot(3, 2)] }));
    renderVn();
    fireEvent.click(await screen.findByRole('button', { name: 'Open screenshot 1 of 3' }));
    const full = within(screen.getByRole('dialog')).getByRole('img');
    expect(full.style.background).toContain('/st/1.jpg');
    expect(asked).toEqual([]);
    fireEvent.load(full);
    expect(asked).toEqual(['https://t.vndb.org/sf/2.jpg']);
    vi.unstubAllGlobals();
  });

  it('opens screenshots in an accessible lightbox with keyboard navigation and close button', async () => {
    renderVn();
    await screen.findByRole('heading', { level: 1 });
    fireEvent.click(screen.getByRole('button', { name: 'Open screenshot 2 of 2' }));
    const dialog = screen.getByRole('dialog', { name: 'Screenshot 2 of 2' });
    expect(within(dialog).getByRole('img', { name: 'Screenshot 2 of 2' })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(screen.getByRole('dialog', { name: 'Screenshot 1 of 2' })).toBeInTheDocument();
    expect(screen.getByText('This screenshot is hidden by your content filter.')).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'Screenshot 1 of 2' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('renders one route-map node per relation with its label', async () => {
    renderVn();
    await screen.findByRole('heading', { level: 1 });
    const related = document.getElementById('related')!;
    const links = within(related).getAllByRole('link');
    expect(links).toHaveLength(2);
    expect(links[0]).toHaveTextContent('PREQUEL');
    expect(links[0]).toHaveTextContent('First Act');
    expect(links[1]).toHaveTextContent('FANDISC');
    expect(links[1]).toHaveTextContent('Encore');
  });

  it('shows the list label when on the list', async () => {
    renderVn();
    await screen.findByRole('heading', { level: 1 });
    expect(screen.getByText('On your list')).toBeInTheDocument();
    expect(screen.getByText('Playing')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
  });

  it('sends signed-out readers to Config instead of a dead button', async () => {
    mockSession.mockReturnValue(anonymous());
    mockList.mockReturnValue(listWith([]));
    renderVn();
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('button', { name: 'Add to list' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Connect VNDB to add this/ })).toHaveAttribute(
      'href',
      '/config',
    );
  });

  it('does not ask to connect while the saved account is still loading', async () => {
    mockSession.mockReturnValue({ ...anonymous(), status: 'checking' });
    mockList.mockReturnValue(listWith([]));
    renderVn();
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('link', { name: /Connect VNDB/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add to list' })).toBeDisabled();
  });

  it('orders section navigation to match the page and includes Tags', async () => {
    renderVn();
    await screen.findByRole('heading', { level: 1 });
    const nav = screen.getByRole('navigation', { name: 'Sections' });
    const labels = within(nav)
      .getAllByRole('link')
      .map((link) => link.textContent);
    expect(labels).toEqual([
      'Story',
      'Tags',
      'Characters',
      'Gallery',
      'Related',
      'Releases',
      'Staff',
      'Quotes',
    ]);
  });

  it('renders the story BBCode and staff credits', async () => {
    renderVn();
    await screen.findByRole('heading', { level: 1 });
    expect(screen.getByText('bold').tagName).toBe('B');
    expect(screen.getByRole('link', { name: 'Writer Name · scenario' })).toBeInTheDocument();
  });

  it('offers a Wander from this VN link into Free Time', async () => {
    renderVn();
    await screen.findByRole('heading', { level: 1 });
    expect(screen.getByRole('link', { name: /Wander from this VN/ })).toHaveAttribute(
      'href',
      '/discover/free?from=v17',
    );
  });

  it('links the developer in the hero so visitors can browse other works', async () => {
    renderVn();
    await screen.findByRole('heading', { level: 1 });
    const developer = screen.getByRole('link', { name: 'Placeholder Studio' });
    expect(developer).toHaveAttribute('href', '/p/1');
    expect(screen.getByText('Developed by')).toBeInTheDocument();
  });

  it('links release producers to their pages and labels publisher/developer roles', async () => {
    mockReleases.mockResolvedValue({
      results: [
        {
          id: 'r1',
          title: 'Summer Release',
          alttitle: null,
          languages: [{ lang: 'ja', title: 'Summer Release', main: true }],
          platforms: ['win'],
          released: '2019-08-23',
          minage: 18,
          uncensored: false,
          official: true,
          patch: false,
          freeware: false,
          producers: [
            { id: 'p2', name: 'Publisher Co', publisher: true },
            { id: 'p3', name: 'Studio Works', developer: true },
          ],
        },
      ],
      more: false,
    });
    renderVn();
    await screen.findByRole('heading', { level: 1 });
    const publisher = await screen.findByRole('link', { name: 'Publisher Co' });
    expect(publisher).toHaveAttribute('href', '/p/2');
    expect(publisher.parentElement).toHaveTextContent('publisher');
    const developer = screen.getByRole('link', { name: 'Studio Works' });
    expect(developer).toHaveAttribute('href', '/p/3');
    expect(developer.parentElement).toHaveTextContent('developer');
  });
});
