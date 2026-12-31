import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { qk, vnShelf, type ShelfKind } from '../api/queries';
import type { Quote } from '../api/types';
import { formatDayMonth, lengthLabel } from '../content/format';
import { randomQuote } from '../discover/random';
import { recordVisit } from '../history/history';
import { usePageTitle } from '../layout/usePageTitle';
import { useList } from '../list/useList';
import { entityPath } from '../api/ids';
import { Scene } from '../scene/Scene';
import { sceneForDate } from '../scene/sceneState';
import { useSession } from '../session/SessionProvider';
import { Cover } from '../ui/Cover';
import { CardSkeletons } from '../ui/CardSkeletons';
import { Section } from '../ui/Section';
import { Textbox } from '../ui/Textbox';
import { VnCard } from '../ui/VnCard';
import styles from './Home.module.css';

const SHELVES: { kind: ShelfKind; kicker: string; title: string; action: string; to: string }[] = [
  {
    kind: 'new',
    kicker: 'NEW RELEASES',
    title: 'Out this month',
    action: 'all releases →',
    to: '/search?type=release&sort=released',
  },
  {
    kind: 'gems',
    kicker: 'HIDDEN GEMS',
    title: 'Loved, but by few',
    action: 'more →',
    to: '/search?sort=rating&vmin=30&vmax=300',
  },
  {
    kind: 'top',
    kicker: 'TOP RATED',
    title: 'The canon',
    action: 'full ranking →',
    to: '/search?sort=rating&vmin=500',
  },
];

function Shelf({ kind, kicker, title, action, to }: (typeof SHELVES)[number]) {
  const { data, isLoading, isError } = useQuery({
    queryKey: qk.shelf(kind),
    queryFn: () => vnShelf(kind),
    staleTime: 30 * 60 * 1000,
  });
  const vns = data?.results ?? [];
  return (
    <section aria-label={title}>
      <Section
        kicker={kicker}
        title={title}
        action={
          <Link className="sec-action" to={to}>
            {action}
          </Link>
        }
      />
      {isLoading ? (
        <CardSkeletons label="Opening the shelf…" />
      ) : isError ? (
        <p className="muted" style={{ fontSize: 13 }}>
          That shelf wouldn&apos;t open. VNDB may be resting.
        </p>
      ) : vns.length === 0 ? (
        <p className="muted" style={{ fontSize: 13 }}>
          Nothing on this shelf right now.
        </p>
      ) : (
        <div className="row-cards">
          {vns.map((vn) => (
            <VnCard key={vn.id} vn={vn} />
          ))}
        </div>
      )}
    </section>
  );
}

function QuoteCard() {
  const [quote, setQuote] = useState<Quote | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const requestRef = useRef(0);

  const load = useCallback(() => {
    const id = ++requestRef.current;
    setState('loading');
    randomQuote()
      .then((q) => {
        if (id !== requestRef.current) return;
        setQuote(q);
        setState('ready');
      })
      .catch(() => {
        if (id !== requestRef.current) return;
        setState('error');
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const characterPath = quote?.character ? entityPath(quote.character.id) : null;
  const vnPath = quote?.vn ? entityPath(quote.vn.id) : null;

  return (
    <aside className={styles.quoteCard} aria-label="Random quote">
      {state === 'loading' ? (
        <p className="muted" style={{ fontSize: 14, fontFamily: 'var(--font-ui)' }}>
          Picking a line from somewhere…
        </p>
      ) : state === 'error' ? (
        <p className="muted" style={{ fontSize: 14, fontFamily: 'var(--font-ui)' }}>
          The quote well came up dry.{' '}
          <button type="button" className={styles.another} onClick={load}>
            try again
          </button>
        </p>
      ) : quote ? (
        <>
          <p className={styles.quoteText}>“{quote.quote}”</p>
          <small>
            —{' '}
            {quote.character && characterPath ? (
              <Link className="link" to={characterPath}>
                {quote.character.name}
              </Link>
            ) : quote.character ? (
              quote.character.name
            ) : (
              'someone'
            )}
            {quote.vn ? ', ' : ''}
            {quote.vn && vnPath ? (
              <Link className="link" to={vnPath}>
                {quote.vn.title}
              </Link>
            ) : quote.vn ? (
              quote.vn.title
            ) : null}
          </small>
        </>
      ) : null}
      <small>
        <button
          type="button"
          className={styles.another}
          onClick={load}
          disabled={state === 'loading'}
          aria-label="Another quote"
        >
          ↻ another
        </button>
      </small>
    </aside>
  );
}

function ContinueArea() {
  const session = useSession();
  const list = useList();

  if (session.status === 'checking') {
    return (
      <p className="muted" style={{ fontSize: 13 }}>
        Checking your token…
      </p>
    );
  }

  if (session.status !== 'ready' || !session.canRead) {
    return (
      <Textbox name="Yuzu" className={styles.connectBox}>
        <p>
          You&apos;re browsing as a guest. Connect your VNDB account in{' '}
          <Link className="link" to="/config">
            Config
          </Link>{' '}
          and the visual novels you&apos;re playing will be waiting for you right here.
        </p>
      </Textbox>
    );
  }

  if (list.isLoading) {
    return (
      <p className="muted" style={{ fontSize: 13 }}>
        Opening your save files…
      </p>
    );
  }

  const playing = list.entries
    .filter((entry) => entry.labels.some((l) => l.id === 1))
    .slice(0, 3);

  if (playing.length === 0) {
    return (
      <Textbox name="Yuzu">
        <p>
          Nothing marked <b>Playing</b> yet. Pick a save file from{' '}
          <Link className="link" to="/list">
            your list
          </Link>{' '}
          or let me find your next one.
        </p>
      </Textbox>
    );
  }

  return (
    <div className={styles.continue}>
      {playing.map((entry) => {
        const to = entityPath(entry.vn.id) ?? '/list';
        const len = lengthLabel(entry.vn.length, entry.vn.length_minutes);
        return (
          <Link key={entry.id} className={styles.cont} to={to}>
            <Cover image={entry.vn.image} alt="" ratio="3/4" className={styles.contCover} />
            <div>
              <h5>{entry.vn.title}</h5>
              <p>
                Playing · started {formatDayMonth(entry.started)}
                {len ? ` · ${len} long` : ''}
              </p>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

export function Home() {
  const navigate = useNavigate();
  const session = useSession();
  const list = useList();
  const [query, setQuery] = useState('');
  const [scene] = useState(() => sceneForDate(new Date()));

  usePageTitle(null);
  useEffect(() => {
    recordVisit({ path: '/', title: 'Home', kind: 'page' });
  }, []);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
  }

  const savesLabel =
    session.status === 'ready' && session.canRead
      ? list.isLoading
        ? 'Your VNDB list'
        : `Your list, ${list.entries.length} saves`
      : 'Your VNDB list';

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <Scene {...scene} />
        <div className={styles.scrim} />
        <div className={styles.logo}>
          <div className={styles.jp}>ルート選択</div>
          <h1>
            Route
            <br />
            <em>Select</em>
          </h1>
        </div>
        <nav className={styles.menu} aria-label="Title menu">
          <Link to="/discover/route">
            New Game<small>Five questions, one ending</small>
          </Link>
          <Link to="/search">
            Search<small>Every VN, character and creator</small>
          </Link>
          <Link to="/list">
            Load<small>{savesLabel}</small>
          </Link>
          <Link to="/discover/free">
            Free Time<small>Wander from one VN to the next</small>
          </Link>
          <Link to="/config">
            Config<small>Account, spoilers, text speed</small>
          </Link>
        </nav>
        <div className={styles.search}>
          <Textbox name="Search">
            <form onSubmit={onSubmit} role="search">
              <input
                data-search-input
                aria-label="Search VNDB"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Who are you looking for? A title, a character, a writer, a tag…"
                autoComplete="off"
              />
            </form>
            <div className={styles.hint}>
              Press <kbd>/</kbd> to search from any page
            </div>
          </Textbox>
        </div>
      </header>

      <div className="wrap">
        <Section
          kicker="CONTINUE"
          title="Where you left off"
          action={
            <Link className="sec-action" to="/list">
              open your list →
            </Link>
          }
        />
        <div className={styles.split}>
          <ContinueArea />
          <QuoteCard />
        </div>

        {SHELVES.map((shelf) => (
          <Shelf key={shelf.kind} {...shelf} />
        ))}
      </div>
    </div>
  );
}
