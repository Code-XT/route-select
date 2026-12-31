import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { query } from '../../src/api/queries';
import { RelationMap } from '../../src/pages/vn/RelationMap';
import { CARD_H, edgesOf, layoutMap, loadFamily } from '../../src/pages/vn/family';

vi.mock('../../src/api/queries', async (original) => ({
  ...(await original<typeof import('../../src/api/queries')>()),
  query: vi.fn(),
}));

type Link = [id: string, relation: string, official?: boolean];
const vn = (id: string, released: string | null, ...links: Link[]) => ({
  id,
  title: `Title ${id}`,
  released,
  relations: links.map(([to, relation, official = true]) => ({
    id: to,
    title: `Title ${to}`,
    relation,
    relation_official: official,
  })),
});

const WORLD = [
  vn('v1', '2009-10-15', ['v2', 'seq'], ['v4', 'fan', false], ['v5', 'char']),
  vn('v2', '2015', ['v1', 'preq'], ['v3', 'side']),
  vn('v3', null, ['v2', 'par']),
  vn('v4', '2012-01-01', ['v1', 'orig', false], ['v9', 'seq']),
  vn('v5', '2011-01-01', ['v1', 'char'], ['v8', 'seq']),
];

const asked = () => vi.mocked(query).mock.calls.map(([, body]) => JSON.stringify(body.filters));

describe('relation map', () => {
  beforeEach(() => {
    vi.mocked(query).mockReset();
    vi.mocked(query).mockImplementation(async (_e, body) => {
      const text = JSON.stringify(body.filters);
      return { results: WORLD.filter((v) => text.includes(`"${v.id}"`)), more: false } as never;
    });
  });

  it('follows official relations and never goes past fan works or cameos', async () => {
    const { nodes, cut } = await loadFamily('v1');
    expect(nodes.filter((n) => !n.extra).map((n) => n.vn.id).sort()).toEqual(['v1', 'v2', 'v3']);
    expect(nodes.filter((n) => n.extra).map((n) => n.vn.id).sort()).toEqual(['v4', 'v5']);
    expect(asked().join()).not.toMatch(/v8|v9/);
    expect(cut).toBe(false);
  });

  it('stops asking when VNDB leaves a title out', async () => {
    vi.mocked(query).mockImplementation(async (_e, body) => {
      const text = JSON.stringify(body.filters);
      return { results: text.includes('"v1"') ? [WORLD[0]] : [], more: false } as never;
    });
    await loadFamily('v1');
    expect(vi.mocked(query).mock.calls.length).toBeLessThanOrEqual(3);
  });

  it('draws each connection once, oldest first, with no cards overlapping', async () => {
    const { nodes } = await loadFamily('v1');
    const edges = edgesOf(nodes, 'v1');
    expect(edges).toHaveLength(4);
    const { cards, years, cardWidth } = layoutMap(nodes, edges, 300, 40);
    expect(years.map((y) => y.label)).toEqual(['2009', '2011', '2012', '2015', 'TBA']);
    for (const a of cards) {
      expect(a.x + cardWidth).toBeLessThanOrEqual(300);
      for (const b of cards) {
        if (a === b) continue;
        expect(Math.abs(a.x - b.x) >= cardWidth || Math.abs(a.y - b.y) >= CARD_H).toBe(true);
      }
    }
  });

  it('starts with the family, adds extras on request and opens the picked title', async () => {
    const onLeave = vi.fn();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <RelationMap vnId="v1" onLeave={onLeave} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(await screen.findByRole('button', { name: 'Title v1, 2009, You are here' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.queryByRole('button', { name: /Title v4/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Fan works and crossovers (2)' }));
    expect(screen.getByRole('button', { name: /Title v4/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Title v2, 2015, Sequel/ }));
    const open = screen.getByRole('link', { name: 'Open' });
    expect(open).toHaveAttribute('href', '/v/2');
    fireEvent.click(open);
    expect(onLeave).toHaveBeenCalled();
  });
});
