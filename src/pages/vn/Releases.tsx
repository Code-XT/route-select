import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { entityPath } from '../../api/ids';
import { getVnReleases, qk } from '../../api/queries';
import { minageLabel, platformFlag } from '../../content/labels';
import { Section } from '../../ui/Section';
import { useInView } from './useInView';
import styles from './vn.module.css';

const COLLAPSED_COUNT = 8;

function producerRoles(producer: { developer?: boolean; publisher?: boolean }): string {
  const roles: string[] = [];
  if (producer.publisher) roles.push('publisher');
  if (producer.developer) roles.push('developer');
  return roles.join(' · ');
}

export function Releases({ vnId }: { vnId: string }) {
  const [ref, inView] = useInView<HTMLElement>();
  const { data, isLoading, isError } = useQuery({
    queryKey: qk.vnReleases(vnId),
    queryFn: () => getVnReleases(vnId),
    enabled: inView,
    staleTime: 30 * 60 * 1000,
  });

  const [expanded, setExpanded] = useState(false);
  const releases = data?.results ?? [];
  const shown = expanded ? releases : releases.slice(0, COLLAPSED_COUNT);

  return (
    <section id="releases" aria-label="Releases" ref={ref}>
      <Section kicker="RELEASES" title="Editions & translations" />
      {!inView || isLoading ? (
        <p className="muted" style={{ fontSize: 13 }}>
          Opening the release history…
        </p>
      ) : isError ? (
        <p className="muted" style={{ fontSize: 13 }}>
          The release list wouldn&apos;t load. VNDB may be resting.
        </p>
      ) : releases.length === 0 ? (
        <p className="muted" style={{ fontSize: 13 }}>
          No releases listed for this one yet.
        </p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.rel}>
            <caption className="sr-only">Releases of this visual novel</caption>
            <thead>
              <tr>
                <th scope="col">Released</th>
                <th scope="col">Edition</th>
                <th scope="col">Publisher / developer</th>
                <th scope="col">Notes</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const langs = r.languages ?? [];
                const mainLang = langs.find((l) => l.main) ?? langs[0];
                const flags = [
                  ...(mainLang ? [mainLang.lang.toUpperCase()] : []),
                  ...(r.platforms ?? []).map(platformFlag),
                ];
                const producers = r.producers ?? [];
                const notes = [r.minage == null ? null : minageLabel(r.minage), r.official ? 'official' : null]
                  .filter(Boolean)
                  .join(' · ');
                return (
                  <tr key={r.id}>
                    <td>{r.released ?? 'unreleased'}</td>
                    <td>
                      {flags.map((f) => (
                        <span key={f} className={styles.flag}>
                          {f}
                        </span>
                      ))}
                      <Link className="link" to={entityPath(r.id) ?? `/r/${r.id.replace(/^r/, '')}`}>
                        {mainLang?.title || r.title}
                      </Link>
                    </td>
                    <td>
                      {producers.length > 0
                        ? producers.map((p, i) => (
                            <Fragment key={p.id}>
                              {i > 0 && ', '}
                              <Link
                                className="link"
                                to={entityPath(p.id) ?? `/p/${p.id.replace(/^p/, '')}`}
                              >
                                {p.name}
                              </Link>
                              {producerRoles(p) && (
                                <span className={styles.producerRole}> {producerRoles(p)}</span>
                              )}
                            </Fragment>
                          ))
                        : '—'}
                    </td>
                    <td className={styles.relMuted}>{notes}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {releases.length > COLLAPSED_COUNT && (
            <button
              type="button"
              className={`btn small ${styles.moreRows}`}
              onClick={() => setExpanded((e) => !e)}
            >
              {expanded ? 'Show fewer releases' : `Show all ${releases.length} releases`}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
