import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useInfiniteQuery, useQuery, type InfiniteData } from '@tanstack/react-query';
import { entityPath } from '../api/ids';
import { qk, query, searchEntities, vnByFilters, type SearchKind } from '../api/queries';
import type {
  Character,
  Filter,
  Producer,
  QueryResponse,
  Release,
  Staff,
  Tag,
  Trait,
  UlistEntry,
  Vn,
} from '../api/types';
import { lengthLabel, ratingText, voteText, yearOf } from '../content/format';
import { platformFlag } from '../content/labels';
import { recordVisit } from '../history/history';
import { usePageTitle } from '../layout/usePageTitle';
import { useList } from '../list/useList';
import { useSession } from '../session/SessionProvider';
import { Cover } from '../ui/Cover';
import { Textbox } from '../ui/Textbox';
import { VnCard } from '../ui/VnCard';
import {
  DEFAULT_VN_FILTERS,
  buildVnFilters,
  canSearch,
  filterSummary,
  langName,
  parseSearchParams,
  platformName,
  toSearchParams,
  type SearchState,
  type SearchView,
  type VnFilterState,
} from './search/filters';
import styles from './Search.module.css';

const PAGE_SIZE = 24;

/** Shown on tabs that need a word first; nothing is asked of VNDB until then. */
const START_NOTES: Partial<Record<SearchKind, { text: string; examples: string[] }>> = {
  character: {
    text: "Give me a name, or part of one, and I'll find the character.",
    examples: ['Okabe', 'Saber'],
  },
  staff: {
    text: 'Writers, artists, composers, voice actors. Type a name to look one up.',
    examples: ['Maeda Jun', 'Urobuchi Gen'],
  },
  producer: {
    text: 'Type the name of a studio, publisher or translation group.',
    examples: ['Key', 'Nitroplus'],
  },
  tag: {
    text: 'Tags describe what a story is about. Type a theme or a mood.',
    examples: ['Time Travel', 'Nakige'],
  },
  trait: {
    text: 'Traits describe characters: looks, personality, role. Type one to find who has it.',
    examples: ['Tsundere', 'Glasses'],
  },
  release: {
    text: 'Editions, ports and translations. Type a title, or see what came out last.',
    examples: ['Clannad'],
  },
};

interface KindTab {
  kind: SearchKind;
  label: string;
  noun: string;
  nounPlural: string;
}

const KIND_TABS: KindTab[] = [
  { kind: 'vn', label: 'Visual novels', noun: 'visual novel', nounPlural: 'visual novels' },
  { kind: 'character', label: 'Characters', noun: 'character', nounPlural: 'characters' },
  { kind: 'staff', label: 'Staff', noun: 'staff member', nounPlural: 'staff' },
  { kind: 'producer', label: 'Producers', noun: 'producer', nounPlural: 'producers' },
  { kind: 'tag', label: 'Tags', noun: 'tag', nounPlural: 'tags' },
  { kind: 'trait', label: 'Traits', noun: 'trait', nounPlural: 'traits' },
  { kind: 'release', label: 'Releases', noun: 'release', nounPlural: 'releases' },
];

const SORT_OPTIONS: Record<SearchKind, { value: string; label: string }[]> = {
  vn: [
    { value: '', label: 'Best match' },
    { value: 'rating', label: 'Rating' },
    { value: 'votecount', label: 'Votes' },
    { value: 'released', label: 'Newest' },
  ],
  character: [{ value: '', label: 'Best match' }],
  staff: [{ value: '', label: 'Best match' }],
  producer: [{ value: '', label: 'Best match' }],
  tag: [{ value: '', label: 'Best match' }],
  trait: [{ value: '', label: 'Best match' }],
  release: [
    { value: '', label: 'Best match' },
    { value: 'released', label: 'Newest' },
  ],
};

const LENGTHS: { value: number; label: string }[] = [
  { value: 1, label: 'Very short' },
  { value: 2, label: 'Short' },
  { value: 3, label: 'Medium' },
  { value: 4, label: 'Long' },
  { value: 5, label: 'Very long' },
];

const POPULARITY: { label: string; min: number; max: number | null }[] = [
  { label: 'Hidden gems', min: 30, max: 300 },
  { label: 'Well known', min: 500, max: null },
];

const LANGUAGES = ['en', 'ja', 'zh', 'ko', 'ru', 'es'];
const PLATFORMS = ['win', 'lin', 'mac', 'swi', 'ps4', 'psv', 'and', 'web'];

function compactCount(n: number): string {
  if (n < 1000) return String(n);
  const k = n / 1000;
  return `${k >= 10 ? Math.round(k) : k.toFixed(1).replace(/\.0$/, '')}k`;
}

async function fetchPage(
  kind: SearchKind,
  q: string,
  sort: string,
  f: VnFilterState,
  page: number,
  initialPage: number,
  signedIn: boolean,
  listByVn: Map<string, UlistEntry> | undefined,
): Promise<QueryResponse<unknown>> {
  const count = page === initialPage;
  if (kind === 'vn') {
    const base = buildVnFilters(q, f, signedIn ? listByVn : undefined);
    // Newest means newest already out; VNDB sorts unannounced dates first.
    const filters: Filter =
      sort === 'released'
        ? ['and', base, ['released', '<=', new Date().toISOString().slice(0, 10)]]
        : base;
    const reverse =
      sort === 'rating' || sort === 'votecount' || sort === 'released' ? true : undefined;
    return vnByFilters(filters, {
      sort: sort || undefined,
      reverse,
      results: PAGE_SIZE,
      page,
      count,
    });
  }
  return searchEntities<unknown>(kind, q.trim(), {
    sort: sort || 'searchrank',
    reverse: sort === 'released' ? true : undefined,
    results: PAGE_SIZE,
    page,
    count,
  });
}

function badgeFor(entry: UlistEntry | undefined): string | undefined {
  if (!entry) return undefined;
  const label = (entry.labels.find((l) => l.id !== 7) ?? entry.labels[0])?.label;
  if (entry.vote != null) {
    const v = voteText(entry.vote);
    return label ? `${label.toUpperCase()} · ${v}` : `★ ${v}`;
  }
  return label ? label.toUpperCase() : undefined;
}

function vnMeta(vn: Vn): string {
  return [
    vn.rating != null ? `★ ${ratingText(vn.rating)}` : null,
    lengthLabel(vn.length, vn.length_minutes) || null,
    yearOf(vn.released) || null,
  ]
    .filter(Boolean)
    .join(' · ');
}

function VnResultItem({ vn, view, badge }: { vn: Vn; view: SearchView; badge?: string }) {
  if (view === 'grid') return <VnCard vn={vn} badge={badge} />;
  const to = entityPath(vn.id) ?? `/v/${vn.id.replace(/^v/, '')}`;
  return (
    <Link className={styles.row} to={to}>
      <Cover image={vn.image} alt="" ratio="3/4" className={styles.rowCover} />
      <div className={styles.rowBody}>
        <h4>{vn.title}</h4>
        <div className={styles.rowMeta}>{vnMeta(vn)}</div>
      </div>
      {badge && <span className={styles.rowBadge}>{badge}</span>}
    </Link>
  );
}

function charMeta(c: Character): string {
  const count = c.vns?.length ?? 0;
  if (count === 0) return '';
  return `${count} VN${count === 1 ? '' : 's'}`;
}

function CharacterResults({ items, view }: { items: Character[]; view: SearchView }) {
  const path = (c: Character) => entityPath(c.id) ?? `/c/${c.id.replace(/^c/, '')}`;
  if (view === 'list') {
    return (
      <div className={styles.rows}>
        {items.map((c) => (
          <Link key={c.id} className={styles.row} to={path(c)}>
            <Cover image={c.image} alt="" ratio="3/4" className={styles.rowCover} />
            <div className={styles.rowBody}>
              <h4>{c.name}</h4>
              {c.original && <div className={styles.rowMeta}>{c.original}</div>}
              <div className={styles.rowMeta}>{charMeta(c)}</div>
            </div>
          </Link>
        ))}
      </div>
    );
  }
  return (
    <div className={styles.charGrid}>
      {items.map((c) => (
        <Link key={c.id} className={styles.charCard} to={path(c)}>
          <Cover image={c.image} alt={c.name} ratio="3/4" className={styles.charCover} />
          <h4>{c.name}</h4>
          {c.original && <div className={styles.orig}>{c.original}</div>}
          <div className={styles.meta}>{charMeta(c)}</div>
        </Link>
      ))}
    </div>
  );
}

interface PlaqueData {
  kicker: string;
  title: string;
  lines: string[];
  to: string;
}

function plaqueFor(kind: SearchKind, item: unknown): PlaqueData {
  switch (kind) {
    case 'staff': {
      const s = item as Staff;
      return {
        kicker: 'STAFF',
        title: s.name,
        lines: [s.original ?? '', s.lang ? s.lang.toUpperCase() : ''],
        to: entityPath(s.id) ?? `/s/${s.id.replace(/^s/, '')}`,
      };
    }
    case 'producer': {
      const p = item as Producer;
      return {
        kicker: 'PRODUCER',
        title: p.name,
        lines: [p.original ?? '', p.type ?? ''],
        to: entityPath(p.id) ?? `/p/${p.id.replace(/^p/, '')}`,
      };
    }
    case 'tag': {
      const t = item as Tag;
      return {
        kicker: 'TAG',
        title: t.name,
        lines: [t.vn_count != null ? `${t.vn_count} VNs` : '', t.category ?? ''],
        to: entityPath(t.id) ?? `/g/${t.id.replace(/^g/, '')}`,
      };
    }
    case 'trait': {
      const t = item as Trait;
      return {
        kicker: 'TRAIT',
        title: t.name,
        lines: [
          t.group_name ?? '',
          t.char_count != null ? `${t.char_count} characters` : '',
        ],
        to: entityPath(t.id) ?? `/i/${t.id.replace(/^i/, '')}`,
      };
    }
    case 'release': {
      const r = item as Release;
      const flags = [
        ...(r.languages ?? []).map((l) => l.lang.toUpperCase()),
        ...(r.platforms ?? []).map(platformFlag),
      ].join(' · ');
      return {
        kicker: 'RELEASE',
        title: r.title,
        lines: [
          r.released ?? 'unreleased',
          flags,
          ...(r.producers ?? []).slice(0, 2).map((p) => p.name),
        ],
        to: entityPath(r.id) ?? `/r/${r.id.replace(/^r/, '')}`,
      };
    }
    default:
      return { kicker: '', title: '', lines: [], to: '/' };
  }
}

function GenericResults({
  items,
  kind,
  view,
}: {
  items: unknown[];
  kind: SearchKind;
  view: SearchView;
}) {
  const data = items.map((it) => plaqueFor(kind, it));
  if (view === 'list') {
    return (
      <div className={styles.rows}>
        {data.map((d) => {
          const lines = d.lines.filter(Boolean);
          return (
            <Link key={d.to} className={styles.row} to={d.to}>
              <div className={styles.rowBody}>
                <div className="kicker">{d.kicker}</div>
                <h4>{d.title}</h4>
                {lines.length > 0 && <div className={styles.rowMeta}>{lines.join(' · ')}</div>}
              </div>
            </Link>
          );
        })}
      </div>
    );
  }
  return (
    <div className={styles.entityGrid}>
      {data.map((d) => (
        <Link key={d.to} className={styles.plaque} to={d.to}>
          <span className="kicker">{d.kicker}</span>
          <h4>{d.title}</h4>
          {d.lines.filter(Boolean).map((line, i) => (
            <span key={i} className={styles.meta}>
              {line}
            </span>
          ))}
        </Link>
      ))}
    </div>
  );
}

function Results({
  kind,
  items,
  view,
  byVn,
}: {
  kind: SearchKind;
  items: unknown[];
  view: SearchView;
  byVn?: Map<string, UlistEntry>;
}) {
  if (kind === 'vn') {
    const vns = items as Vn[];
    if (view === 'list') {
      return (
        <div className={styles.rows}>
          {vns.map((vn) => (
            <VnResultItem
              key={vn.id}
              vn={vn}
              view="list"
              badge={byVn ? badgeFor(byVn.get(vn.id)) : undefined}
            />
          ))}
        </div>
      );
    }
    return (
      <div className="grid-cards">
        {vns.map((vn) => (
          <VnResultItem
            key={vn.id}
            vn={vn}
            view="grid"
            badge={byVn ? badgeFor(byVn.get(vn.id)) : undefined}
          />
        ))}
      </div>
    );
  }
  if (kind === 'character') {
    return <CharacterResults items={items as Character[]} view={view} />;
  }
  return <GenericResults items={items} kind={kind} view={view} />;
}

function YearInput({
  label,
  value,
  onCommit,
}: {
  label: string;
  value: number | null;
  onCommit: (v: number | null) => void;
}) {
  const [draft, setDraft] = useState(value == null ? '' : String(value));

  useEffect(() => {
    setDraft(value == null ? '' : String(value));
  }, [value]);

  function commit() {
    const s = draft.trim();
    if (s === '') {
      onCommit(null);
      return;
    }
    const n = Number(s);
    if (!Number.isFinite(n)) {
      setDraft(value == null ? '' : String(value));
      return;
    }
    const year = Math.min(2100, Math.max(1900, Math.trunc(n)));
    setDraft(String(year));
    onCommit(year);
  }

  return (
    <input
      type="number"
      inputMode="numeric"
      className={styles.yearInput}
      aria-label={label}
      placeholder={label === 'Year from' ? 'from' : 'to'}
      min={1900}
      max={2100}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          commit();
        }
      }}
    />
  );
}

function TagPicker({
  tagsIn,
  tagsOut,
  names,
  onRemember,
  onChange,
}: {
  tagsIn: string[];
  tagsOut: string[];
  names: Record<string, string>;
  onRemember: (id: string, name: string) => void;
  onChange: (tagsIn: string[], tagsOut: string[]) => void;
}) {
  const [term, setTerm] = useState('');
  const [debounced, setDebounced] = useState('');

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(term.trim()), 250);
    return () => window.clearTimeout(id);
  }, [term]);

  const search = useQuery({
    queryKey: ['tag-picker', debounced],
    queryFn: () =>
      searchEntities<Tag>('tag', debounced, { results: 8, count: false, fields: 'id,name' }),
    enabled: debounced.length > 0,
    staleTime: 10 * 60 * 1000,
  });

  function add(tag: Tag, mode: 'in' | 'out') {
    onRemember(tag.id, tag.name);
    const nextIn = tagsIn.filter((id) => id !== tag.id);
    const nextOut = tagsOut.filter((id) => id !== tag.id);
    if (mode === 'in') nextIn.push(tag.id);
    else nextOut.push(tag.id);
    onChange(nextIn, nextOut);
    setTerm('');
    setDebounced('');
  }

  const results = term.trim() && debounced ? (search.data?.results ?? []) : [];
  const name = (id: string) => names[id] ?? id;

  return (
    <div>
      {(tagsIn.length > 0 || tagsOut.length > 0) && (
        <div className={styles.tagPicked}>
          {tagsIn.map((id) => (
            <button
              key={id}
              type="button"
              className="chip"
              aria-label={`Remove included tag ${name(id)}`}
              title="Click to remove"
              onClick={() => onChange(tagsIn.filter((x) => x !== id), tagsOut)}
            >
              + {name(id)}
            </button>
          ))}
          {tagsOut.map((id) => (
            <button
              key={id}
              type="button"
              className={`chip ${styles.tagExcluded}`}
              aria-label={`Remove excluded tag ${name(id)}`}
              title="Click to remove"
              onClick={() => onChange(tagsIn, tagsOut.filter((x) => x !== id))}
            >
              − {name(id)}
            </button>
          ))}
        </div>
      )}
      <input
        className={styles.tagInput}
        aria-label="Search tags to include or exclude"
        placeholder="add tag…"
        value={term}
        onChange={(e) => setTerm(e.target.value)}
        autoComplete="off"
      />
      {search.isFetching && results.length === 0 && term.trim() ? (
        <p className={styles.hint}>Looking for tags…</p>
      ) : null}
      {results.length > 0 && (
        <ul className={styles.tagResults}>
          {results.map((tag) => (
            <li key={tag.id}>
              <span>{tag.name}</span>
              <button
                type="button"
                aria-label={`Include ${tag.name}`}
                title="Include this tag"
                onClick={() => add(tag, 'in')}
              >
                +
              </button>
              <button
                type="button"
                aria-label={`Exclude ${tag.name}`}
                title="Exclude this tag"
                onClick={() => add(tag, 'out')}
              >
                −
              </button>
            </li>
          ))}
        </ul>
      )}
      {debounced && search.isSuccess && results.length === 0 && term.trim() === debounced ? (
        <p className={styles.hint}>No tags by that name.</p>
      ) : null}
    </div>
  );
}

const TAG_NAMES_KEY = 'rs-tag-names';

function loadTagNames(): Record<string, string> {
  try {
    const raw = window.sessionStorage.getItem(TAG_NAMES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as Record<string, string>;
  } catch {
    return {};
  }
}

export function Search() {
  const [sp, setSp] = useSearchParams();
  const state = useMemo(() => parseSearchParams(sp), [sp]);
  const session = useSession();
  const list = useList();
  const signedIn = session.status === 'ready' && session.canRead;

  const [text, setText] = useState(state.q);
  const committedQ = useRef(state.q);
  const timer = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Arriving without a search means the next thing is typing one. Touch screens
  // are left alone, where focus would throw up the keyboard.
  useEffect(() => {
    if (!committedQ.current && window.matchMedia?.('(pointer: fine)').matches) {
      inputRef.current?.focus({ preventScroll: true });
    }
  }, []);

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [tagNames, setTagNames] = useState<Record<string, string>>(loadTagNames);

  useEffect(() => {
    if (state.q !== committedQ.current) {
      committedQ.current = state.q;
      setText(state.q);
    }
  }, [state.q]);

  useEffect(() => {
    return () => {
      if (timer.current != null) window.clearTimeout(timer.current);
    };
  }, []);

  useEffect(() => {
    if (!filtersOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFiltersOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [filtersOpen]);

  // Typing commits after a pause. Any other change made meanwhile must carry the
  // new text along, and must start from the newest address, not a stale one.
  const latest = useRef({ setSp, text });
  latest.current = { setSp, text };

  const patchState = useCallback((patch: Partial<SearchState>) => {
    if (timer.current != null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    const q = patch.q ?? latest.current.text;
    committedQ.current = q;
    latest.current.setSp(
      (prev) => toSearchParams({ ...parseSearchParams(prev), ...patch, q }),
      { replace: true, preventScrollReset: true },
    );
  }, []);

  function onTextChange(value: string) {
    setText(value);
    if (timer.current != null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => patchState({ q: value, page: 1 }), 300);
  }

  function commitNow(e?: FormEvent) {
    e?.preventDefault();
    patchState({ q: text, page: 1 });
  }

  function tryExample(word: string) {
    setText(word);
    patchState({ q: word, page: 1 });
    inputRef.current?.focus();
  }

  const pathWithParams = useMemo(() => {
    const qs = toSearchParams(state).toString();
    return qs ? `/search?${qs}` : '/search';
  }, [state]);

  const searchTitle = state.q.trim() ? `Search: ${state.q.trim()}` : null;
  usePageTitle(searchTitle ?? 'Search');
  useEffect(() => {
    if (searchTitle) recordVisit({ path: pathWithParams, title: searchTitle, kind: 'search' });
  }, [pathWithParams, searchTitle]);

  const initialPage = state.page;
  const searchable = canSearch(state);
  const searchQuery = useInfiniteQuery({
    queryKey: qk.search(state.kind, {
      q: state.q,
      sort: state.sort,
      f: state.kind === 'vn' ? state.f : null,
      signedIn,
      page: initialPage,
    }),
    enabled: searchable,
    // Keep the last results up while the next ones load, within the same tab.
    placeholderData: (
      previous: InfiniteData<QueryResponse<unknown>, number> | undefined,
      previousQuery,
    ) =>
      previousQuery?.queryKey[1] === state.kind ? previous : undefined,
    initialPageParam: initialPage,
    queryFn: ({ pageParam }) =>
      fetchPage(
        state.kind,
        state.q,
        state.sort,
        state.f,
        pageParam,
        initialPage,
        signedIn,
        signedIn ? list.byVn : undefined,
      ),
    getNextPageParam: (last, all) => (last.more ? initialPage + all.length : undefined),
  });

  const pages = searchable ? searchQuery.data?.pages : undefined;
  const stale = searchQuery.isPlaceholderData;
  const results = useMemo(() => (pages ? pages.flatMap((p) => p.results) : []), [pages]);
  const total = pages?.[0]?.count ?? null;
  const tab = KIND_TABS.find((t) => t.kind === state.kind) ?? KIND_TABS[0];

  const f = state.f;

  function setFilters(patch: Partial<VnFilterState>) {
    patchState({ f: { ...f, ...patch }, page: 1 });
  }

  function toggleLength(n: number) {
    const has = f.length.includes(n);
    setFilters({
      length: has ? f.length.filter((x) => x !== n) : [...f.length, n].sort((a, b) => a - b),
    });
  }

  function toggleCode(key: 'langs' | 'platforms', code: string) {
    const current = f[key];
    const next = current.includes(code) ? current.filter((x) => x !== code) : [...current, code];
    setFilters({ [key]: next } as Partial<VnFilterState>);
  }

  function clearFilters() {
    patchState({ f: { ...DEFAULT_VN_FILTERS }, page: 1 });
  }

  const rememberTag = useCallback((id: string, name: string) => {
    setTagNames((prev) => {
      if (prev[id] === name) return prev;
      const next = { ...prev, [id]: name };
      try {
        window.sessionStorage.setItem(TAG_NAMES_KEY, JSON.stringify(next));
      } catch {
        // storage unavailable
      }
      return next;
    });
  }, []);

  const selectedTagsKey = [...f.tagsIn, ...f.tagsOut].join(',');
  useEffect(() => {
    const missing = [...new Set([...f.tagsIn, ...f.tagsOut])].filter((id) => !tagNames[id]);
    if (missing.length === 0) return;
    let cancelled = false;
    void (async () => {
      for (const id of missing) {
        try {
          const res = await query<Tag>('tag', {
            filters: ['id', '=', id],
            fields: 'id,name',
            results: 1,
          });
          const tag = res.results[0];
          if (tag && !cancelled) rememberTag(tag.id, tag.name);
        } catch {
          // Unknown tag id: it will keep showing as its raw id.
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTagsKey]);

  const sortOptions = SORT_OPTIONS[state.kind];
  const activeTab = !searchable ? '' : searchQuery.isLoading || stale ? 'Searching…' : null;
  const countLabel = activeTab != null
    ? activeTab
    : total != null
      ? `${total.toLocaleString('en-US')} ${total === 1 ? tab.noun : tab.nounPlural}`
      : 'Results';
  const summary = filterSummary(state.q, f, state.kind, signedIn);
  const activeFilters = [
    f.length.length > 0,
    f.ratingMin != null,
    f.votesMin != null || f.votesMax != null,
    f.yearFrom != null || f.yearTo != null,
    f.langs.length > 0,
    f.platforms.length > 0,
    f.tagsIn.length + f.tagsOut.length > 0,
    signedIn && f.hideFinished,
    signedIn && f.onlyWishlist,
  ].filter(Boolean).length;
  const filtersDirty = JSON.stringify(f) !== JSON.stringify(DEFAULT_VN_FILTERS);

  return (
    <div className={`wrap ${styles.top}`}>
      <Textbox name="Search">
        <form onSubmit={commitNow} role="search">
          <div className={styles.inputRow}>
            <input
              ref={inputRef}
              data-search-input
              aria-label="Search VNDB"
              value={text}
              onChange={(e) => onTextChange(e.target.value)}
              placeholder="Who are you looking for? A title, a character, a writer, a tag…"
              autoComplete="off"
            />
            <span className={styles.caret} aria-hidden="true">
              ▼
            </span>
          </div>
        </form>
      </Textbox>

      <div className={styles.kinds} role="tablist" aria-label="Result types">
        {KIND_TABS.map((t) => {
          const active = state.kind === t.kind;
          return (
            <button
              key={t.kind}
              type="button"
              role="tab"
              aria-selected={active}
              className={`${styles.kind} ${active ? styles.kindOn : ''}`}
              onClick={() => patchState({ kind: t.kind, sort: '', page: 1 })}
            >
              {t.label}
              {active && total != null ? <b>{compactCount(total)}</b> : null}
            </button>
          );
        })}
      </div>

      {state.kind === 'vn' && (
        <button
          type="button"
          className={`btn small ${styles.filtersToggle}`}
          aria-expanded={filtersOpen}
          onClick={() => setFiltersOpen((o) => !o)}
        >
          {filtersOpen ? 'Hide filters' : activeFilters > 0 ? `Filters (${activeFilters})` : 'Filters'}
        </button>
      )}

      <div className={`${styles.layout} ${state.kind === 'vn' ? '' : styles.layoutFull}`}>
        {state.kind === 'vn' && filtersOpen && (
          <div
            className={styles.sheetBackdrop}
            aria-hidden="true"
            onClick={() => setFiltersOpen(false)}
          />
        )}
        {state.kind === 'vn' && (
          <aside
            className={`${styles.config} ${filtersOpen ? styles.configOpen : ''}`}
            aria-label="Filters"
          >
            <div className={styles.configHead}>
              <span>Filters</span>
              <div className={styles.configHeadActions}>
                <button
                  type="button"
                  className="btn ghost small"
                  onClick={clearFilters}
                  disabled={!filtersDirty}
                >
                  Reset
                </button>
                <button
                  type="button"
                  className={`btn small ${styles.sheetClose}`}
                  aria-label="Close filters"
                  onClick={() => setFiltersOpen(false)}
                >
                  Done
                </button>
              </div>
            </div>

            <h6>Length</h6>
            <div className="toggles">
              {LENGTHS.map((l) => (
                <button
                  key={l.value}
                  type="button"
                  className={`tg ${f.length.includes(l.value) ? 'on' : ''}`}
                  aria-pressed={f.length.includes(l.value)}
                  onClick={() => toggleLength(l.value)}
                >
                  {l.label}
                </button>
              ))}
            </div>

            <h6>Rating</h6>
            <input
              type="range"
              className={styles.range}
              min={1}
              max={10}
              step={0.5}
              value={f.ratingMin ?? 1}
              aria-label="Minimum rating"
              onChange={(e) => {
                const v = Number(e.target.value);
                setFilters({ ratingMin: v <= 1 ? null : v });
              }}
            />
            <div className={styles.slLab}>
              <span>1</span>
              <span>{f.ratingMin == null ? 'Any rating' : `${f.ratingMin.toFixed(1)}+`}</span>
              <span>10</span>
            </div>

            <h6>Popularity</h6>
            <div className="toggles">
              {POPULARITY.map((p) => {
                const on = f.votesMin === p.min && f.votesMax === p.max;
                return (
                  <button
                    key={p.label}
                    type="button"
                    className={`tg ${on ? 'on' : ''}`}
                    aria-pressed={on}
                    onClick={() =>
                      setFilters(
                        on
                          ? { votesMin: null, votesMax: null }
                          : { votesMin: p.min, votesMax: p.max },
                      )
                    }
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            <h6>Released</h6>
            <div className={styles.years}>
              <YearInput
                label="Year from"
                value={f.yearFrom}
                onCommit={(v) => setFilters({ yearFrom: v })}
              />
              <YearInput
                label="Year to"
                value={f.yearTo}
                onCommit={(v) => setFilters({ yearTo: v })}
              />
            </div>

            <h6>Language</h6>
            <div className="toggles">
              {LANGUAGES.map((code) => (
                <button
                  key={code}
                  type="button"
                  className={`tg ${f.langs.includes(code) ? 'on' : ''}`}
                  aria-pressed={f.langs.includes(code)}
                  onClick={() => toggleCode('langs', code)}
                >
                  {langName(code)}
                </button>
              ))}
            </div>

            <h6>Platform</h6>
            <div className="toggles">
              {PLATFORMS.map((code) => (
                <button
                  key={code}
                  type="button"
                  className={`tg ${f.platforms.includes(code) ? 'on' : ''}`}
                  aria-pressed={f.platforms.includes(code)}
                  onClick={() => toggleCode('platforms', code)}
                >
                  {platformName(code)}
                </button>
              ))}
            </div>

            <h6>Tags</h6>
            <TagPicker
              tagsIn={f.tagsIn}
              tagsOut={f.tagsOut}
              names={tagNames}
              onRemember={rememberTag}
              onChange={(tagsIn, tagsOut) => setFilters({ tagsIn, tagsOut })}
            />

            <h6>Your list</h6>
            <div className="toggles">
              <button
                type="button"
                className={`tg ${f.hideFinished && signedIn ? 'on' : ''} ${signedIn ? '' : styles.tgDisabled}`}
                aria-pressed={f.hideFinished && signedIn}
                disabled={!signedIn}
                title={signedIn ? 'Hide VNs labelled Finished (2)' : 'Connect your VNDB account in Config'}
                onClick={() => setFilters({ hideFinished: !f.hideFinished })}
              >
                Hide finished
              </button>
              <button
                type="button"
                className={`tg ${f.onlyWishlist && signedIn ? 'on' : ''} ${signedIn ? '' : styles.tgDisabled}`}
                aria-pressed={f.onlyWishlist && signedIn}
                disabled={!signedIn}
                title={signedIn ? 'Only VNs labelled Wishlist (5)' : 'Connect your VNDB account in Config'}
                onClick={() => setFilters({ onlyWishlist: !f.onlyWishlist })}
              >
                Only wishlist
              </button>
            </div>
            {!signedIn && (
              <p className={styles.hint}>
                <Link className="link" to="/config">
                  Connect your VNDB account
                </Link>{' '}
                to filter by your list.
              </p>
            )}
          </aside>
        )}

        <div>
          <div className={styles.resbar}>
            <span>{countLabel}</span>
            <div className={styles.sort}>
              {sortOptions.length > 1 &&
                sortOptions.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`tg ${state.sort === opt.value ? 'on' : ''}`}
                    aria-pressed={state.sort === opt.value}
                    onClick={() => patchState({ sort: opt.value, page: 1 })}
                  >
                    {opt.label}
                  </button>
                ))}
              <button
                type="button"
                className={`tg ${state.view === 'grid' ? 'on' : ''}`}
                aria-label="Grid view"
                aria-pressed={state.view === 'grid'}
                onClick={() => patchState({ view: 'grid' })}
              >
                ⊞
              </button>
              <button
                type="button"
                className={`tg ${state.view === 'list' ? 'on' : ''}`}
                aria-label="List view"
                aria-pressed={state.view === 'list'}
                onClick={() => patchState({ view: 'list' })}
              >
                ☰
              </button>
            </div>
          </div>

          {searchable && (
            <p className={styles.yuzu}>
              <b>Yuzu:</b> {summary}
            </p>
          )}

          {!searchable ? (
            <Textbox name="Yuzu" className={styles.empty}>
              <p>{START_NOTES[state.kind]?.text}</p>
              <div className={styles.examples}>
                {START_NOTES[state.kind]?.examples.map((word) => (
                  <button
                    key={word}
                    type="button"
                    className="btn small"
                    onClick={() => tryExample(word)}
                  >
                    {word}
                  </button>
                ))}
                {state.kind === 'release' && (
                  <button
                    type="button"
                    className="btn small"
                    onClick={() => patchState({ sort: 'released', page: 1 })}
                  >
                    Browse the newest
                  </button>
                )}
              </div>
            </Textbox>
          ) : searchQuery.isError ? (
            <div className="error-box" role="alert">
              <p>
                VNDB didn&apos;t answer that search.{' '}
                {searchQuery.error instanceof Error ? searchQuery.error.message : ''}
              </p>
              <button
                type="button"
                className="btn small"
                onClick={() => void searchQuery.refetch()}
              >
                Retry
              </button>
            </div>
          ) : searchQuery.isLoading ? (
            <p className="muted" style={{ fontSize: 13 }}>
              Searching VNDB…
            </p>
          ) : results.length === 0 ? (
            <Textbox name="Yuzu" className={styles.empty}>
              <p>
                Nothing matched that.{' '}
                {filtersDirty
                  ? "Loosen a filter or two and I'll look again."
                  : 'Try a different word.'}
              </p>
              {filtersDirty && (
                <button type="button" className="btn small" onClick={clearFilters}>
                  Clear filters
                </button>
              )}
            </Textbox>
          ) : (
            <div className={stale ? styles.stale : undefined} aria-busy={stale}>
              <Results
                kind={state.kind}
                items={results}
                view={state.view}
                byVn={signedIn ? list.byVn : undefined}
              />
              {searchQuery.hasNextPage && (
                <div className={styles.loadMore}>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => void searchQuery.fetchNextPage()}
                    disabled={searchQuery.isFetchingNextPage}
                  >
                    {searchQuery.isFetchingNextPage ? 'Loading more…' : 'Load more'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
