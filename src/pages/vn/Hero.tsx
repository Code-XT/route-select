import { Link } from 'react-router-dom';
import { entityPath } from '../../api/ids';
import type { UlistEntry, Vn } from '../../api/types';
import { lengthLabel, ratingText, voteText, yearOf } from '../../content/format';
import { imagePolicy } from '../../content/imagePolicy';
import { useSettings } from '../../settings/settings';
import { Cover } from '../../ui/Cover';
import styles from './vn.module.css';

export interface VnHeroProps {
  vn: Vn;
  entry: UlistEntry | undefined;
  signedIn: boolean;
  canWrite: boolean;
  hasGallery: boolean;
  hasRelations: boolean;
  onEdit: () => void;
}

const LENGTH_WORDS = ['', 'very short', 'short', 'medium', 'long', 'very long'];

function scrollTo(id: string, reduceMotion: boolean) {
  const node = document.getElementById(id);
  if (!node) return;
  const osReduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!node.hasAttribute('tabindex')) node.setAttribute('tabindex', '-1');
  node.focus({ preventScroll: true });
  node.scrollIntoView({
    behavior: reduceMotion || osReduced ? 'auto' : 'smooth',
    block: 'start',
  });
}

export function VnHero({
  vn,
  entry,
  signedIn,
  canWrite,
  hasGallery,
  hasRelations,
  onEdit,
}: VnHeroProps) {
  const [settings] = useSettings();

  // Backgrounds only ever use an image that passes the "show" policy.
  const backdrop = vn.screenshots?.find((shot) => imagePolicy(shot, settings) === 'show') ?? null;

  const originalTitle =
    vn.alttitle ?? vn.titles?.find((t) => t.lang === vn.olang)?.title ?? null;
  const length = lengthLabel(vn.length, vn.length_minutes);
  const lengthWord = vn.length && vn.length >= 1 && vn.length <= 5 ? LENGTH_WORDS[vn.length] : 'length';
  const year = yearOf(vn.released);

  const mainLabel = entry
    ? (entry.labels.find((l) => l.id !== 7) ?? entry.labels[0])?.label
    : undefined;

  const menu: { id: string; label: string }[] = [
    { id: 'story', label: 'Story' },
    ...(vn.tags && vn.tags.length > 0 ? [{ id: 'tags', label: 'Tags' }] : []),
    { id: 'characters', label: 'Characters' },
    ...(hasGallery ? [{ id: 'gallery', label: 'Gallery' }] : []),
    ...(hasRelations ? [{ id: 'related', label: 'Related' }] : []),
    { id: 'releases', label: 'Releases' },
    ...(vn.staff?.length || vn.va?.length ? [{ id: 'staff', label: 'Staff' }] : []),
    { id: 'quotes', label: 'Quotes' },
  ];

  const listDisabledReason = entry
    ? null
    : !signedIn
      ? 'Connect your VNDB account in Config to add this to your list.'
      : !canWrite
        ? 'Your token can read but not edit your list.'
        : null;

  return (
    <header className={styles.hero}>
      {backdrop ? (
        <div className={styles.shot} data-hero-bg="image">
          <img src={backdrop.url} alt="" aria-hidden="true" />
        </div>
      ) : (
        <div className={`${styles.shot} ${styles.shotGradient}`} data-hero-bg="gradient" />
      )}

      <div className={styles.heroInner}>
        <Cover image={vn.image} alt={vn.title} ratio="3/4" full tilt className={styles.cover} />
        <div className={styles.titleBlock}>
          {originalTitle && originalTitle !== vn.title && (
            <div className={styles.jp}>{originalTitle}</div>
          )}
          <h1 className={styles.title}>{vn.title}</h1>
          <div className={styles.facts}>
            <div>
              <b>{ratingText(vn.rating)}</b>
              {vn.rating != null
                ? `rating${vn.votecount > 0 ? ` · ${vn.votecount.toLocaleString('en-US')} votes` : ''}`
                : 'no rating yet'}
            </div>
            {length && (
              <div>
                <b>{length}</b>
                {lengthWord}
              </div>
            )}
            {year && (
              <div>
                <b>{year}</b>
                first release
              </div>
            )}
          </div>

          {vn.developers && vn.developers.length > 0 && (
            <div className={styles.makers}>
              <span className="kicker">Developed by</span>
              {vn.developers.map((dev, i) => (
                <span key={dev.id}>
                  {i > 0 && ', '}
                  <Link
                    className="link"
                    to={entityPath(dev.id) ?? `/p/${dev.id.replace(/^p/, '')}`}
                  >
                    {dev.name}
                  </Link>
                </span>
              ))}
            </div>
          )}

          <div className={styles.pill}>
            {entry ? (
              <>
                <span>On your list</span>
                {mainLabel && <span className={styles.pillLab}>{mainLabel}</span>}
                {entry.vote != null && (
                  <span className={styles.pillStars}>★ {voteText(entry.vote)}</span>
                )}
                <button type="button" className={styles.pillAction} onClick={onEdit}>
                  Edit
                </button>
              </>
            ) : (
              <button
                type="button"
                className={styles.pillAction}
                disabled={!signedIn || !canWrite}
                title={
                  !signedIn
                    ? 'Connect your VNDB account in Config'
                    : !canWrite
                      ? 'Your token can read but not edit your list'
                      : undefined
                }
                aria-describedby={listDisabledReason ? 'vn-list-hint' : undefined}
                onClick={onEdit}
              >
                Add to list
              </button>
            )}
          </div>
          {listDisabledReason && (
            <p id="vn-list-hint" className={styles.pillHint}>
              {listDisabledReason}
            </p>
          )}
          <div className={styles.wanderRow}>
            <Link className="link" to={`/discover/free?from=${vn.id}`}>
              Wander from this VN →
            </Link>
          </div>
        </div>
      </div>

      <nav className={styles.vnmenu} aria-label="Sections">
        {menu.map((item) => (
          <a
            key={item.id}
            href={`#${item.id}`}
            onClick={(e) => {
              e.preventDefault();
              scrollTo(item.id, settings.reduceMotion);
            }}
          >
            {item.label}
          </a>
        ))}
      </nav>
    </header>
  );
}
