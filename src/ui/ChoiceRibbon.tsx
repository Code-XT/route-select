import { useEffect } from 'react';
import styles from './ChoiceRibbon.module.css';

export interface ChoiceRibbonProps<T extends { label: string; key: string }> {
  choices: T[];
  onPick: (choice: T, index: number) => void;
  disabled?: boolean;
}

export function ChoiceRibbon<T extends { label: string; key: string }>({
  choices,
  onPick,
  disabled,
}: ChoiceRibbonProps<T>) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (disabled || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      const n = Number(e.key);
      if (!Number.isInteger(n) || n < 1 || n > Math.min(9, choices.length)) return;
      e.preventDefault();
      onPick(choices[n - 1], n - 1);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [choices, disabled, onPick]);

  return (
    <div className={styles.ribbon} role="group" aria-label="Choices">
      {choices.map((choice, i) => (
        <button
          key={choice.key}
          type="button"
          className={styles.choice}
          disabled={disabled}
          onClick={() => onPick(choice, i)}
        >
          <span className={styles.num}>{i + 1}</span>
          <span>{choice.label}</span>
        </button>
      ))}
    </div>
  );
}
