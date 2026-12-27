import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { KanaError } from '../api/kana';
import { entityPath } from '../api/ids';
import { getRelease, qk } from '../api/queries';
import { BBCode } from '../bbcode/Render';
import { minageLabel, platformFlag } from '../content/labels';
import { Cover } from '../ui/Cover';
import { NotFound } from './NotFound';
import { EntityError, EntityLoading, ExternalLinks, ProfileLayout } from './entity/ProfileLayout';
import styles from './entity/entity.module.css';

const MEDIUM_LABELS: Record<string, string> = {
  cd: 'CD',
  dvd: 'DVD',
  gd: 'GD-ROM',
  bluray: 'Blu-ray',
  download: 'Download',
  cart: 'Cartridge',
  floppy: 'Floppy',
  umd: 'UMD',
  md: 'Memory card',
  mdd: 'Memory card',
  mem: 'Memory card',
  hdd: 'Hard drive',
  other: 'Other',
};

function releaseFlags(release: {
  official?: boolean;
  patch?: boolean;
  freeware?: boolean;
  uncensored?: boolean | null;
  has_ero?: boolean;
}) {
  const flags: string[] = [];
  if (release.official) flags.push('official');
  if (release.patch) flags.push('patch');
  if (release.freeware) flags.push('freeware');
  if (release.uncensored) flags.push('uncensored');
  if (release.has_ero) flags.push('18+');
  return flags;
}

export function Release() {
  const params = useParams<{ n: string }>();
  const n = params.n ?? '';
  const id = `r${n}`;

  const { data: release, isLoading, isError, error, refetch } = useQuery({
    queryKey: qk.release(id),
    queryFn: () => getRelease(id),
    enabled: n.length > 0,
    staleTime: 30 * 60 * 1000,
  });

  if (isLoading) return <EntityLoading label="Opening the release file…" />;
  if ((error instanceof KanaError && error.status === 404) || (!isError && !release)) {
    return <NotFound />;
  }
  if (isError || !release) {
    return (
      <EntityError
        title="That release couldn't be loaded."
        message={error instanceof Error ? error.message : ''}
        onRetry={() => void refetch()}
      />
    );
  }

  const langs = release.languages ?? [];
  const mainLang = langs.find((l) => l.main) ?? langs[0];
  const flags = releaseFlags(release);
  const images = release.images ?? [];

  const facts: { label: string; value: string }[] = [
    { label: 'RELEASED', value: release.released ?? 'unreleased' },
    { label: 'AGE', value: minageLabel(release.minage) },
    {
      label: 'MEDIUM',
      value: (release.media ?? [])
        .map((m) => `${MEDIUM_LABELS[m.medium] ?? m.medium}${m.qty > 1 ? ` ×${m.qty}` : ''}`)
        .join(', '),
    },
    {
      label: 'RESOLUTION',
      value: Array.isArray(release.resolution)
        ? release.resolution.join('×')
        : (release.resolution ?? ''),
    },
    { label: 'ENGINE', value: release.engine ?? '' },
    {
      label: 'VOICED',
      value:
        release.voiced != null
          ? Array.isArray(release.voiced)
            ? release.voiced.join(', ')
            : String(release.voiced)
          : '',
    },
    { label: 'EDITION', value: flags.join(' · ') },
  ].filter((f) => f.value !== '' && f.value !== '—');

  return (
    <ProfileLayout
      kicker="RELEASE"
      name={release.title}
      original={release.alttitle}
      image={images[0] ?? null}
      roleLine={
        <>
          {langs.map((l) => (
            <span key={l.lang} className={styles.flag}>
              {l.lang.toUpperCase()}
            </span>
          ))}
          {(release.platforms ?? []).map((p) => (
            <span key={p} className={styles.flag}>
              {platformFlag(p)}
            </span>
          ))}
        </>
      }
      after={
        <>
          {images.length > 1 && (
            <section className={styles.section} aria-label="Release images">
              <h2 className="sec">
                <small>GALLERY</small>
                Package &amp; screenshots
              </h2>
              <div className={styles.releaseImages}>
                {images.map((img) => (
                  <Cover key={img.id} image={img} alt={release.title} ratio="16/9" />
                ))}
              </div>
            </section>
          )}

          {(release.vns ?? []).length > 0 && (
            <section className={styles.section} aria-label="Visual novels">
              <h2 className="sec">
                <small>CONTAINS</small>
                Visual novels
              </h2>
              <div className={styles.grid}>
                {(release.vns ?? []).map((vn) => (
                  <Link
                    key={vn.id}
                    className={styles.plaque}
                    to={entityPath(vn.id) ?? `/v/${vn.id.replace(/^v/, '')}`}
                  >
                    <span className="kicker">{vn.rtype ? vn.rtype.toUpperCase() : 'VISUAL NOVEL'}</span>
                    <h4>{vn.title}</h4>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {(release.producers ?? []).length > 0 && (
            <section className={styles.section} aria-label="Producers">
              <h2 className="sec">
                <small>PRODUCERS</small>
                Made by
              </h2>
              <div className={styles.grid}>
                {(release.producers ?? []).map((p) => (
                  <Link
                    key={p.id}
                    className={styles.plaque}
                    to={entityPath(p.id) ?? `/p/${p.id.replace(/^p/, '')}`}
                  >
                    <span className="kicker">
                      {[p.developer ? 'DEVELOPER' : null, p.publisher ? 'PUBLISHER' : null]
                        .filter(Boolean)
                        .join(' · ') || 'PRODUCER'}
                    </span>
                    <h4>{p.name}</h4>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </>
      }
    >
      {mainLang?.title && mainLang.title !== release.title && (
        <p className={styles.role} style={{ marginTop: 10 }}>
          Released as {mainLang.title}
        </p>
      )}
      <div className={styles.releaseFacts}>
        {facts.map((f) => (
          <span key={f.label}>
            <b>{f.label}</b>
            {f.value}
          </span>
        ))}
      </div>
      {release.notes && (
        <div className={styles.desc}>
          <BBCode source={release.notes} />
        </div>
      )}
      <ExternalLinks links={release.extlinks} />
    </ProfileLayout>
  );
}
