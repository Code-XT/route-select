import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import styles from './Chip.module.css';

export interface ChipProps {
  href?: string;
  spoiler?: boolean;
  score?: number | string;
  children: ReactNode;
  title?: string;
  className?: string;
}

export function Chip({ href, spoiler, score, children, title, className }: ChipProps) {
  const cls = `${styles.chip} ${spoiler ? styles.spoiler : ''} ${className ?? ''}`;
  const content = (
    <>
      {children}
      {score !== undefined && score !== '' && <b>{score}</b>}
    </>
  );
  if (href) {
    return (
      <Link className={cls} to={href} title={title} data-spoiler={spoiler ? 'true' : undefined}>
        {content}
      </Link>
    );
  }
  return (
    <span className={cls} title={title} data-spoiler={spoiler ? 'true' : undefined}>
      {content}
    </span>
  );
}
