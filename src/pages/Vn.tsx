import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getVn, qk } from '../api/queries';
import { useList } from '../list/useList';
import { useSession } from '../session/SessionProvider';
import { recordVisit } from '../history/history';
import { Dialog } from '../ui/Dialog';
import { Textbox } from '../ui/Textbox';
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
  const [editOpen, setEditOpen] = useState(false);

  const session = useSession();
  const list = useList();
  const signedIn = session.status === 'ready' && session.canRead;

  const { data: vn, isLoading, isError, error, refetch } = useQuery({
    queryKey: qk.vn(id),
    queryFn: () => getVn(id),
    enabled: n.length > 0,
    staleTime: 30 * 60 * 1000,
  });

  useEffect(() => {
    if (!vn) return;
    recordVisit({ path: `/v/${n}`, title: vn.title, kind: 'vn' });
  }, [vn, n]);

  if (isLoading) {
    return (
      <div className={`wrap ${styles.state}`}>
        <Textbox name="Narrator">
          <p>Loading this visual novel…</p>
        </Textbox>
      </div>
    );
  }

  if (isError || !vn) {
    return (
      <div className={`wrap ${styles.state}`}>
        <div className="error-box" role="alert">
          <p>
            That visual novel couldn&apos;t be found.{' '}
            {error instanceof Error ? error.message : ''}
          </p>
          <button type="button" className="btn small" onClick={() => void refetch()}>
            Try again
          </button>
        </div>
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
        entry={entry}
        signedIn={signedIn}
        canWrite={session.canWrite}
        hasGallery={screenshots.length > 0}
        hasRelations={relations.length > 0}
        onEdit={() => setEditOpen(true)}
      />

      <div className="wrap">
        <Story vn={vn} />
        <Tags vn={vn} />
        <CharacterSelect vnId={vn.id} />
        <Gallery screenshots={screenshots} />
        <RouteMap relations={relations} />
        <Releases vnId={vn.id} />
        <StaffList vn={vn} />
        <Quotes vnId={vn.id} />
      </div>

      <Dialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        nameplate="List editor"
        title={vn.title}
        footer={
          <button type="button" className="btn small" onClick={() => setEditOpen(false)}>
            Close
          </button>
        }
      >
        <p>
          Editing your list entry from here is still being written. For now, adjust this one on
          VNDB directly.
        </p>
      </Dialog>
    </article>
  );
}
