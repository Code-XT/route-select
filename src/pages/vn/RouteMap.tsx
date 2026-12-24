import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { entityPath } from '../../api/ids';
import type { VnRelation } from '../../api/types';
import { relationLabel } from '../../content/labels';
import { Section } from '../../ui/Section';
import styles from './vn.module.css';

export function RouteMap({ relations }: { relations: VnRelation[] }) {
  if (relations.length === 0) return null;

  return (
    <section id="related" aria-label="Related visual novels">
      <Section kicker="ROUTE MAP" title="Related VNs" />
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
