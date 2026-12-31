import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Release } from '../../src/api/types';
import { getVnReleases } from '../../src/api/queries';
import { Releases } from '../../src/pages/vn/Releases';

vi.mock('../../src/api/queries', async (original) => ({
  ...(await original<typeof import('../../src/api/queries')>()),
  getVnReleases: vi.fn(),
}));
vi.mock('../../src/pages/vn/useInView', () => ({ useInView: () => [{ current: null }, true] }));

const release = (id: string, lang: string, platforms: string[], over: Partial<Release> = {}) =>
  ({
    id,
    title: `Edition ${id}`,
    languages: [{ lang, mtl: false }],
    platforms,
    released: '2014-03-31',
    official: true,
    patch: false,
    freeware: false,
    vns: [{ id: 'v1', title: 'x', rtype: 'complete' }],
    ...over,
  }) as Release;

function show() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <Releases vnId="v1" />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Releases', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.mocked(getVnReleases).mockResolvedValue({
      more: false,
      results: [
        release('r1', 'en', ['win'], {
          extlinks: [{ url: 'https://store.test', label: 'Steam', name: 'steam', id: '1' }],
        }),
        release('r2', 'en', ['swi'], { official: false }),
        release('r3', 'ja', ['ps2']),
      ],
    });
  });

  it('answers in the reader language and links to the store', async () => {
    show();
    expect(await screen.findByText('Yes, officially in English on Windows.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Steam for Edition r1/ })).toHaveAttribute('href', 'https://store.test');
    expect(screen.queryByText('Edition r3')).not.toBeInTheDocument();
  });

  it('narrows by device and remembers the language', async () => {
    show();
    fireEvent.change(await screen.findByLabelText('Device'), { target: { value: 'swi' } });
    expect(screen.getByText('Yes, in an unofficial English version on Switch.')).toBeInTheDocument();
    expect(screen.queryByText('Edition r1')).not.toBeInTheDocument();
    const languages = screen.getByRole('group', { name: 'Read it in' });
    fireEvent.click(within(languages).getByRole('button', { name: 'Japanese' }));
    expect(screen.getByText('Yes, officially in Japanese on PS2.')).toBeInTheDocument();
    expect(localStorage.getItem('rs-release-lang')).toBe('ja');
  });
});
