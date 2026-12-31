import { useMemo, useState } from 'react';
import { entityPath } from '../../api/ids';
import type { Vn } from '../../api/types';
import { byRelevance, isSpoiler, visibleBySpoiler } from '../../content/spoilers';
import { useSettings } from '../../settings/settings';
import { Chip } from '../../ui/Chip';
import { Section } from '../../ui/Section';
import styles from './vn.module.css';

const COLLAPSED_COUNT = 12;

export function Tags({ vn }: { vn: Vn }) {
  const [settings] = useSettings();
  const [expanded, setExpanded] = useState(false);
  const level = settings.spoilerLevel;

  const tags = useMemo(() => visibleBySpoiler(vn.tags ?? [], level).sort(byRelevance), [vn.tags, level]);

  if (tags.length === 0) return null;

  const shown = expanded ? tags : tags.slice(0, COLLAPSED_COUNT);
  const hiddenCount = tags.length - shown.length;

  return (
    <section id="tags" aria-label="Tags">
      <Section kicker="TAGS" title="What it's made of" />
      <div className="chips">
        {shown.map((tag) => {
          const blurred = isSpoiler(tag, level);
          return (
            <Chip
              key={tag.id}
              href={entityPath(tag.id) ?? `/g/${tag.id.replace(/^g/, '')}`}
              spoiler={blurred}
              score={tag.rating.toFixed(1)}
              title={
                blurred
                  ? 'Spoiler — hover or tap to reveal'
                  : (tag.category ?? tag.name)
              }
            >
              {tag.name}
            </Chip>
          );
        })}
        {tags.length > COLLAPSED_COUNT && (
          <button
            type="button"
            className={`chip ${styles.moreChip}`}
            onClick={() => setExpanded((e) => !e)}
          >
            {expanded ? '− show fewer' : `+ ${hiddenCount} more`}
          </button>
        )}
      </div>
    </section>
  );
}
