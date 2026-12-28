import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../../src/api/queries', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/api/queries')>();
  return {
    ...actual,
    getCharacter: vi.fn(),
    getCharacterQuotes: vi.fn(),
    getCharacterVoiceActors: vi.fn(),
  };
});

import {
  getCharacter,
  getCharacterQuotes,
  getCharacterVoiceActors,
} from '../../src/api/queries';
import { Character } from '../../src/pages/Character';
import type { Character as CharacterType } from '../../src/api/types';

const mockChar = vi.mocked(getCharacter);
const mockQuotes = vi.mocked(getCharacterQuotes);
const mockVa = vi.mocked(getCharacterVoiceActors);

function fixture(overrides: Partial<CharacterType> = {}): CharacterType {
  return {
    id: 'c123',
    name: 'Haruka Minase',
    original: '水無瀬 遥',
    aliases: [],
    description: 'A [i]quiet[/i] girl who loves the library.',
    image: null,
    blood_type: 'ab',
    birthday: [8, 14],
    height: null,
    weight: null,
    age: 17,
    traits: [
      { id: 'i1', name: 'Blue', group_id: 'i10', group_name: 'Eyes', spoiler: 0 },
      { id: 'i2', name: 'Black', group_id: 'i20', group_name: 'Hair', spoiler: 0 },
      { id: 'i3', name: 'Twin Tails', group_id: 'i20', group_name: 'Hair', spoiler: 0 },
      { id: 'i4', name: 'Kuudere', group_id: 'i30', group_name: 'Personality', spoiler: 0 },
      { id: 'i5', name: 'Secretly Sentimental', group_id: 'i30', group_name: 'Personality', spoiler: 1 },
    ],
    vns: [
      { id: 'v17', title: "Summer's Second Act", role: 'main', spoiler: 0 },
      { id: 'v12', title: 'Encore', role: 'side', spoiler: 0 },
    ],
    ...overrides,
  };
}

function renderChar(entry = '/c/123') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/c/:n" element={<Character />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Character page', () => {
  beforeEach(() => {
    localStorage.clear();
    mockChar.mockReset();
    mockQuotes.mockReset();
    mockVa.mockReset();
    mockChar.mockResolvedValue(fixture());
    mockQuotes.mockResolvedValue({ results: [], more: false });
    mockVa.mockResolvedValue({ results: [], more: false });
  });

  it('links to a Free Time wander starting from this character', async () => {
    renderChar();
    await screen.findByRole('heading', { level: 1, name: 'Haruka Minase' });
    expect(screen.getByRole('link', { name: /Wander from here/ })).toHaveAttribute(
      'href',
      '/discover/free?from=c123',
    );
  });

  it('shows only the stat-card fields that are present', async () => {
    renderChar();
    expect(await screen.findByRole('heading', { level: 1, name: 'Haruka Minase' })).toBeInTheDocument();
    expect(screen.getByText('水無瀬 遥')).toBeInTheDocument();
    expect(screen.getByText('BIRTHDAY')).toBeInTheDocument();
    expect(screen.getByText('Aug 14')).toBeInTheDocument();
    expect(screen.getByText('BLOOD TYPE')).toBeInTheDocument();
    expect(screen.getByText('AB')).toBeInTheDocument();
    expect(screen.getByText('AGE')).toBeInTheDocument();
    expect(screen.getByText('17')).toBeInTheDocument();
    expect(screen.queryByText('HEIGHT')).toBeNull();
    expect(screen.queryByText('WEIGHT')).toBeNull();
  });

  it('groups traits by group_name in first-seen order and blurs spoilers', async () => {
    renderChar();
    await screen.findByRole('heading', { level: 1 });
    const terms = screen.getAllByRole('term');
    expect(terms.map((t) => t.textContent)).toEqual(['Eyes', 'Hair', 'Personality']);
    const hair = terms[1].nextElementSibling as HTMLElement;
    expect(within(hair).getByText('Black')).toBeInTheDocument();
    expect(within(hair).getByText('Twin Tails')).toBeInTheDocument();
    const personality = terms[2].nextElementSibling as HTMLElement;
    const spoilerTrait = within(personality).getByText('Secretly Sentimental').closest('a');
    expect(spoilerTrait).toHaveAttribute('data-spoiler', 'true');
  });

  it('cycles quotes with explicit previous/next buttons', async () => {
    mockQuotes.mockResolvedValue({
      results: [
        {
          id: 'q1',
          quote: 'First line.',
          character: { id: 'c123', name: 'Haruka' },
          vn: { id: 'v17', title: "Summer's Second Act" },
        },
        {
          id: 'q2',
          quote: 'Second line.',
          character: { id: 'c123', name: 'Haruka' },
          vn: { id: 'v17', title: "Summer's Second Act" },
        },
      ],
      more: false,
    });
    renderChar();
    expect(await screen.findByText('First line.')).toBeInTheDocument();
    expect(screen.getByText('Quote 1 of 2')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    expect(screen.getByText('Second line.')).toBeInTheDocument();
    expect(screen.queryByText('First line.')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /previous/i }));
    expect(screen.getByText('First line.')).toBeInTheDocument();
    expect(screen.getByText('Quote 1 of 2')).toBeInTheDocument();
  });

  it('shows appearances, roles and rendered description', async () => {
    renderChar();
    await screen.findByRole('heading', { level: 1 });
    expect(screen.getByRole('link', { name: "Summer's Second Act" })).toBeInTheDocument();
    expect(screen.getByText(/Main in/)).toBeInTheDocument();
    expect(screen.getByText(/Side in/)).toBeInTheDocument();
    expect(screen.getByText('quiet').tagName).toBe('I');
  });

  it('shows voice actors derived from the VN va field', async () => {
    mockVa.mockResolvedValue({
      results: [
        {
          id: 'v17',
          title: "Summer's Second Act",
          alttitle: null,
          image: null,
          rating: null,
          votecount: 0,
          released: null,
          va: [
            { character: { id: 'c123', name: 'Haruka Minase' }, staff: { id: 's9', name: 'Voice Name' } },
            { character: { id: 'c123', name: 'Haruka Minase' }, staff: { id: 's9', name: 'Voice Name' } },
          ],
        },
      ],
      more: false,
    });
    renderChar();
    await screen.findByRole('heading', { level: 1 });
    const link = await screen.findByRole('link', { name: 'Voice Name' });
    expect(link).toHaveAttribute('href', '/s/9');
  });
});
