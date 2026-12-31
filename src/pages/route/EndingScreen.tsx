import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { entityPath } from '../../api/ids';
import type { UlistEntry, Vn } from '../../api/types';
import { BBCode } from '../../bbcode/Render';
import { lengthLabel, ratingText, yearOf } from '../../content/format';
import { byRelevance, isSpoiler, visibleBySpoiler } from '../../content/spoilers';
import { endingName, unlockEnding, type Ending, type EndingVia } from '../../discover/endings';
import { toDraft } from '../../list/diff';
import { useList } from '../../list/useList';
import { Scene } from '../../scene/Scene';
import { DEFAULT_SCENE, type SceneState } from '../../scene/sceneState';
import { useSession } from '../../session/SessionProvider';
import { useSettings } from '../../settings/settings';
import { Chip } from '../../ui/Chip';
import { Cover } from '../../ui/Cover';
import { Textbox } from '../../ui/Textbox';
import { TipLink } from '../../ui/TipLink';
import styles from './route.module.css';

export interface EndingScreenProps {
  vn: Vn;
  byVn: Map<string, UlistEntry>;
  via?: EndingVia;
  runId?: string;
  scene?: SceneState;
  /** Another ending from the same answers. Leave out when there is none. */
  onReroll?: () => void;
  onStepBack?: () => void;
  onRestart?: () => void;
}

function yuzuComment(vn: Vn, byVn: Map<string, UlistEntry>): string {
  const entry = byVn.get(vn.id);
  if (entry) {
    const label = entry.labels.find((l) => l.id !== 7)?.label ?? 'your list';
    return `You already have this one filed under "${label}". Bold strategy — rereading your own save file.`;
  }

  const devIds = new Set((vn.developers ?? []).map((d) => d.id));
  if (devIds.size > 0) {
    for (const other of byVn.values()) {
      if (!other.labels.some((l) => l.id === 4)) continue;
      if ((other.vn.developers ?? []).some((d) => devIds.has(d.id))) {
        return `Same studio as "${other.vn.title}", which you dropped. Brave. I'll keep a cushion ready for when it happens again.`;
      }
    }
  }

  return `A fresh route with no baggage. I picked this one because it scores ${ratingText(
    vn.rating,
  )} — I have taste, you know.`;
}

export function EndingScreen({
  vn,
  byVn,
  via = 'route',
  runId,
  scene = DEFAULT_SCENE,
  onReroll,
  onStepBack,
  onRestart,
}: EndingScreenProps) {
  const [settings] = useSettings();
  const session = useSession();
  const list = useList();
  const [ending, setEnding] = useState<Ending | null>(null);
  const unlockedRef = useRef<string | null>(null);
  const [wishlisted, setWishlisted] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (unlockedRef.current === vn.id) return;
    unlockedRef.current = vn.id;
    setWishlisted(false);
    setEnding(
      unlockEnding({
        name: endingName(vn.id),
        vnId: vn.id,
        title: vn.title,
        image: vn.image,
        via,
        ...(runId ? { runId } : {}),
      }),
    );
  }, [vn.id, vn.title, vn.image, via, runId]);

  const entry = list.byVn.get(vn.id) ?? null;
  const alreadyWishlisted =
    wishlisted || Boolean(entry?.labels.some((label) => label.id === 5));
  const signedIn = session.status === 'ready' && session.canRead;
  const canWishlist = signedIn && session.canWrite;

  async function handleWishlist() {
    if (!canWishlist || alreadyWishlisted || saving) return;
    setSaving(true);
    try {
      const before = toDraft(entry);
      const after = { ...before, labels: [...new Set([...before.labels, 5])] };
      await list.save(vn.id, before, after);
      setWishlisted(true);
    } catch {
      // useList already surfaced the error via toast and rolled back.
    } finally {
      setSaving(false);
    }
  }

  const level = settings.spoilerLevel;
  const tags = visibleBySpoiler(vn.tags ?? [], level)
    .filter((tag) => tag.category !== 'ero')
    .sort(byRelevance)
    .slice(0, 12);
  const n = vn.id.replace(/^v/, '');
  const comment = yuzuComment(vn, byVn);
  const kicker = `ENDING ${String(ending?.no ?? 0).padStart(2, '0')} · ${
    ending?.name ?? endingName(vn.id)
  }`;

  return (
    <article className={styles.ending} aria-label="Ending">
      <header className={styles.endingHead}>
        <Scene {...scene} />
        <div key={vn.id} className={styles.curtain} />
        <div className={`wrap ${styles.endingTitle}`}>
          <div className={styles.endingKicker}>{kicker}</div>
          <h1>{vn.title}</h1>
          {vn.alttitle && <div className={styles.altTitle}>{vn.alttitle}</div>}
        </div>
      </header>

      <div className={`wrap ${styles.endingGrid}`}>
        <Cover image={vn.image} alt={vn.title} ratio="3/4" full tilt className={styles.endingCover} />

        <div className={styles.endingBody}>
          <div className={styles.facts}>
            <div>
              <b>{ratingText(vn.rating)}</b>rating
            </div>
            {lengthLabel(vn.length, vn.length_minutes) && (
              <div>
                <b>{lengthLabel(vn.length, vn.length_minutes)}</b>length
              </div>
            )}
            {yearOf(vn.released) && (
              <div>
                <b>{yearOf(vn.released)}</b>released
              </div>
            )}
            <div>
              <b>{vn.votecount.toLocaleString('en-US')}</b>votes
            </div>
          </div>

          {tags.length > 0 && (
            <div className={styles.chips}>
              {tags.map((tag) => {
                const blurred = isSpoiler(tag, level);
                return (
                  <Chip
                    key={tag.id}
                    href={entityPath(tag.id) ?? `/g/${tag.id.replace(/^g/, '')}`}
                    spoiler={blurred}
                    score={tag.rating.toFixed(1)}
                    title={blurred ? 'Spoiler — hover or tap to reveal' : tag.category ?? tag.name}
                  >
                    {tag.name}
                  </Chip>
                );
              })}
            </div>
          )}

          {vn.description && (
            <div className={styles.description}>
              <BBCode source={vn.description} />
            </div>
          )}

          <Textbox name="Yuzu">
            <p>{comment}</p>
          </Textbox>

          <div className={styles.actions}>
            <Link className={canWishlist ? 'btn' : 'btn main'} to={`/v/${n}`}>
              Open page
            </Link>
            {canWishlist && (
              <button
                type="button"
                className="btn main"
                disabled={alreadyWishlisted || saving}
                onClick={() => void handleWishlist()}
              >
                {alreadyWishlisted
                  ? 'On your wishlist ✓'
                  : saving
                    ? 'Saving…'
                    : 'Save to Wishlist'}
              </button>
            )}
            {onReroll && (
              <button type="button" className="btn" onClick={onReroll}>
                Show me another
              </button>
            )}
            <Link className="btn" to={`/discover/free?from=${vn.id}`}>
              Wander from here
            </Link>
            {onStepBack && (
              <button type="button" className="btn" onClick={onStepBack}>
                {via === 'free' ? "Back to the trail" : "Load last choice"}
              </button>
            )}
            {onRestart && (
              <button type="button" className="btn" onClick={onRestart}>
                New Game
              </button>
            )}
          </div>
          <TipLink className={styles.tip} before="Liked this ending?">
            Leave a tip
          </TipLink>
        </div>
      </div>
    </article>
  );
}
