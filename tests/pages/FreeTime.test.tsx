import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route as RouterRoute, Routes } from 'react-router-dom';

vi.mock('../../src/api/queries', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/api/queries')>();
  return {
    ...actual,
    getVn: vi.fn(),
    getVnCharacters: vi.fn(),
    getCharacter: vi.fn(),
    getCharacterVoiceActors: vi.fn(),
    getStaff: vi.fn(),
    getProducer: vi.fn(),
    getTag: vi.fn(),
    getTrait: vi.fn(),
    query: vi.fn(),
  };
});
vi.mock('../../src/discover/random', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/discover/random')>();
  return { ...actual, randomQuote: vi.fn(), randomVn: vi.fn() };
});
vi.mock('../../src/list/useList', () => ({ useList: vi.fn() }));

import { getStaff, getVn, getVnCharacters, query } from '../../src/api/queries';
import { randomQuote, randomVn } from '../../src/discover/random';
import { useList } from '../../src/list/useList';
import { FreeTime } from '../../src/pages/FreeTime';
import { listEndings } from '../../src/discover/endings';
import { loadRuns, saveRun, startRun, visit } from '../../src/discover/runs';
import { updateSettings } from '../../src/settings/settings';
import type { Quote, Staff, Vn } from '../../src/api/types';
import type { UseListResult } from '../../src/list/useList';

const mockGetVn = vi.mocked(getVn);
const mockGetVnCharacters = vi.mocked(getVnCharacters);
const mockGetStaff = vi.mocked(getStaff);
const mockQuery = vi.mocked(query);
const mockRandomQuote = vi.mocked(randomQuote);
const mockRandomVn = vi.mocked(randomVn);
const mockList = vi.mocked(useList);

const vn: Vn = {
  id: 'v17',
  title: 'Thread One',
  alttitle: null,
  image: null,
  rating: 86,
  votecount: 500,
  released: '2019-08-23',
  length: 4,
  length_minutes: 1800,
  developers: [{ id: 'p1', name: 'Studio One' }],
  staff: [{ id: 's1', name: 'Writer', role: 'scenario' }],
  tags: [{ id: 'g7', name: 'Horror', spoiler: 0, rating: 2.5 }],
  relations: [],
  description: 'A story.',
};

const quote: Quote = {
  id: 'q1433',
  quote: 'Every route is a promise.',
  vn: { id: 'v17', title: 'Thread One' },
  character: { id: 'c9', name: 'Haruka' },
};

function renderFree(entry = '/discover/free') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <RouterRoute path="/discover/free" element={<FreeTime />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Free Time', () => {
  beforeEach(() => {
    localStorage.clear();
    updateSettings({ textSpeed: 'instant', spoilerLevel: 0 });
    mockGetVn.mockReset();
    mockGetVnCharacters.mockReset();
    mockRandomQuote.mockReset();
    mockRandomVn.mockReset();
    mockRandomQuote.mockResolvedValue(quote);
    mockGetVn.mockResolvedValue(vn);
    mockGetVnCharacters.mockResolvedValue({ results: [], more: false });
    const staff: Staff = { id: 's1', name: 'Writer', original: null, lang: 'ja', gender: null };
    mockGetStaff.mockResolvedValue(staff);
    mockQuery.mockResolvedValue({ results: [], more: false });
    mockRandomVn.mockResolvedValue(vn);
    const list: UseListResult = {
      entries: [],
      byVn: new Map(),
      labels: [],
      isLoading: false,
      refresh: vi.fn(),
      save: vi.fn(),
      remove: vi.fn(),
    };
    mockList.mockReturnValue(list);
  });

  it('starts from a random quote and follows a VN hop, then locks in with EndingScreen', async () => {
    renderFree();
    expect((await screen.findAllByText(/Every route is a promise/)).length).toBeGreaterThan(0);
    expect(screen.getByRole('group', { name: 'Route flowchart' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Thread One/ }));
    const lockIn = await screen.findByRole('button', { name: /Lock in: Thread One/ });
    expect(lockIn).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Somewhere random/ })).toBeInTheDocument();

    fireEvent.click(lockIn);
    expect(await screen.findByRole('heading', { level: 1, name: 'Thread One' })).toBeInTheDocument();
    expect(screen.getByText(/^ENDING 01 · The .+ Route$/)).toBeInTheDocument();
    expect(listEndings()[0]).toMatchObject({ vnId: 'v17', via: 'free' });
  });

  it('resumes the latest saved wander instead of starting over', async () => {
    saveRun(
      visit(
        startRun({ id: 'v17', kind: 'v', label: 'Thread One' }),
        { id: 's1', kind: 's', label: 'Writer' },
        0,
      ),
    );
    renderFree();
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Writer' }),
    ).toBeInTheDocument();
    expect(mockRandomQuote).not.toHaveBeenCalled();
    expect(
      screen.getByRole('button', { name: /Thread One.*2 stops.*now at Writer/ }),
    ).toHaveAttribute('aria-current', 'true');
  });

  it('starts a new wander without losing earlier trails', async () => {
    saveRun(
      visit(
        startRun({ id: 'v17', kind: 'v', label: 'Thread One' }),
        { id: 's1', kind: 's', label: 'Writer' },
        0,
      ),
    );
    renderFree();
    await screen.findByRole('heading', { level: 2, name: 'Writer' });
    fireEvent.click(screen.getByRole('button', { name: /New wander/ }));
    expect((await screen.findAllByText(/Every route is a promise/)).length).toBeGreaterThan(0);
    const stored = loadRuns();
    expect(stored).toHaveLength(2);
    expect(stored.some((r) => r.nodes[0].label === 'Thread One')).toBe(true);
  });

  it('lists past wanders, lets you reopen and delete them', async () => {
    mockGetVn.mockImplementation(async (id) => ({
      ...vn,
      id,
      title: id === 'v18' ? 'Thread Two' : 'Thread One',
    }));
    saveRun({ ...startRun({ id: 'v17', kind: 'v', label: 'Thread One' }), startedAt: 1000 });
    saveRun({ ...startRun({ id: 'v18', kind: 'v', label: 'Thread Two' }), startedAt: 2000 });
    renderFree();
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Thread Two' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Thread One.*1 stop/ }));
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Thread One' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete wander: Thread One' }));
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Thread Two' }),
    ).toBeInTheDocument();
    expect(loadRuns()).toHaveLength(1);
  });

  it('can lock in a visual novel found earlier on the trail', async () => {
    saveRun(
      visit(
        startRun({ id: 'v17', kind: 'v', label: 'Thread One' }),
        { id: 's1', kind: 's', label: 'Writer' },
        0,
      ),
    );
    renderFree();
    await screen.findByRole('heading', { level: 2, name: 'Writer' });
    fireEvent.click(screen.getByRole('button', { name: 'Lock in Thread One' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Thread One' }),
    ).toBeInTheDocument();
  });

  it('starts from a VN query parameter and lets the user click a flow node', async () => {
    const randomSpy = vi.spyOn(Math, 'random').mockReturnValue(0);
    try {
      renderFree('/discover/free?from=v17');
      expect(await screen.findByRole('heading', { level: 2, name: 'Thread One' })).toBeInTheDocument();
      expect(mockGetVn).toHaveBeenCalledWith('v17');

      fireEvent.click(screen.getByRole('button', { name: /Writer/ }));
      expect(await screen.findByRole('heading', { level: 2, name: 'Writer' })).toBeInTheDocument();
      let flow = screen.getByRole('group', { name: 'Route flowchart' });
      let nodes = Array.from(flow.querySelectorAll('g[role="button"]'));
      expect(nodes.length).toBe(2);
      // Returning to the original node reuses it and marks it current.
      fireEvent.click(nodes[0]);
      expect(await screen.findByRole('heading', { level: 2, name: 'Thread One' })).toBeInTheDocument();
      flow = screen.getByRole('group', { name: 'Route flowchart' });
      nodes = Array.from(flow.querySelectorAll('g[role="button"]'));
      expect(nodes.length).toBe(2);
      expect(nodes[0].getAttribute('aria-current')).toBe('step');
    } finally {
      randomSpy.mockRestore();
    }
  });
});
