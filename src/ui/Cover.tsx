import { useEffect, useState } from 'react';
import type { VndbImage } from '../api/types';
import { imagePolicy } from '../content/imagePolicy';
import { useSettings } from '../settings/settings';
import { SafeImage } from './SafeImage';
import { Veil } from './Veil';
import styles from './Cover.module.css';

export interface CoverProps {
  image: Partial<VndbImage> | null | undefined;
  alt: string;
  ratio?: '3/4' | '16/9';
  tilt?: boolean;
  className?: string;
  revealLabel?: string;
  /** Load the original file. Cards leave this off and use VNDB's small thumbnail. */
  full?: boolean;
}

function hasUrl(image: CoverProps['image']): image is Partial<VndbImage> & { url: string } {
  return Boolean(image && typeof image.url === 'string' && image.url);
}

export function Cover({
  image,
  alt,
  ratio = '3/4',
  tilt,
  className,
  revealLabel = 'tap to reveal',
  full,
}: CoverProps) {
  const [settings] = useSettings();
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    setRevealed(false);
  }, [image?.url]);

  const usable = hasUrl(image) && image.url
    ? {
        url: (!full && image.thumbnail) || image.url,
        sexual: image.sexual ?? 0,
        violence: image.violence ?? 0,
      }
    : null;
  const policy = imagePolicy(usable, settings);
  const ratioStyle = { aspectRatio: ratio.replace('/', ' / ') };

  let content;
  if (!usable) {
    content = <div className={styles.empty} aria-label={alt} role="img" />;
  } else if (policy === 'show') {
    content = (
      <SafeImage
        className={styles.media}
        src={usable.url}
        alt={alt}
        // The big cover at the top of a page is what the reader is waiting for.
        {...(full
          ? {
              loading: 'eager',
              fetchPriority: 'high',
              // Usually already here from the card that was clicked.
              style: image?.thumbnail
                ? { background: `center / cover url(${JSON.stringify(image.thumbnail)})` }
                : undefined,
            }
          : {})}
      />
    );
  } else if (policy === 'blur') {
    content = (
      <>
        {revealed ? (
          <SafeImage className={styles.media} src={usable.url} alt={alt} />
        ) : (
          <SafeImage
            className={`${styles.media} ${styles.blurred}`}
            src={usable.url}
            alt={alt}
           
            data-blurred="true"
          />
        )}
        {!revealed && (
          <Veil
            label={revealLabel}
            sub="rated suggestive"
            ariaLabel={`Reveal image: ${alt}`}
            onClick={() => setRevealed(true)}
          />
        )}
      </>
    );
  } else {
    content = (
      <>
        <div className={styles.media} role="img" aria-label={`${alt} (hidden by content filter)`} />
        <Veil tone="locked" label="image veiled" sub="hidden by your content filter" />
      </>
    );
  }

  return (
    <div className={`${styles.cover} ${tilt ? styles.tilt : ''} ${className ?? ''}`} style={ratioStyle}>
      {content}
    </div>
  );
}
