import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { entityPath } from '../../api/ids';
import { getVnQuotes, qk } from '../../api/queries';
import { BBCode } from '../../bbcode/Render';
import { Section } from '../../ui/Section';
import { useInView } from './useInView';
import styles from './vn.module.css';

export function Quotes({ vnId }: { vnId: string }) {
  const [ref, inView] = useInView<HTMLElement>();
  const { data, isLoading, isError } = useQuery({
    queryKey: qk.vnQuotes(vnId),
    queryFn: () => getVnQuotes(vnId),
    enabled: inView,
    staleTime: 30 * 60 * 1000,
  });

  const quotes = data?.results ?? [];

  return (
    <section id="quotes" aria-label="Quotes" ref={ref}>
      <Section kicker="QUOTES" title="In their own words" />
      {!inView || isLoading ? (
        <p className="muted" style={{ fontSize: 13 }}>
          Listening for lines…
        </p>
      ) : isError ? (
        <p className="muted" style={{ fontSize: 13 }}>
          The quotes wouldn&apos;t load. VNDB may be resting.
        </p>
      ) : quotes.length === 0 ? (
        <p className="muted" style={{ fontSize: 13 }}>
          No quotes collected for this one yet.
        </p>
      ) : (
        <div className={styles.quoteList}>
          {quotes.map((q) => {
            const charPath = q.character ? entityPath(q.character.id) : null;
            return (
              <blockquote key={q.id}>
                <p className={styles.quoteText}>
                  <BBCode source={q.quote} />
                </p>
                {q.character && (
                  <footer className={`${styles.quoteBy} muted`}>
                    —{' '}
                    {charPath ? (
                      <Link className="link" to={charPath}>
                        {q.character.name}
                      </Link>
                    ) : (
                      q.character.name
                    )}
                  </footer>
                )}
              </blockquote>
            );
          })}
        </div>
      )}
    </section>
  );
}
