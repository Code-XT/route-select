import { useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { KanaError } from '../api/kana';
import { getVn, qk } from '../api/queries';
import { findVnCard } from '../prefetch';
import { useListEdit } from '../list/editContext';
import { useList } from '../list/useList';
import { useSession } from '../session/SessionProvider';
import { useVisit } from '../history/useVisit';
import { Textbox } from '../ui/Textbox';
import { NotFound } from './NotFound';
import { CharacterSelect } from './vn/CharacterSelect';
import { Gallery } from './vn/Gallery';
import { VnHero } from './vn/Hero';
import { Quotes } from './vn/Quotes';
import { Releases } from './vn/Releases';
import { RouteMap } from './vn/RouteMap';
import { StaffList } from './vn/StaffList';
import { Story } from './vn/Story';
import { Tags } from './vn/Tags';
import styles from './vn/vn.module.css';

export function Vn() {
  const params = useParams<{ n: string }>();
  const n = params.n ?? '';
  const id = `v${n}`;
  const { openEdit } = useListEdit();

  const session = useSession();
  const list = useList();
  const signedIn = session.status === 'ready' && session.canRead;

  const queryClient = useQueryClient();
  const {
    data: vn,
    isLoading,
    isError,
    isPlaceholderData: partial,
    error,
    refetch,
  } = useQuery({
    queryKey: qk.vn(id),
    queryFn: () => getVn(id),
    enabled: n.length > 0,
    staleTime: 30 * 60 * 1000,
    placeholderData: () => findVnCard(queryClient, id),
  });

  useVisit(`/v/${n}`, vn?.title, 'vn');

  if (isLoading) {
    return (
      <div className={`wrap ${styles.state}`}>
        <Textbox name="Narrator">
          <p>Loading this visual novel…</p>
        </Textbox>
      </div>
    );
  }

  if ((error instanceof KanaError && error.status === 404) || (!isError && !vn)) {
    return <NotFound />;
  }

  if (isError || !vn) {
    return (
      <div className={`wrap ${styles.state}`}>
        <Textbox name="Yuzu">
          <div role="alert">
            <p>
              That visual novel couldn&apos;t be loaded.{' '}
              {error instanceof Error ? error.message : ''}
            </p>
            <button
              type="button"
              className="btn small"
              style={{ marginTop: 12 }}
              onClick={() => void refetch()}
            >
              Retry
            </button>
          </div>
        </Textbox>
      </div>
    );
  }

  const entry = list.byVn.get(vn.id);
  const screenshots = vn.screenshots ?? [];
  const relations = vn.relations ?? [];

  return (
    <article className={styles.page}>
      <VnHero
        vn={vn}
        partial={partial}
        entry={entry}
        signedIn={signedIn}
        checking={session.status === 'checking'}
        canWrite={session.canWrite}
        hasGallery={screenshots.length > 0}
        hasRelations={relations.length > 0}
        onEdit={() => openEdit({ id: vn.id, title: vn.title })}
      />

      {partial ? (
        <div className="wrap" aria-busy="true">
          <Textbox name="Story">
            <p className="muted">Opening the story…</p>
          </Textbox>
        </div>
      ) : (
        <div className="wrap">
          <Story vn={vn} />
          <Tags vn={vn} />
          <CharacterSelect vnId={vn.id} />
          <Gallery screenshots={screenshots} />
          <RouteMap key={`m-${vn.id}`} vnId={vn.id} relations={relations} />
          <Releases key={`r-${vn.id}`} vnId={vn.id} />
          <StaffList vn={vn} />
          <Quotes key={`q-${vn.id}`} vnId={vn.id} />
        </div>
      )}

    </article>
  );
}
