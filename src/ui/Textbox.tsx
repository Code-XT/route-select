import type { ReactNode } from 'react';
import { Nameplate } from './Nameplate';
import styles from './Textbox.module.css';

export interface TextboxProps {
  name?: ReactNode;
  nameTone?: 'peach' | 'mist';
  children: ReactNode;
  caret?: boolean;
  className?: string;
}

export function Textbox({ name, nameTone = 'peach', children, caret, className }: TextboxProps) {
  return (
    <div className={`${styles.textbox} ${className ?? ''}`}>
      {name != null && <Nameplate tone={nameTone}>{name}</Nameplate>}
      <div className={styles.body}>
        {children}
        {caret && (
          <span className={styles.caret} aria-hidden="true">
            ▼
          </span>
        )}
      </div>
    </div>
  );
}
