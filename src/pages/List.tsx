import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { entityPath } from '../api/ids';
import type { UlistEntry, UlistLabel } from '../api/types';
import { formatDayMonth, formatDayMonthYear, voteText } from '../content/format';
import { useVisit } from '../history/useVisit';
import { useListEdit } from '../list/editContext';
import { useList } from '../list/useList';
import { readStoredToken } from '../session/session';
import { useSession } from '../session/SessionProvider';
import { Cover } from '../ui/Cover';
import { Textbox } from '../ui/Textbox';
import { listStats } from './list/stats';
import styles from './List.module.css';

type SortKey = 'lastmod' | 'vote' | 'released' | 'length' | 'title';

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'lastmod', label: 'Last modified' },
  { value: 'vote', label: 'Your vote' },
  { value: 'released', label: 'Release date' },
  { value: 'length', label: 'Length' },
  { value: 'title', label: 'Title' },
];

const BUILTIN_LABELS: UlistLabel[] = [
  { id: 1, private: false, label: 'Playing' },
  { id: 2, private: false, label: 'Finished' },
  { id: 3, private: false, label: 'Stalled' },
  { id: 4, private: false, label: 'Dropped' },
  { id: 5, private: false, label: 'Wishlist' },
  { id: 6, private: false, label: 'Blacklist' },
];

const VOTED_LABEL: UlistLabel = { id: 7, private: false, label: 'Voted' };

function isoDate(seconds: number): string {
  try {
    return new Date(seconds * 1000).toISOString().slice(0, 10);
  } catch {
    return '';
  }
}

function sortEntries(entries: UlistEntry[], sort: SortKey): UlistEntry[] {
  const copy = [...entries];
  switch (sort) {
    case 'vote':
      copy.sort((a, b) => (b.vote ?? -1) - (a.vote ?? -1));
      break;
    case 'released':
      copy.sort((a, b) =>
        (b.vn.released ?? '').localeCompare(a.vn.released ?? ''),
      );
      break;
    case 'length':
      copy.sort(
        (a, b) =>
          (b.vn.length_minutes ?? 0) - (a.vn.length_minutes ?? 0) ||
          (b.vn.length ?? 0) - (a.vn.length ?? 0),
      );
      break;
    case 'title':
      copy.sort((a, b) => a.vn.title.localeCompare(b.vn.title));
      break;
    case 'lastmod':
    default:
      copy.sort((a, b) => b.lastmod - a.lastmod);
      break;
  }
  return copy;
}

function slotWhen(entry: UlistEntry): string {
  const primary = entry.labels.find((l) => l.id !== 7)?.label;
  const bits: string[] = [];
  if (primary) bits.push(primary);
  if (entry.started) bits.push(`started ${formatDayMonth(entry.started)}`);
  else if (entry.finished) bits.push(`finished ${formatDayMonth(entry.finished)}`);
  else if (entry.lastmod) bits.push(`edited ${formatDayMonthYear(isoDate(entry.lastmod))}`);
  return bits.join(' · ');
}

/** Slots drawn at a time, so lists of thousands stay quick. */
const PAGE_SIZE = 60;

function matches(entry: UlistEntry, needle: string): boolean {
  return [entry.vn.title, entry.vn.alttitle, entry.notes].some((text) =>
    text?.toLowerCase().includes(needle),
  );
}

export function List() {
  const params = useParams<{ label?: string }>();
  const session = useSession();
  const list = useList();
  const { openEdit } = useListEdit();
  const [sort, setSort] = useState<SortKey>('lastmod');
  const [find, setFind] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);

  const rawLabel = params.label;
  const activeId =
    rawLabel != null && /^\d+$/.test(rawLabel) ? Number(rawLabel) : null;

  const ready = session.status === 'ready' && session.canRead;
  const userId = session.user?.id ?? '';
  const uid = userId ? (userId.startsWith('u') ? userId : `u${userId}`) : '';

  const entries = list.entries;
  const stats = useMemo(() => listStats(entries), [entries]);

  const labels = list.labels;
  const apiLabels = useMemo(() => labels ?? [], [labels]);
  const apiById = useMemo(() => new Map(apiLabels.map((l) => [l.id, l])), [apiLabels]);
  const builtins = useMemo(
    () => BUILTIN_LABELS.map((b) => apiById.get(b.id) ?? b),
    [apiById],
  );
  const voted = apiById.get(7) ?? VOTED_LABEL;
  const customs = useMemo(
    () =>
      apiLabels
        .filter((l) => l.id !== 0 && l.id !== 7 && l.id > 6)
        .sort((a, b) => a.id - b.id),
    [apiLabels],
  );

  const countFor = (label: UlistLabel): number => {
    if (typeof label.count === 'number') return label.count;
    if (label.id === 7) return entries.filter((e) => e.vote != null).length;
    return entries.filter((e) => e.labels.some((l) => l.id === label.id)).length;
  };

  const visible = useMemo(() => {
    let list_ = entries;
    if (activeId === 7) list_ = entries.filter((e) => e.vote != null);
    else if (activeId != null) {
      list_ = entries.filter((e) => e.labels.some((l) => l.id === activeId));
    }
    const needle = find.trim().toLowerCase();
    if (needle) list_ = list_.filter((e) => matches(e, needle));
    return sortEntries(list_, sort);
  }, [entries, activeId, sort, find]);

  useEffect(() => setLimit(PAGE_SIZE), [activeId, sort, find]);

  const activeLabelName = useMemo(() => {
    if (activeId == null) return 'All';
    if (activeId === 7) return voted.label;
    return (
      [...builtins, ...customs].find((l) => l.id === activeId)?.label ??
      `Label ${activeId}`
    );
  }, [activeId, builtins, customs, voted.label]);

  const visitPath =
    activeId == null ? '/list' : `/list/${activeId}`;

  useVisit(visitPath, ready ? `List: ${activeLabelName}` : null, 'list');

  if (session.status === 'checking') {
    return (
      <div className={`wrap ${styles.state}`}>
        <Textbox name="Narrator">
          <p>Checking your VNDB session…</p>
        </Textbox>
      </div>
    );
  }

  if (!ready) {
    const savedToken = readStoredToken();
    return (
      <div className={`wrap ${styles.state}`}>
        <h1 className={styles.guestTitle}>Load Game</h1>
        <Textbox name="Yuzu">
          <p>
            {session.status === 'ready'
              ? "That token can't read your list. Make one with the listread permission and connect it in Config."
              : session.unreachable
                ? "I couldn't reach VNDB to open your saves. Your token is still here, so try again in a moment."
                : "Your save file lives on VNDB. Connect your VNDB account in Config and I'll load your list for you."}
          </p>
          <p className={styles.guestAction}>
            {session.unreachable && savedToken ? (
              <button
                type="button"
                className="btn main"
                onClick={() => void session.connect(savedToken)}
              >
                Try again
              </button>
            ) : (
              <Link className="btn main" to="/config">
                Connect your VNDB account
              </Link>
            )}
          </p>
        </Textbox>
        <div className={`${styles.slots} ${styles.ghosts}`} aria-hidden="true">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className={styles.ghost}>
              <b>{String(i + 1).padStart(2, '0')}</b>
              <span>No data</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={`wrap ${styles.page}`}>
      <header className={styles.top}>
        <h1>
          <small>LOAD GAME · {session.user?.username ?? 'your-vndb-name'}</small>
          Your saves
        </h1>
        <div className={styles.stats}>
          <div>
            <b>{stats.total.toLocaleString('en-US')}</b>VNs
          </div>
          <div>
            <b>{stats.finished.toLocaleString('en-US')}</b>finished
          </div>
          <div>
            <b>~{stats.hours.toLocaleString('en-US')} h</b>est. reading
          </div>
          <div>
            <b>{stats.avgVote != null ? stats.avgVote.toFixed(1) : '—'}</b>your avg vote
          </div>
        </div>
      </header>

      <nav className={styles.pages} aria-label="List labels">
        <Link
          to="/list"
          className={`${styles.pg} ${activeId == null ? styles.on : ''}`}
          aria-current={activeId == null ? 'page' : undefined}
        >
          All<b>{stats.total}</b>
        </Link>
        {builtins.map((label) => (
          <Link
            key={label.id}
            to={`/list/${label.id}`}
            className={`${styles.pg} ${activeId === label.id ? styles.on : ''}`}
            aria-current={activeId === label.id ? 'page' : undefined}
          >
            {label.label}
            <b>{countFor(label)}</b>
          </Link>
        ))}
        <Link
          to="/list/7"
          className={`${styles.pg} ${activeId === 7 ? styles.on : ''}`}
          aria-current={activeId === 7 ? 'page' : undefined}
        >
          {voted.label}
          <b>{countFor(voted)}</b>
        </Link>
        {customs.map((label) => (
          <Link
            key={label.id}
            to={`/list/${label.id}`}
            className={`${styles.pg} ${styles.pgCustom} ${activeId === label.id ? styles.on : ''}`}
            aria-current={activeId === label.id ? 'page' : undefined}
          >
            ★ {label.label}
            <b>{countFor(label)}</b>
          </Link>
        ))}
        {uid && /^u\d+$/.test(uid) && (
          <a
            className={styles.newLabel}
            href={`https://vndb.org/${uid}/ulist`}
            target="_blank"
            rel="noopener noreferrer"
          >
            + new label
          </a>
        )}
      </nav>

      <div className={styles.toolbar}>
        <input
          type="search"
          data-search-input
          className={styles.find}
          aria-label="Find in your list"
          placeholder="Find a title or note"
          value={find}
          onChange={(e) => setFind(e.target.value)}
        />
        <label htmlFor="list-sort">Sort</label>
        <select
          id="list-sort"
          className={styles.sortSelect}
          aria-label="Sort list"
          value={sort}
          onChange={(e) => setSort(e.target.value as SortKey)}
        >
          {SORT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <span>
          {visible.length} {visible.length === 1 ? 'entry' : 'entries'}
        </span>
      </div>

      {list.isLoading ? (
        <p className="muted" style={{ fontSize: 13 }}>
          Loading your save file from VNDB…
        </p>
      ) : visible.length === 0 ? (
        <Textbox name="Yuzu" className={styles.empty}>
          <p>
            {entries.length === 0
              ? 'Your list is empty. Find something on Search and add it to a label.'
              : find.trim()
                ? `Nothing in ${activeLabelName} matches “${find.trim()}”.`
                : `Nothing filed under ${activeLabelName}. The slot is empty.`}
          </p>
        </Textbox>
      ) : (
        <div className={styles.slots}>
          {visible.slice(0, limit).map((entry, index) => {
            const primaryId = entry.labels.find((l) => l.id !== 7)?.id;
            const shownLabels = entry.labels.filter((l) => l.id !== 7);
            const vnPath =
              entityPath(entry.id) ?? `/v/${entry.id.replace(/^v/, '')}`;
            return (
              <article key={entry.id} className={styles.slot}>
                <Link
                  to={vnPath}
                  className={styles.coverLink}
                  aria-label={`Open ${entry.vn.title} page`}
                >
                  <Cover
                    image={entry.vn.image}
                    alt=""
                    ratio="16/9"
                    className={styles.cover}
                  />
                </Link>
                <div className={styles.slotBody}>
                  <h5>
                    <Link to={vnPath} className={styles.titleLink}>
                      {entry.vn.title}
                    </Link>
                  </h5>
                  <div className={styles.when}>{slotWhen(entry)}</div>
                  {shownLabels.length > 0 && (
                    <div className={styles.labs}>
                      {shownLabels.map((l) => (
                        <span
                          key={l.id}
                          className={l.id === primaryId ? styles.labPrimary : ''}
                        >
                          {l.label}
                        </span>
                      ))}
                    </div>
                  )}
                  {entry.notes && <div className={styles.note}>{entry.notes}</div>}
                  <button
                    type="button"
                    className={`btn small ${styles.editBtn}`}
                    aria-label={`Edit entry for ${entry.vn.title}`}
                    onClick={() =>
                      openEdit({ id: entry.id, title: entry.vn.title })
                    }
                  >
                    ✎ Edit
                  </button>
                </div>
                <span className={styles.no}>
                  {String(index + 1).padStart(2, '0')}
                </span>
                {entry.vote != null && (
                  <span className={styles.vote}>{voteText(entry.vote)}</span>
                )}
              </article>
            );
          })}
        </div>
      )}

      {visible.length > limit && (
        <button type="button" className={`btn ${styles.more}`} onClick={() => setLimit((n) => n + PAGE_SIZE)}>
          Show {Math.min(PAGE_SIZE, visible.length - limit)} more of {visible.length - limit}
        </button>
      )}

      <p className={styles.footNote}>
        Every change goes straight to VNDB with your token. Labels are added or
        removed one at a time, so notes and dates are never wiped.
      </p>
    </div>
  );
}
