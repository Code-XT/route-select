import type { ReactNode } from 'react';

/** The tip page, such as https://ko-fi.com/name. Nothing is shown while it's empty. */
export const TIP_URL = '';

/** A plain link: no widget or script, so nothing loads until it's clicked. */
export function TipLink({
  before,
  children,
  className,
  url = TIP_URL,
}: {
  before?: ReactNode;
  children: ReactNode;
  className?: string;
  url?: string;
}) {
  if (!url.startsWith('https://')) return null;
  return (
    <p className={className}>
      {before}{' '}
      <a className="link" href={url} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    </p>
  );
}
