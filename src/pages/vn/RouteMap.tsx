import { Fragment, lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import { entityPath } from '../../api/ids';
import type { VnRelation } from '../../api/types';
import { relationLabel } from '../../content/labels';
import { Dialog } from '../../ui/Dialog';
import { Section } from '../../ui/Section';
import styles from './vn.module.css';

const RelationMap = lazy(async () => ({ default: (await import('./RelationMap')).RelationMap }));

export function RouteMap({ vnId, relations }: { vnId: string; relations: VnRelation[] }) {
  const [open, setOpen] = useState(false);
  if (relations.length === 0) return null;

  return (
    <section id="related" aria-label="Related visual novels">
      <Section
        kicker="ROUTE MAP"
        title="Related VNs"
        action={
          <button
            type="button"
            className="btn small"
            aria-haspopup="dialog"
            onClick={() => setOpen(true)}
          >
            Open the map
          </button>
        }
      />
      <Dialog open={open} onClose={() => setOpen(false)} wide title="Route map">
        <Suspense fallback={<p className="muted">Tracing the connections…</p>}>
          <RelationMap vnId={vnId} onLeave={() => setOpen(false)} />
        </Suspense>
      </Dialog>
      <div className={styles.flow}>
        {relations.map((rel, i) => {
          const label = relationLabel(rel.relation);
          return (
            <Fragment key={`${rel.id}-${rel.relation}-${i}`}>
              {i > 0 && <div className={styles.fedge} aria-hidden="true" />}
              <Link
                className={styles.fnode}
                to={entityPath(rel.id) ?? `/v/${rel.id.replace(/^v/, '')}`}
              >
                <small>{label}</small>
                {rel.title}
              </Link>
            </Fragment>
          );
        })}
      </div>
    </section>
  );
}
