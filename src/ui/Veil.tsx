import styles from './Veil.module.css';

export interface VeilProps {
  label?: string;
  sub?: string;
  ariaLabel?: string;
  onClick?: () => void;
  tone?: 'blur' | 'locked';
}

export function Veil({
  label = 'tap to reveal',
  sub,
  ariaLabel,
  onClick,
  tone = 'blur',
}: VeilProps) {
  const cls = `${styles.veil} ${tone === 'locked' ? styles.locked : ''}`;
  const content = (
    <>
      {sub && <span className={styles.sub}>{sub}</span>}
      <span>{label}</span>
    </>
  );
  if (onClick) {
    return (
      <button type="button" className={cls} onClick={onClick} aria-label={ariaLabel}>
        {content}
      </button>
    );
  }
  return <div className={cls}>{content}</div>;
}
