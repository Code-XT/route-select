import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { KanaError } from '../api/kana';
import { VN_CARD } from '../api/fields';
import { getProducer, qk } from '../api/queries';
import { BBCode } from '../bbcode/Render';
import { useVisit } from '../history/useVisit';
import { NotFound } from './NotFound';
import { EntityError, EntityLoading, ExternalLinks, ProfileLayout } from './entity/ProfileLayout';
import { LinkedGrid } from './entity/LinkedGrid';
import styles from './entity/entity.module.css';

const TYPE_LABELS: Record<string, string> = {
  co: 'Company',
  in: 'Individual',
  ng: 'Amateur group',
};

export function Producer() {
  const params = useParams<{ n: string }>();
  const n = params.n ?? '';
  const id = `p${n}`;

  const { data: producer, isLoading, isError, error, refetch } = useQuery({
    queryKey: qk.producer(id),
    queryFn: () => getProducer(id),
    enabled: n.length > 0,
    staleTime: 30 * 60 * 1000,
  });

  useVisit(`/p/${n}`, producer?.name, 'producer');

  if (isLoading) return <EntityLoading label="Opening the producer file…" />;
  if ((error instanceof KanaError && error.status === 404) || (!isError && !producer)) {
    return <NotFound />;
  }
  if (isError || !producer) {
    return (
      <EntityError
        title="That producer couldn't be loaded."
        message={error instanceof Error ? error.message : ''}
        onRetry={() => void refetch()}
      />
    );
  }

  const aliases = producer.aliases ?? [];
  const roleLine = (
    <>
      {producer.type && <span>{TYPE_LABELS[producer.type] ?? producer.type}</span>}
      {producer.type && aliases.length > 0 && ' · '}
      {aliases.length > 0 && <span>Also known as {aliases.join(', ')}</span>}
    </>
  );

  return (
    <ProfileLayout
      kicker="PRODUCER"
      name={producer.name}
      original={producer.original}
      roleLine={roleLine}
      wanderId={producer.id}
      after={
        <section className={styles.section} aria-label="Developed visual novels">
          <h2 className="sec">
            <small>WORKS</small>
            Visual novels developed
          </h2>
          <LinkedGrid
            endpoint="vn"
            filters={['developer', '=', ['id', '=', producer.id]]}
            fields={VN_CARD}
            sortOptions={[
              { label: 'Rating', sort: 'rating', reverse: true },
              { label: 'Votes', sort: 'votecount', reverse: true },
              { label: 'Newest', sort: 'released', reverse: true },
              { label: 'Title', sort: 'title', reverse: false },
            ]}
          />
        </section>
      }
    >
      {producer.description && (
        <div className={styles.desc}>
          <BBCode source={producer.description} />
        </div>
      )}
      <ExternalLinks links={producer.extlinks} />
    </ProfileLayout>
  );
}
