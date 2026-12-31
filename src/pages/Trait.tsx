import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { KanaError } from '../api/kana';
import { CHAR_CARD } from '../api/fields';
import { getTrait, qk } from '../api/queries';
import { BBCode } from '../bbcode/Render';
import { useVisit } from '../history/useVisit';
import { useSettings } from '../settings/settings';
import { NotFound } from './NotFound';
import { EntityError, EntityLoading, ProfileLayout } from './entity/ProfileLayout';
import { LinkedGrid } from './entity/LinkedGrid';
import styles from './entity/entity.module.css';

export function Trait() {
  const params = useParams<{ n: string }>();
  const n = params.n ?? '';
  const id = `i${n}`;
  const [settings] = useSettings();

  const { data: trait, isLoading, isError, error, refetch } = useQuery({
    queryKey: qk.trait(id),
    queryFn: () => getTrait(id),
    enabled: n.length > 0,
    staleTime: 30 * 60 * 1000,
  });

  useVisit(`/i/${n}`, trait?.name, 'trait');

  if (isLoading) return <EntityLoading label="Opening the trait file…" />;
  if ((error instanceof KanaError && error.status === 404) || (!isError && !trait)) {
    return <NotFound />;
  }
  if (isError || !trait) {
    return (
      <EntityError
        title="That trait couldn't be loaded."
        message={error instanceof Error ? error.message : ''}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <ProfileLayout
      kicker="TRAIT"
      name={trait.name}
      roleLine={
        <>
          {trait.group_name && <span>{trait.group_name}</span>}
          {trait.group_name && trait.aliases && trait.aliases.length > 0 && ' · '}
          {trait.aliases && trait.aliases.length > 0 && (
            <span>Also known as {trait.aliases.join(', ')}</span>
          )}
        </>
      }
      wanderId={trait.id}
      stats={[
        { label: 'GROUP', value: trait.group_name ?? '' },
        {
          label: 'CHARACTERS',
          value: trait.char_count != null ? String(trait.char_count) : '',
        },
      ]}
      after={
        <section className={styles.section} aria-label="Characters with this trait">
          <h2 className="sec">
            <small>TRAIT</small>
            Every character with this trait
          </h2>
          <LinkedGrid
            endpoint="character"
            filters={['trait', '=', [trait.id, settings.spoilerLevel]]}
            fields={CHAR_CARD}
            sortOptions={[{ label: 'Name', sort: 'name', reverse: false }]}
          />
        </section>
      }
    >
      {trait.description && (
        <div className={styles.desc}>
          <BBCode source={trait.description} />
        </div>
      )}
    </ProfileLayout>
  );
}
