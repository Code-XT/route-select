import styles from './CardSkeletons.module.css';

/** Empty cards the size of real ones, so a shelf doesn't jump when it fills. */
export function CardSkeletons({ label, count = 7 }: { label: string; count?: number }) {
  return (
    <div className={styles.row} role="status">
      <span className="sr-only">{label}</span>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={styles.card} aria-hidden="true">
          <div />
          <i />
          <i />
        </div>
      ))}
    </div>
  );
}
