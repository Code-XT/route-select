import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { entityPath } from '../../api/ids';
import { getVnQuotes, qk } from '../../api/queries';
import { BBCode } from '../../bbcode/Render';
import { Section } from '../../ui/Section';
import { Textbox } from '../../ui/Textbox';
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

  const [index, setIndex] = useState(0);
  const quotes = data?.results ?? [];
  const quote = quotes[index];
  const charPath = quote?.character ? entityPath(quote.character.id) : null;
  const step = (by: number) => setIndex((i) => (i + by + quotes.length) % quotes.length);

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
      ) : !quote ? (
        <p className="muted" style={{ fontSize: 13 }}>
          No quotes collected for this one yet.
        </p>
      ) : (
        <>
          <Textbox
            className={styles.quoteBox}
            name={
              quote.character && charPath ? (
                <Link to={charPath}>{quote.character.name}</Link>
              ) : (
                (quote.character?.name ?? 'Narrator')
              )
            }
          >
            <blockquote className={styles.quoteText} aria-live="polite">
              “<BBCode inline source={quote.quote} />”
            </blockquote>
          </Textbox>
          {quotes.length > 1 && (
            <div className={styles.quoteNav}>
              <span>
                {index + 1} of {quotes.length}
              </span>
              <button type="button" className="btn small" onClick={() => step(-1)}>
                Previous line
              </button>
              <button type="button" className="btn small" onClick={() => step(1)}>
                Next line
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
