import { Link } from 'react-router-dom';
import { entityPath } from '../api/ids';
import type { Vn } from '../api/types';
import { lengthLabel, ratingText, yearOf } from '../content/format';
import { useListEdit } from '../list/editContext';
import { Cover } from './Cover';
import styles from './VnCard.module.css';

export interface VnCardProps {
  vn: Pick<
    Vn,
    'id' | 'title' | 'alttitle' | 'image' | 'rating' | 'length' | 'length_minutes' | 'released'
  >;
  badge?: string;
}

export function VnCard({ vn, badge }: VnCardProps) {
  const to = entityPath(vn.id) ?? `/v/${vn.id.replace(/^v/, '')}`;
  const { canEdit, openEdit } = useListEdit();
  const meta = [
    vn.rating != null ? `★ ${ratingText(vn.rating)}` : null,
    lengthLabel(vn.length, vn.length_minutes) || null,
    yearOf(vn.released) || null,
  ].filter(Boolean) as string[];

  return (
    <div className={styles.wrap}>
      <Link className={styles.card} to={to}>
        <div className={styles.coverWrap}>
          <Cover image={vn.image} alt={vn.title} ratio="3/4" />
          {badge && <span className={styles.badge}>{badge}</span>}
        </div>
        <h4 className={styles.title}>{vn.title}</h4>
        <div className={styles.meta}>{meta.join(' · ')}</div>
      </Link>
      {canEdit && (
        <button
          type="button"
          className={styles.edit}
          aria-label={`Edit list entry for ${vn.title}`}
          title="Edit list entry"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            openEdit({ id: vn.id, title: vn.title });
          }}
        >
          ✎
        </button>
      )}
    </div>
  );
}
