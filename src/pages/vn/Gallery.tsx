import { useEffect, useState } from 'react';
import type { VndbImage } from '../../api/types';
import { imagePolicy } from '../../content/imagePolicy';
import { useSettings } from '../../settings/settings';
import { Dialog } from '../../ui/Dialog';
import { Section } from '../../ui/Section';
import { SafeImage } from '../../ui/SafeImage';
import { Veil } from '../../ui/Veil';
import styles from './vn.module.css';

function Shot({
  shot,
  index,
  total,
  onOpen,
}: {
  shot: VndbImage;
  index: number;
  total: number;
  onOpen: (index: number) => void;
}) {
  const [settings] = useSettings();
  const [revealed, setRevealed] = useState(false);
  const policy = imagePolicy(shot, settings);
  const label = `Screenshot ${index + 1} of ${total}`;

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
        <SafeImage
          className={`${styles.galImg} ${styles.blurred}`}
          src={shot.thumbnail ?? shot.url}
          alt=""
          data-blurred="true"
        />
        <Veil
          label="tap to reveal"
          sub="rated suggestive"
          ariaLabel={`Reveal ${label.toLowerCase()}`}
          onClick={() => setRevealed(true)}
        />
      </div>
    );
  }

  return (
    <button
      type="button"
      className={`${styles.galItem} ${styles.galBtn}`}
      data-policy={policy}
      onClick={() => onOpen(index)}
      aria-label={`Open ${label.toLowerCase()}`}
    >
      <SafeImage
        className={styles.galImg}
        src={shot.thumbnail ?? shot.url}
        alt=""
      />
    </button>
  );
}

export function Gallery({ screenshots }: { screenshots: VndbImage[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const [lightboxRevealed, setLightboxRevealed] = useState(false);
  const [settings] = useSettings();

  const step = (dir: 1 | -1) => {
    setLightboxRevealed(false);
    setOpen((idx) => {
      if (idx == null) return idx;
      return (idx + dir + screenshots.length) % screenshots.length;
    });
  };

  useEffect(() => {
    if (open == null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setLightboxRevealed(false);
        setOpen((idx) =>
          idx == null ? idx : (idx - 1 + screenshots.length) % screenshots.length,
        );
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setLightboxRevealed(false);
        setOpen((idx) =>
          idx == null ? idx : (idx + 1) % screenshots.length,
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, screenshots.length]);

  /** Once this one is in, fetch the next and previous, so stepping feels instant. */
  const loadNeighbours = () => {
    if (open == null) return;
    for (const by of [1, -1]) {
      const near = screenshots[(open + by + screenshots.length) % screenshots.length];
      if (near.id !== screenshots[open].id && imagePolicy(near, settings) !== 'hide') {
        new Image().src = near.url;
      }
    }
  };

  if (screenshots.length === 0) return null;

  const current = open != null ? screenshots[open] : null;
  const policy = current ? imagePolicy(current, settings) : null;
  const title = open != null ? `Screenshot ${open + 1} of ${screenshots.length}` : undefined;

  const openAt = (index: number) => {
    setLightboxRevealed(false);
    setOpen(index);
  };

  return (
    <section id="gallery" aria-label="Screenshots">
      <Section kicker="CG GALLERY" title="Screenshots" />
      <div className={styles.gallery}>
        {screenshots.map((shot, i) => (
          <Shot
            key={shot.id}
            shot={shot}
            index={i}
            total={screenshots.length}
            onOpen={openAt}
          />
        ))}
      </div>

      <Dialog
        open={current != null}
        onClose={() => setOpen(null)}
        wide
        title={title}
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
        {current && policy === 'hide' && (
          <p className="muted">This screenshot is hidden by your content filter.</p>
        )}
        {current && policy !== 'hide' && (
          <div className={styles.lightboxStage}>
            <SafeImage
              key={current.id}
              className={`${styles.lightboxImg} ${
                policy === 'blur' && !lightboxRevealed ? styles.blurred : ''
              }`}
              src={current.url}
              alt={title ?? 'Screenshot'}
              loading="eager"
              width={current.dims?.[0]}
              height={current.dims?.[1]}
              // The grid's small copy stands in until the full one arrives.
              style={
                current.thumbnail
                  ? { background: `center / contain no-repeat url(${JSON.stringify(current.thumbnail)})` }
                  : undefined
              }
              onLoad={loadNeighbours}
              data-blurred={policy === 'blur' && !lightboxRevealed ? 'true' : undefined}
            />
            {policy === 'blur' && !lightboxRevealed && (
              <Veil
                label="tap to reveal"
                sub="rated suggestive"
                ariaLabel="Reveal screenshot"
                onClick={() => setLightboxRevealed(true)}
              />
            )}
          </div>
        )}
      </Dialog>
    </section>
  );
}
