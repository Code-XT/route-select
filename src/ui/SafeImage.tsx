import { useEffect, useState, type ImgHTMLAttributes } from 'react';

const RETRY_MS = 1200;

/**
 * An `<img>` for VNDB's image server, which refuses connections when a page
 * asks for many files at once. It tries once more after a pause, then shows
 * the alt text on the frame instead of the browser's broken-image icon.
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
    if (!failed || tries > 0) return;
    const id = window.setTimeout(() => {
      setTries(1);
      setFailed(false);
    }, RETRY_MS);
    return () => window.clearTimeout(id);
  }, [failed, tries]);

  if (failed) {
    return (
      <span className="img-fallback" role={alt ? 'img' : undefined} aria-label={alt || undefined}>
        {tries > 0 ? alt : ''}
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
