import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { KanaError } from '../api/kana';
import { CHAR_CARD, VN_CARD } from '../api/fields';
import { getStaff, qk } from '../api/queries';
import { BBCode } from '../bbcode/Render';
import { languageName } from '../content/labels';
import { useVisit } from '../history/useVisit';
import { NotFound } from './NotFound';
import { EntityError, EntityLoading, ExternalLinks, ProfileLayout } from './entity/ProfileLayout';
import { LinkedGrid } from './entity/LinkedGrid';
import styles from './entity/entity.module.css';

export function Staff() {
  const params = useParams<{ n: string }>();
  const n = params.n ?? '';
  const id = `s${n}`;

  const { data: staff, isLoading, isError, error, refetch } = useQuery({
    queryKey: qk.staff(id),
    queryFn: () => getStaff(id),
    enabled: n.length > 0,
    staleTime: 30 * 60 * 1000,
  });

  useVisit(`/s/${n}`, staff?.name, 'staff');

  if (isLoading) return <EntityLoading label="Opening the staff file…" />;
  if ((error instanceof KanaError && error.status === 404) || (!isError && !staff)) {
    return <NotFound />;
  }
  if (isError || !staff) {
    return (
      <EntityError
        title="That staff member couldn't be loaded."
        message={error instanceof Error ? error.message : ''}
        onRetry={() => void refetch()}
      />
    );
  }

  const aliasNames = (staff.aliases ?? [])
    .filter((a) => a.name && a.name !== staff.name)
    .map((a) => a.name);

  const roleLine = (
    <>
      {staff.lang && <span>{languageName(staff.lang)}</span>}
      {staff.lang && aliasNames.length > 0 && ' · '}
      {aliasNames.length > 0 && <span>Also known as {aliasNames.join(', ')}</span>}
    </>
  );

  return (
    <ProfileLayout
      kicker="STAFF"
      name={staff.name}
      original={staff.original}
      roleLine={roleLine}
      wanderId={staff.id}
      after={
        <>
          <section className={styles.section} aria-label="Visual novels">
            <h2 className="sec">
              <small>CREDITS</small>
              Visual novels
            </h2>
            <LinkedGrid
              endpoint="vn"
              filters={['staff', '=', ['id', '=', staff.id]]}
              fields={VN_CARD}
              sortOptions={[
                { label: 'Rating', sort: 'rating', reverse: true },
                { label: 'Votes', sort: 'votecount', reverse: true },
                { label: 'Newest', sort: 'released', reverse: true },
                { label: 'Title', sort: 'title', reverse: false },
              ]}
            />
          </section>
          <section className={styles.section} aria-label="Voiced characters">
            <h2 className="sec">
              <small>VOICE ROLES</small>
              Characters voiced
            </h2>
            <LinkedGrid
              endpoint="character"
              filters={['seiyuu', '=', ['id', '=', staff.id]]}
              fields={CHAR_CARD}
              sortOptions={[{ label: 'Name', sort: 'name', reverse: false }]}
            />
          </section>
        </>
      }
    >
      {staff.description && (
        <div className={styles.desc}>
          <BBCode source={staff.description} />
        </div>
      )}
      <ExternalLinks links={staff.extlinks} />
    </ProfileLayout>
  );
}
