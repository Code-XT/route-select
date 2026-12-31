import { useState } from 'react';
import { entityPath } from '../../api/ids';
import type { Vn } from '../../api/types';
import { staffRoleLabel } from '../../content/labels';
import { Chip } from '../../ui/Chip';
import { Section } from '../../ui/Section';
import styles from './vn.module.css';

const COLLAPSED_COUNT = 12;

/** VNDB lists staff by name; readers look for the writer and artist first. */
const ROLE_ORDER = ['scenario', 'director', 'chardesign', 'chara', 'art', 'music', 'songs'];

function roleRank(role: string): number {
  const i = ROLE_ORDER.indexOf(role);
  return i < 0 ? ROLE_ORDER.length : i;
}

interface Credit {
  key: string;
  id: string;
  label: string;
  title?: string;
}

export function StaffList({ vn }: { vn: Vn }) {
  const [expanded, setExpanded] = useState(false);
  const credits: Credit[] = [
    ...[...(vn.staff ?? [])].sort((a, b) => roleRank(a.role) - roleRank(b.role)).map((s) => ({
      key: `s-${s.id}-${s.role}`,
      id: s.id,
      label: `${s.name} · ${staffRoleLabel(s.role)}`,
      title: s.note ?? undefined,
    })),
    ...(vn.va ?? []).map((v) => ({
      key: `v-${v.staff.id}-${v.character.id}`,
      id: v.staff.id,
      label: `${v.staff.name} · ${v.character.name}`,
      title: v.note ?? undefined,
    })),
  ];

  if (credits.length === 0) return null;

  const shown = expanded ? credits : credits.slice(0, COLLAPSED_COUNT);
  const hidden = credits.length - shown.length;

  return (
    <section id="staff" aria-label="Staff">
      <Section kicker="STAFF" title="Made by" />
      <div className="chips">
        {shown.map((c) => (
          <Chip key={c.key} href={entityPath(c.id) ?? undefined} title={c.title}>
            {c.label}
          </Chip>
        ))}
        {credits.length > COLLAPSED_COUNT && (
          <button
            type="button"
            className={`chip ${styles.moreChip}`}
            onClick={() => setExpanded((e) => !e)}
          >
            {expanded ? '− show fewer' : `+ ${hidden} more`}
          </button>
        )}
      </div>
    </section>
  );
}
