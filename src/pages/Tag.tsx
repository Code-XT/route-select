import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { KanaError } from '../api/kana';
import { VN_CARD } from '../api/fields';
import { getTag, qk } from '../api/queries';
import { BBCode } from '../bbcode/Render';
import { tagCategoryLabel } from '../content/labels';
import { useVisit } from '../history/useVisit';
import { useSettings } from '../settings/settings';
import { NotFound } from './NotFound';
import { EntityError, EntityLoading, ProfileLayout } from './entity/ProfileLayout';
import { LinkedGrid } from './entity/LinkedGrid';
import styles from './entity/entity.module.css';

export function Tag() {
  const params = useParams<{ n: string }>();
  const n = params.n ?? '';
  const id = `g${n}`;
  const [settings] = useSettings();

  const { data: tag, isLoading, isError, error, refetch } = useQuery({
    queryKey: qk.tag(id),
    queryFn: () => getTag(id),
    enabled: n.length > 0,
    staleTime: 30 * 60 * 1000,
  });

  useVisit(`/g/${n}`, tag?.name, 'tag');

  if (isLoading) return <EntityLoading label="Opening the tag file…" />;
  if ((error instanceof KanaError && error.status === 404) || (!isError && !tag)) {
    return <NotFound />;
  }
  if (isError || !tag) {
    return (
      <EntityError
        title="That tag couldn't be loaded."
        message={error instanceof Error ? error.message : ''}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <ProfileLayout
      kicker="TAG"
      name={tag.name}
      roleLine={
        <>
          {tag.category && <span>{tagCategoryLabel(tag.category)}</span>}
          {tag.category && tag.aliases && tag.aliases.length > 0 && ' · '}
          {tag.aliases && tag.aliases.length > 0 && (
            <span>Also known as {tag.aliases.join(', ')}</span>
          )}
        </>
      }
      wanderId={tag.id}
      stats={[
        { label: 'VNS TAGGED', value: tag.vn_count != null ? tag.vn_count.toLocaleString('en-US') : '' },
      ]}
      after={
        <section className={styles.section} aria-label="Tagged visual novels">
          <h2 className="sec">
            <small>TAGGED</small>
            Every VN with this tag
          </h2>
          <LinkedGrid
            endpoint="vn"
            filters={['tag', '=', [tag.id, settings.spoilerLevel, 0]]}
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
      {tag.description && (
        <div className={styles.desc}>
          <BBCode source={tag.description} />
        </div>
      )}
    </ProfileLayout>
  );
}
