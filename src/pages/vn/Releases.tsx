import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { entityPath } from '../../api/ids';
import { getVnReleases, qk } from '../../api/queries';
import { minageLabel, platformFlag } from '../../content/labels';
import { Section } from '../../ui/Section';
import { useInView } from './useInView';
import styles from './vn.module.css';

export function Releases({ vnId }: { vnId: string }) {
  const [ref, inView] = useInView<HTMLElement>();
  const { data, isLoading, isError } = useQuery({
    queryKey: qk.vnReleases(vnId),
    queryFn: () => getVnReleases(vnId),
    enabled: inView,
    staleTime: 30 * 60 * 1000,
  });

  const releases = data?.results ?? [];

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
            <tbody>
              {releases.map((r) => {
                const langs = r.languages ?? [];
                const mainLang = langs.find((l) => l.main) ?? langs[0];
                const flags = [
                  ...(mainLang ? [mainLang.lang.toUpperCase()] : []),
                  ...(r.platforms ?? []).map(platformFlag),
                ];
                const producers = (r.producers ?? []).map((p) => p.name);
                const notes = [minageLabel(r.minage), r.official ? 'official' : null]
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
                    <td>{producers.length > 0 ? producers.join(', ') : '—'}</td>
                    <td className={styles.relMuted}>{notes}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
