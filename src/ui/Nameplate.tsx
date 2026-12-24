import type { ReactNode } from 'react';
import styles from './Nameplate.module.css';

export function Nameplate({
  children,
  tone = 'peach',
}: {
  children: ReactNode;
  tone?: 'peach' | 'mist';
}) {
  return (
    <span className={`${styles.nameplate} ${tone === 'mist' ? styles.mist : ''}`}>
      {children}
    </span>
  );
}
