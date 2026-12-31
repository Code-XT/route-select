import { Fragment, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { entityPath } from '../../api/ids';
import { getVnReleases, qk } from '../../api/queries';
import type { Release } from '../../api/types';
import { languageName, minageLabel, platformLabel } from '../../content/labels';
import { Section } from '../../ui/Section';
import {
  getLinks,
  groupOf,
  GROUPS,
  isMachine,
  languagesIn,
  preferredLanguage,
  releaseDate,
  sortForReader,
  sortPlatforms,
  verdict,
} from './releaseModel';
import { useInView } from './useInView';
import styles from './releases.module.css';

const LANG_KEY = 'rs-release-lang';
const COLLAPSED_COUNT = 4;
/** Editions stack tall on a phone, so fewer are shown at first. */
const COLLAPSED_ON_PHONE = 2;

const collapsedCount = () =>
  window.matchMedia?.('(max-width: 720px)').matches ? COLLAPSED_ON_PHONE : COLLAPSED_COUNT;

const LANGUAGES_SHOWN = 6;

function savedLanguage(): string | null {
  try {
    return window.localStorage.getItem(LANG_KEY);
  } catch {
    return null;
  }
}

function saveLanguage(lang: string): void {
  try {
    window.localStorage.setItem(LANG_KEY, lang);
  } catch {
    // The choice still holds for this page.
  }
}

function producerRole(producer: { developer?: boolean; publisher?: boolean }): string {
  if (producer.publisher && producer.developer) return 'developer, publisher';
  return producer.publisher ? 'publisher' : producer.developer ? 'developer' : '';
}

/** VNDB says "Official website" even for fan releases. */
const linkLabel = (label: string) => (label === 'Official website' ? 'Website' : label);

function Edition({ release, lang }: { release: Release; lang: string }) {
  const own = release.languages?.find((l) => l.lang === lang);
  const machine = isMachine(release, lang);
  const links = getLinks(release.extlinks);
  const producers = release.producers ?? [];
  const facts = [
    release.freeware ? 'Free' : null,
    release.minage == null ? null : minageLabel(release.minage),
    release.uncensored ? 'Uncensored' : null,
  ].filter(Boolean);

  return (
    <li className={styles.edition}>
      <div className={styles.what}>
        <h4>
          <Link to={entityPath(release.id) ?? '/search?type=release'} lang={own?.title ? lang : undefined}>
            {own?.title || release.title}
          </Link>
        </h4>
        <p className={styles.platforms}>
          {sortPlatforms(release.platforms ?? []).map(platformLabel).join(', ') || 'Platform not listed'}
        </p>
        {producers.length > 0 && (
          <p className={styles.by}>
            {producers.map((p, i) => (
              <Fragment key={p.id}>
                {i > 0 && ', '}
                <span>
                  <Link className="link" to={entityPath(p.id) ?? '/search?type=producer'}>
                    {p.name}
                  </Link>
                  {producerRole(p) && ` (${producerRole(p)})`}
                </span>
              </Fragment>
            ))}
          </p>
        )}
      </div>
      <div className={styles.how}>
        <p>
          <span className={styles.kind} data-official={release.official && !machine}>
            {machine ? 'Machine translated' : release.official ? 'Official' : 'Unofficial'}
          </span>
          <time dateTime={/^\d{4}/.test(release.released ?? '') ? release.released! : undefined}>
            {releaseDate(release.released)}
          </time>
        </p>
        {facts.length > 0 && <p className="muted">{facts.join(', ')}</p>}
        {links.length > 0 && (
          <p className={styles.links}>
            {links.slice(0, 4).map((l) => (
              <a
                key={l.url}
                className="btn small"
                href={l.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${linkLabel(l.label)} for ${own?.title || release.title} (opens in a new tab)`}
              >
                {linkLabel(l.label)} ↗
              </a>
            ))}
          </p>
        )}
      </div>
    </li>
  );
}

function Editions({ releases, lang, title }: { releases: Release[]; lang: string; title: string }) {
  const [expanded, setExpanded] = useState(false);
  const [collapsed] = useState(collapsedCount);
  const shown = expanded ? releases : releases.slice(0, collapsed);
  return (
    <>
      <ul className={styles.editions}>
        {shown.map((r) => (
          <Edition key={r.id} release={r} lang={lang} />
        ))}
      </ul>
      {releases.length > collapsed && (
        <button
          type="button"
          className="btn small"
          aria-expanded={expanded}
          onClick={() => setExpanded((e) => !e)}
        >
          {expanded ? 'Show fewer' : `Show all ${releases.length}`}
          <span className="sr-only"> under {title}</span>
        </button>
      )}
    </>
  );
}

function ReleaseBrowser({ releases, vnId }: { releases: Release[]; vnId: string }) {
  const languages = useMemo(() => languagesIn(releases), [releases]);
  const [picked, setPicked] = useState<string | null>(null);
  const [platform, setPlatform] = useState('');
  const [allLanguages, setAllLanguages] = useState(false);
  const today = new Date().toISOString().slice(0, 10);

  const lang =
    picked ??
    preferredLanguage(
      languages.map((l) => l.lang),
      savedLanguage(),
      navigator.languages ?? [],
    ) ??
    '';

  const inLang = useMemo(
    () => releases.filter((r) => r.languages?.some((l) => l.lang === lang)),
    [releases, lang],
  );
  const platforms = useMemo(
    () => sortPlatforms(inLang.flatMap((r) => r.platforms ?? [])),
    [inLang],
  );
  // A platform picked for one language may not exist in the next.
  const activePlatform = platforms.includes(platform) ? platform : '';
  const visible = activePlatform
    ? inLang.filter((r) => r.platforms?.includes(activePlatform))
    : inLang;
  const groups = GROUPS.map((g) => ({
    ...g,
    items: sortForReader(
      visible.filter((r) => groupOf(r, vnId, today) === g.id),
      lang,
    ),
  })).filter((g) => g.items.length > 0);

  // The chosen language is always among the ones on show.
  const shownLanguages = allLanguages
    ? languages
    : languages.filter((l, i) => i < LANGUAGES_SHOWN || l.lang === lang);
  const hiddenLanguages = languages.length - shownLanguages.length;

  function pick(next: string) {
    setPicked(next);
    saveLanguage(next);
  }

  return (
    <>
      <div className={styles.languages} role="group" aria-label="Read it in">
        {shownLanguages.map((l) => (
          <button
            key={l.lang}
            type="button"
            className={`tg ${l.lang === lang ? 'on' : ''}`}
            aria-pressed={l.lang === lang}
            onClick={() => pick(l.lang)}
          >
            {languageName(l.lang)}
          </button>
        ))}
        {(hiddenLanguages > 0 || allLanguages) && (
          <button
            type="button"
            className={styles.moreLanguages}
            aria-expanded={allLanguages}
            onClick={() => setAllLanguages((v) => !v)}
          >
            {allLanguages ? 'Fewer languages' : `${hiddenLanguages} more languages`}
          </button>
        )}
      </div>

      <div className={styles.answer}>
        <p aria-live="polite">{verdict(releases, vnId, lang, today, activePlatform)}</p>
        {platforms.length > 1 && (
          <label>
            Device{' '}
            <select value={activePlatform} onChange={(e) => setPlatform(e.target.value)}>
              <option value="">Any</option>
              {platforms.map((p) => (
                <option key={p} value={p}>
                  {platformLabel(p)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {groups.map((g, i) => (
        // Only the most useful group starts open; the rest say how much they hold.
        <details key={`${lang}-${g.id}`} className={styles.group} open={i === 0}>
          <summary>
            <h3>{g.title}</h3>
            <span>{g.items.length}</span>
          </summary>
          {g.note && <p className="muted">{g.note}</p>}
          <Editions key={activePlatform} releases={g.items} lang={lang} title={g.title} />
        </details>
      ))}
    </>
  );
}

export function Releases({ vnId }: { vnId: string }) {
  const [ref, inView] = useInView<HTMLElement>();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: qk.vnReleases(vnId),
    queryFn: () => getVnReleases(vnId),
    enabled: inView,
    staleTime: 30 * 60 * 1000,
  });
  const releases = data?.results ?? [];

  return (
    <section id="releases" aria-label="Releases" ref={ref}>
      <Section kicker="RELEASES" title="Can I read it?" />
      {!inView || isLoading ? (
        <p className="muted">Looking up editions…</p>
      ) : isError ? (
        <div className="error-box" role="alert">
          <p>VNDB didn&apos;t send the releases.</p>
          <button type="button" className="btn small" onClick={() => void refetch()}>
            Try again
          </button>
        </div>
      ) : releases.length === 0 ? (
        <p className="muted">No releases listed for this one yet.</p>
      ) : (
        <>
          <ReleaseBrowser releases={releases} vnId={vnId} />
          {data?.more && (
            <p className="muted">Showing the {releases.length} most recent editions.</p>
          )}
        </>
      )}
    </section>
  );
}
