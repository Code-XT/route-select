import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { ExtLink, VndbImage } from '../../api/types';
import { Cover } from '../../ui/Cover';
import { Textbox } from '../../ui/Textbox';
import styles from './entity.module.css';

export interface ProfileStat {
  label: string;
  value: string;
}

export interface ProfileLayoutProps {
  kicker: string;
  name: string;
  original?: string | null;
  /** Leave out for entities that never have a picture; `null` shows an empty frame. */
  image?: VndbImage | null;
  roleLine?: ReactNode;
  /** Entity id used by the "Wander from here" Free Time link. */
  wanderId?: string;
  stats?: ProfileStat[];
  /** Content in the profile column, under the stat card (traits, quotes, description). */
  children?: ReactNode;
  /** Full-width content below the header, such as linked grids. */
  after?: ReactNode;
}

export function ProfileLayout({
  kicker,
  name,
  original,
  image,
  roleLine,
  wanderId,
  stats,
  children,
  after,
}: ProfileLayoutProps) {
  const present = (stats ?? []).filter((s) => s.value !== '');
  return (
    <div className={`wrap ${styles.page}`}>
      <div className={image === undefined ? styles.plain : styles.layout}>
        {image !== undefined && (
          <Cover image={image} alt={name} ratio="3/4" full className={styles.portrait} />
        )}
        <div className={styles.profile}>
          <div className={styles.kicker}>{kicker}</div>
          {original && original !== name && <div className={styles.jp}>{original}</div>}
          <h1 className={styles.name}>{name}</h1>
          {roleLine && <div className={styles.role}>{roleLine}</div>}
          {wanderId && (
            <Link
              className={`btn small ${styles.wander}`}
              to={`/discover/free?from=${wanderId}`}
            >
              Wander from here →
            </Link>
          )}
          {present.length > 0 && (
            <div className={styles.statcard}>
              {present.map((s) => (
                <div key={s.label}>
                  <small>{s.label}</small>
                  {s.value}
                </div>
              ))}
            </div>
          )}
          {children}
        </div>
      </div>
      {after}
    </div>
  );
}

export function ExternalLinks({ links }: { links?: ExtLink[] }) {
  const safe = (links ?? []).filter((l) => /^https?:\/\//i.test(l.url));
  if (safe.length === 0) return null;
  return (
    <div className={styles.links}>
      {safe.map((l) => (
        <a
          key={`${l.url}-${l.label}`}
          className={`link ${styles.extlink}`}
          href={l.url}
          target="_blank"
          rel="noopener noreferrer nofollow"
        >
          {l.label || l.name || l.url} ↗
        </a>
      ))}
    </div>
  );
}

export function EntityLoading({ label }: { label: string }) {
  return (
    <div className={`wrap ${styles.state}`}>
      <Textbox name="Narrator">
        <p>{label}</p>
      </Textbox>
    </div>
  );
}

export function EntityError({
  title,
  message,
  onRetry,
}: {
  title: string;
  message?: string;
  onRetry: () => void;
}) {
  return (
    <div className={`wrap ${styles.state}`}>
      <Textbox name="Yuzu">
        <div role="alert">
          <p>
            {title} {message}
          </p>
          <button
            type="button"
            className="btn small"
            style={{ marginTop: 12 }}
            onClick={onRetry}
          >
            Retry
          </button>
        </div>
      </Textbox>
    </div>
  );
}

export function AliasLine({ aliases }: { aliases?: string[] }) {
  if (!aliases || aliases.length === 0) return null;
  return <>Also known as {aliases.join(', ')}</>;
}

export function SectionTitle({
  kicker,
  title,
}: {
  kicker: string;
  title: string;
}) {
  return (
    <h2 className="sec">
      <small>{kicker}</small>
      {title}
    </h2>
  );
}

export function EntityLink({
  to,
  children,
}: {
  to: string;
  children: ReactNode;
}) {
  return (
    <Link className="link" to={to}>
      {children}
    </Link>
  );
}
