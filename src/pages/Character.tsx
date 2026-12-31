import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { entityPath } from '../api/ids';
import { KanaError } from '../api/kana';
import {
  getCharacter,
  getCharacterQuotes,
  getCharacterVoiceActors,
  qk,
} from '../api/queries';
import type { Trait } from '../api/types';
import { BBCode } from '../bbcode/Render';
import { useVisit } from '../history/useVisit';
import { monthDay, roleLabel } from '../content/format';
import { isSpoiler, visibleBySpoiler } from '../content/spoilers';
import { useSettings } from '../settings/settings';
import { Chip } from '../ui/Chip';
import { Textbox } from '../ui/Textbox';
import { NotFound } from './NotFound';
import { EntityError, EntityLoading, ProfileLayout } from './entity/ProfileLayout';
import type { ProfileStat } from './entity/ProfileLayout';
import styles from './entity/entity.module.css';

function groupTraits(traits: Trait[]): { group: string; traits: Trait[] }[] {
  const map = new Map<string, Trait[]>();
  for (const trait of traits) {
    const group = trait.group_name ?? 'Other';
    const list = map.get(group);
    if (list) list.push(trait);
    else map.set(group, [trait]);
  }
  return [...map.entries()].map(([group, list]) => ({ group, traits: list }));
}

export function Character() {
  const params = useParams<{ n: string }>();
  const n = params.n ?? '';
  const id = `c${n}`;
  const [settings] = useSettings();
  const level = settings.spoilerLevel;
  const [quoteIndex, setQuoteIndex] = useState(0);

  const { data: character, isLoading, isError, error, refetch } = useQuery({
    queryKey: qk.character(id),
    queryFn: () => getCharacter(id),
    enabled: n.length > 0,
    staleTime: 30 * 60 * 1000,
  });

  const quotesQuery = useQuery({
    queryKey: qk.characterQuotes(id),
    queryFn: () => getCharacterQuotes(id),
    enabled: Boolean(character),
    staleTime: 30 * 60 * 1000,
  });

  const vaQuery = useQuery({
    queryKey: qk.characterVoiceActors(id),
    queryFn: () => getCharacterVoiceActors(id),
    enabled: Boolean(character),
    staleTime: 30 * 60 * 1000,
  });

  const traits = useMemo(() => {
    const list = (character?.traits ?? []).filter(
      (t) => !(t.sexual && level === 0),
    );
    return groupTraits(visibleBySpoiler(list, level));
  }, [character?.traits, level]);

  const voiceActors = useMemo(() => {
    const seen = new Map<string, string>();
    for (const vn of vaQuery.data?.results ?? []) {
      for (const va of vn.va ?? []) {
        if (va.character?.id === id && va.staff?.id && !seen.has(va.staff.id)) {
          seen.set(va.staff.id, va.staff.name);
        }
      }
    }
    return [...seen.entries()];
  }, [vaQuery.data, id]);

  useVisit(`/c/${n}`, character?.name, 'character');

  if (isLoading) return <EntityLoading label="Opening the character file…" />;
  if ((error instanceof KanaError && error.status === 404) || (!isError && !character)) {
    return <NotFound />;
  }
  if (isError || !character) {
    return (
      <EntityError
        title="That character couldn't be loaded."
        message={error instanceof Error ? error.message : ''}
        onRetry={() => void refetch()}
      />
    );
  }

  const stats: ProfileStat[] = [
    {
      label: 'BIRTHDAY',
      value: character.birthday
        ? monthDay(character.birthday[0], character.birthday[1])
        : '',
    },
    {
      label: 'BLOOD TYPE',
      value: character.blood_type ? character.blood_type.toUpperCase() : '',
    },
    {
      label: 'HEIGHT',
      value: character.height != null ? `${character.height} cm` : '',
    },
    {
      label: 'WEIGHT',
      value: character.weight != null ? `${character.weight} kg` : '',
    },
    {
      label: 'AGE',
      value: character.age != null ? String(character.age) : '',
    },
  ];

  const appearances = visibleBySpoiler(character.vns ?? [], level).slice(0, 4);
  const extraAppearances = Math.max(0, visibleBySpoiler(character.vns ?? [], level).length - appearances.length);

  const quotes = quotesQuery.data?.results ?? [];
  const safeIndex = quotes.length > 0 ? quoteIndex % quotes.length : 0;
  const quote = quotes[safeIndex];
  const stepQuote = (delta: number) => {
    if (quotes.length > 1) {
      setQuoteIndex((i) => (i + delta + quotes.length) % quotes.length);
    }
  };

  const roleLine = (
    <>
      {appearances.map((vn, i) => (
        <span key={`${vn.id}-${vn.role ?? ''}`}>
          {i > 0 && ' · '}
          {roleLabel(vn.role)} in{' '}
          {entityPath(vn.id) ? (
            <Link to={entityPath(vn.id)!}>{vn.title ?? vn.id}</Link>
          ) : (
            (vn.title ?? vn.id)
          )}
        </span>
      ))}
      {extraAppearances > 0 && ` · +${extraAppearances} more`}
      {voiceActors.length > 0 && (
        <>
          {appearances.length > 0 && ' · '}
          voiced by{' '}
          {voiceActors.slice(0, 3).map(([sid, name], i) => (
            <span key={sid}>
              {i > 0 && ', '}
              {entityPath(sid) ? <Link to={entityPath(sid)!}>{name}</Link> : name}
            </span>
          ))}
        </>
      )}
    </>
  );

  return (
    <ProfileLayout
      kicker="CHARACTER"
      name={character.name}
      original={character.original}
      image={character.image}
      roleLine={roleLine}
      wanderId={character.id}
      stats={stats}
    >
      {traits.length > 0 && (
        <dl className={styles.traits}>
          {traits.map(({ group, traits: groupTraits }) => (
            <div key={group} style={{ display: 'contents' }}>
              <dt>{group}</dt>
              <dd className="chips">
                {groupTraits.map((trait) => (
                  <Chip
                    key={trait.id}
                    href={entityPath(trait.id) ?? `/i/${trait.id.replace(/^i/, '')}`}
                    spoiler={isSpoiler(trait, level)}
                  >
                    {trait.name}
                  </Chip>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {quote && (
        <>
          <div className={styles.quoteWrap}>
            <Textbox
              name={quote.character?.name ?? character.name}
              caret={quotes.length > 1}
            >
              <p style={{ fontFamily: 'var(--font-display)', fontSize: 16, lineHeight: 1.7 }}>
                “<BBCode inline source={quote.quote} />”
              </p>
            </Textbox>
          </div>
          {quotes.length > 1 && (
            <div className={styles.quoteControls}>
              <span className={styles.quoteHint} aria-live="polite">
                Quote {safeIndex + 1} of {quotes.length}
              </span>
              <button
                type="button"
                className="btn small"
                onClick={() => stepQuote(-1)}
              >
                ← Previous
              </button>
              <button
                type="button"
                className="btn small"
                onClick={() => stepQuote(1)}
              >
                Next →
              </button>
            </div>
          )}
        </>
      )}

      {character.description && (
        <div className={styles.desc}>
          <BBCode source={character.description} />
        </div>
      )}
    </ProfileLayout>
  );
}
