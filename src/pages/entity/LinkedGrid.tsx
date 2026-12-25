import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useInfiniteQuery } from '@tanstack/react-query';
import { entityPath } from '../../api/ids';
import { qk, query } from '../../api/queries';
import type { Character, Filter, Vn } from '../../api/types';
import { Cover } from '../../ui/Cover';
import { VnCard } from '../../ui/VnCard';
import styles from './entity.module.css';

export interface LinkedSortOption {
  label: string;
  sort: string;
  reverse?: boolean;
}

export interface LinkedGridProps {
  endpoint: 'vn' | 'character';
  filters: Filter;
  fields: string;
  sortOptions: LinkedSortOption[];
}

const PAGE_SIZE = 12;

function Item({
  endpoint,
  item,
}: {
  endpoint: 'vn' | 'character';
  item: Vn | Character;
}) {
  if (endpoint === 'vn') {
    return <VnCard vn={item as Vn} />;
  }
  const c = item as Character;
  const to = entityPath(c.id) ?? `/c/${c.id.replace(/^c/, '')}`;
  return (
    <Link className={styles.charCard} to={to}>
      <Cover image={c.image} alt={c.name} ratio="3/4" className={styles.charCover} />
      <h4>{c.name}</h4>
      {c.original && <p>{c.original}</p>}
    </Link>
  );
}

export function LinkedGrid({ endpoint, filters, fields, sortOptions }: LinkedGridProps) {
  const [sortIndex, setSortIndex] = useState(0);
  const active = sortOptions[sortIndex] ?? { label: 'Default', sort: '', reverse: undefined };

  const linked = useInfiniteQuery({
    queryKey: qk.linked(endpoint, filters, {
      sort: active.sort,
      reverse: active.reverse,
    }),
    initialPageParam: 1,
    queryFn: ({ pageParam }) => {
      const body: Parameters<typeof query>[1] = {
        filters,
        fields,
        results: PAGE_SIZE,
        page: pageParam,
      };
      if (active.sort) body.sort = active.sort;
      if (active.reverse !== undefined) body.reverse = active.reverse;
      return query<Vn | Character>(endpoint, body);
    },
    getNextPageParam: (last, all) => (last.more ? all.length + 1 : undefined),
  });

  const items = linked.data?.pages.flatMap((p) => p.results) ?? [];

  return (
    <div>
      {sortOptions.length > 1 && (
        <div className={styles.toolbar} role="group" aria-label="Sort results">
          <span className={styles.toolbarLabel}>Sort</span>
          {sortOptions.map((opt, i) => (
            <button
              key={`${opt.sort}-${opt.reverse ? 'desc' : 'asc'}-${opt.label}`}
              type="button"
              className={`tg ${i === sortIndex ? 'on' : ''}`}
              aria-pressed={i === sortIndex}
              onClick={() => setSortIndex(i)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}

      {linked.isLoading ? (
        <p className="muted" style={{ fontSize: 13 }}>
          Opening the list…
        </p>
      ) : linked.isError ? (
        <div className="error-box" role="alert">
          <p>
            That list wouldn&apos;t load.{' '}
            {linked.error instanceof Error ? linked.error.message : ''}
          </p>
          <button type="button" className="btn small" onClick={() => void linked.refetch()}>
            Retry
          </button>
        </div>
      ) : items.length === 0 ? (
        <p className="muted" style={{ fontSize: 13 }}>
          Nothing linked here yet.
        </p>
      ) : (
        <>
          <div className={endpoint === 'vn' ? 'grid-cards' : styles.charGrid}>
            {items.map((item) => (
              <Item key={item.id} endpoint={endpoint} item={item} />
            ))}
          </div>
          {linked.hasNextPage && (
            <div className={styles.loadMore}>
              <button
                type="button"
                className="btn"
                onClick={() => void linked.fetchNextPage()}
                disabled={linked.isFetchingNextPage}
              >
                {linked.isFetchingNextPage ? 'Loading more…' : 'Load more'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
