import { useState } from 'react';
import type { VndbImage } from '../../api/types';
import { imagePolicy } from '../../content/imagePolicy';
import { useSettings } from '../../settings/settings';
import { Dialog } from '../../ui/Dialog';
import { Section } from '../../ui/Section';
import { Veil } from '../../ui/Veil';
import styles from './vn.module.css';

function Shot({
  shot,
  index,
  onOpen,
}: {
  shot: VndbImage;
  index: number;
  onOpen: (index: number) => void;
}) {
  const [settings] = useSettings();
  const [revealed, setRevealed] = useState(false);
  const policy = imagePolicy(shot, settings);

  if (policy === 'hide') {
    return (
      <div className={styles.galItem} data-policy="hide">
        <Veil tone="locked" label="image veiled" sub="hidden by your content filter" />
      </div>
    );
  }

  if (policy === 'blur' && !revealed) {
    return (
      <div className={styles.galItem} data-policy="blur">
        <img
          className={`${styles.galImg} ${styles.blurred}`}
          src={shot.thumbnail ?? shot.url}
          alt=""
          loading="lazy"
          data-blurred="true"
        />
        <Veil label="tap to reveal" sub="rated suggestive" onClick={() => setRevealed(true)} />
      </div>
    );
  }

  return (
    <button
      type="button"
      className={`${styles.galItem} ${styles.galBtn}`}
      data-policy={policy}
      onClick={() => onOpen(index)}
      aria-label="Open screenshot"
    >
      <img
        className={styles.galImg}
        src={shot.thumbnail ?? shot.url}
        alt=""
        loading="lazy"
      />
    </button>
  );
}

export function Gallery({ screenshots }: { screenshots: VndbImage[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const [settings] = useSettings();

  if (screenshots.length === 0) return null;

  const current = open != null ? screenshots[open] : null;
  const canShow = current ? imagePolicy(current, settings) !== 'hide' : false;

  const step = (dir: 1 | -1) => {
    setOpen((idx) => {
      if (idx == null) return idx;
      return (idx + dir + screenshots.length) % screenshots.length;
    });
  };

  return (
    <section id="gallery" aria-label="Screenshots">
      <Section kicker="CG GALLERY" title="Screenshots" />
      <div className={styles.gallery}>
        {screenshots.map((shot, i) => (
          <Shot key={shot.id} shot={shot} index={i} onOpen={setOpen} />
        ))}
      </div>

      <Dialog
        open={current != null}
        onClose={() => setOpen(null)}
        wide
        title={open != null ? `Screenshot ${open + 1} of ${screenshots.length}` : undefined}
        footer={
          screenshots.length > 1 ? (
            <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between', width: '100%' }}>
              <button type="button" className="btn small" onClick={() => step(-1)}>
                ← Previous
              </button>
              <button type="button" className="btn small" onClick={() => step(1)}>
                Next →
              </button>
            </div>
          ) : undefined
        }
      >
        {current && canShow && (
          <img className={styles.lightboxImg} src={current.url} alt="" />
        )}
      </Dialog>
    </section>
  );
}
