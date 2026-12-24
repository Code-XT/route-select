import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { entityPath } from '../../api/ids';
import { getVnCharacters, qk } from '../../api/queries';
import type { Character } from '../../api/types';
import { Cover } from '../../ui/Cover';
import { Section } from '../../ui/Section';
import { useInView } from './useInView';
import styles from './vn.module.css';

function roleFor(character: Character, vnId: string): string {
  const link = character.vns?.find((v) => v.id === vnId);
  return link?.role ?? '';
}

const ROLE_WORDS: Record<string, string> = {
  main: 'Main',
  primary: 'Main',
  side: 'Side',
  appears: 'Appears',
};

export function CharacterSelect({ vnId }: { vnId: string }) {
  const [ref, inView] = useInView<HTMLElement>();
  const { data, isLoading, isError } = useQuery({
    queryKey: qk.vnCharacters(vnId),
    queryFn: () => getVnCharacters(vnId),
    enabled: inView,
    staleTime: 30 * 60 * 1000,
  });

  const characters = data?.results ?? [];

  return (
    <section id="characters" aria-label="Characters" ref={ref}>
      <Section
        kicker="CHARACTER SELECT"
        title="Characters"
        action={
          data && characters.length > 0 ? (
            <span className={`sec-action ${styles.menuSmall}`}>{characters.length} cast</span>
          ) : undefined
        }
      />
      {!inView || isLoading ? (
        <p className="muted" style={{ fontSize: 13 }}>
          Opening the cast list…
        </p>
      ) : isError ? (
        <p className="muted" style={{ fontSize: 13 }}>
          The cast wouldn&apos;t come out. VNDB may be resting.
        </p>
      ) : characters.length === 0 ? (
        <p className="muted" style={{ fontSize: 13 }}>
          No characters listed for this one yet.
        </p>
      ) : (
        <div className={styles.chars}>
          {characters.map((c) => {
            const role = roleFor(c, vnId);
            const roleWord = ROLE_WORDS[role] ?? role;
            return (
              <Link
                key={c.id}
                className={styles.charsel}
                to={entityPath(c.id) ?? `/c/${c.id.replace(/^c/, '')}`}
              >
                <Cover image={c.image} alt={c.name} ratio="3/4" className={styles.sprite} />
                <h5>{c.name}</h5>
                <p>
                  {roleWord}
                  {c.original ? ` · ${c.original}` : ''}
                </p>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
