import styles from './Veil.module.css';

export interface VeilProps {
  label?: string;
  sub?: string;
  onClick?: () => void;
  tone?: 'blur' | 'locked';
}

export function Veil({ label = 'tap to reveal', sub, onClick, tone = 'blur' }: VeilProps) {
  const cls = `${styles.veil} ${tone === 'locked' ? styles.locked : ''}`;
  const content = (
    <>
      {sub && <span className={styles.sub}>{sub}</span>}
      <span>{label}</span>
    </>
  );
  if (onClick) {
    return (
      <button type="button" className={cls} onClick={onClick}>
        {content}
      </button>
    );
  }
  return <div className={cls}>{content}</div>;
}
