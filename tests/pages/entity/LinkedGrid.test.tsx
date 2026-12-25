import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../../src/api/queries', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/api/queries')>();
  return {
    ...actual,
    query: vi.fn(),
  };
});

import { query } from '../../../src/api/queries';
import { LinkedGrid } from '../../../src/pages/entity/LinkedGrid';
import type { Vn } from '../../../src/api/types';

const mockQuery = vi.mocked(query);

function vn(id: string, title: string): Vn {
  return {
    id,
    title,
    alttitle: null,
    image: null,
    rating: 80,
    votecount: 100,
    released: '2020-01-01',
    length: 3,
    length_minutes: 1200,
  };
}

function renderGrid() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <LinkedGrid
          endpoint="vn"
          filters={['staff', '=', ['id', '=', 's1']]}
          fields="id,title,alttitle,image,rating,votecount,released,length,length_minutes"
          sortOptions={[
            { label: 'Rating', sort: 'rating', reverse: true },
            { label: 'Title', sort: 'title', reverse: false },
          ]}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('LinkedGrid', () => {
  beforeEach(() => {
    mockQuery.mockReset();
  });

  it('requests page 2 on Load more when more is true', async () => {
    mockQuery.mockImplementation(async (_endpoint, body) => {
      if (body.page === 2) {
        return { results: [vn('v2', 'Second Result')], more: false };
      }
      return { results: [vn('v1', 'First Result')], more: true };
    });

    renderGrid();
    expect(await screen.findByText('First Result')).toBeInTheDocument();
    expect(mockQuery).toHaveBeenCalledTimes(1);
    expect(mockQuery).toHaveBeenCalledWith(
      'vn',
      expect.objectContaining({
        filters: ['staff', '=', ['id', '=', 's1']],
        results: 12,
        page: 1,
        sort: 'rating',
        reverse: true,
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    expect(await screen.findByText('Second Result')).toBeInTheDocument();
    expect(screen.getByText('First Result')).toBeInTheDocument();
    await waitFor(() => expect(mockQuery).toHaveBeenCalledTimes(2));
    expect(mockQuery).toHaveBeenLastCalledWith(
      'vn',
      expect.objectContaining({ page: 2 }),
    );
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  });

  it('changes sort and reloads from page 1', async () => {
    mockQuery.mockResolvedValue({ results: [vn('v1', 'First Result')], more: false });
    renderGrid();
    await screen.findByText('First Result');
    fireEvent.click(screen.getByRole('button', { name: 'Title' }));
    await waitFor(() =>
      expect(mockQuery).toHaveBeenLastCalledWith(
        'vn',
        expect.objectContaining({ sort: 'title', reverse: false, page: 1 }),
      ),
    );
    expect(screen.getByRole('button', { name: 'Title' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('renders character results as portrait cards linking to the character page', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    mockQuery.mockResolvedValue({
      results: [
        {
          id: 'c5',
          name: 'Ren',
          original: '蓮',
          image: null,
          vns: [],
        },
      ],
      more: false,
    });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <LinkedGrid
            endpoint="character"
            filters={['seiyuu', '=', ['id', '=', 's1']]}
            fields="id,name,original,image,vns{id}"
            sortOptions={[{ label: 'Name', sort: 'name', reverse: false }]}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const link = await screen.findByRole('link', { name: /Ren/ });
    expect(link).toHaveAttribute('href', '/c/5');
    expect(mockQuery).toHaveBeenCalledWith(
      'character',
      expect.objectContaining({ filters: ['seiyuu', '=', ['id', '=', 's1']] }),
    );
  });
});
