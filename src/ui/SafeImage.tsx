import { useEffect, useState, type ImgHTMLAttributes } from 'react';

/** Waits before each new try; the random share keeps a page's covers from retrying in step. */
const RETRY_MS = [900, 2500, 6000];

/**
 * An `<img>` for VNDB's image server, which refuses connections when a page
 * asks for many files at once. It tries a few more times, then shows the alt
 * text on the frame instead of the browser's broken-image icon.
 */
export function SafeImage({
  src,
  alt,
  className,
  ...rest
}: ImgHTMLAttributes<HTMLImageElement> & { src: string; alt: string }) {
  const [tries, setTries] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setTries(0);
    setFailed(false);
  }, [src]);

  useEffect(() => {
    if (!failed || tries >= RETRY_MS.length) return;
    const id = window.setTimeout(() => {
      setTries(tries + 1);
      setFailed(false);
    }, RETRY_MS[tries] * (0.6 + Math.random() * 0.8));
    return () => window.clearTimeout(id);
  }, [failed, tries]);

  if (failed) {
    return (
      <span className="img-fallback" role={alt ? 'img' : undefined} aria-label={alt || undefined}>
        {tries >= RETRY_MS.length ? alt : ''}
      </span>
    );
  }
  return (
    <img
      key={tries}
      loading="lazy"
      decoding="async"
      {...rest}
      className={className}
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
    />
  );
}
