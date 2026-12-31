const PLATFORM_FLAGS: Record<string, string> = {
  win: 'WIN',
  lin: 'LIN',
  mac: 'MAC',
  swi: 'NSW',
  ps2: 'PS2',
  ps3: 'PS3',
  ps4: 'PS4',
  ps5: 'PS5',
  psp: 'PSP',
  psv: 'VITA',
  xbo: 'XBO',
  xbs: 'XBS',
  and: 'AND',
  ios: 'IOS',
  web: 'WEB',
  dos: 'DOS',
  oth: 'OTH',
};

export function platformFlag(code: string): string {
  return PLATFORM_FLAGS[code] ?? code.toUpperCase();
}

const RELATION_LABELS: Record<string, string> = {
  seq: 'SEQUEL',
  preq: 'PREQUEL',
  set: 'SAME SETTING',
  alt: 'ALTERNATIVE SETTING',
  char: 'SHARES CHARACTERS',
  side: 'SIDE STORY',
  par: 'PARENT STORY',
  ser: 'SAME SERIES',
  fan: 'FANDISC',
  orig: 'ORIGINAL GAME',
  mov: 'MOTION ANIME',
  share: 'SHARES CAST',
  dbg: 'SAME BACKGROUND',
  ic: 'INCLUDES',
};

export function relationLabel(code: string): string {
  return RELATION_LABELS[code] ?? code.toUpperCase();
}

export function minageLabel(minage?: number | null): string {
  if (minage == null) return '—';
  if (minage === 0) return 'All ages';
  return `${minage}+`;
}

const STAFF_ROLE_LABELS: Record<string, string> = {
  scenario: 'scenario',
  art: 'art',
  music: 'music',
  songs: 'songs',
  chara: 'character design',
  chardesign: 'character design',
  director: 'director',
  voice: 'voice',
  translator: 'translator',
  editor: 'editor',
  qc: 'quality check',
  debug: 'debugging',
  eng: 'engine',
  sys: 'system',
};

export function staffRoleLabel(role: string): string {
  const key = role.toLowerCase();
  return STAFF_ROLE_LABELS[key] ?? key.replace(/_/g, ' ');
}

/** "ja" -> "Japanese"; codes the browser doesn't know are shown as they are. */
export function languageName(code: string): string {
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) ?? code;
  } catch {
    return code;
  }
}

const TAG_CATEGORIES: Record<string, string> = {
  cont: 'Content',
  ero: 'Sexual content',
  tech: 'Technical',
};

export function tagCategoryLabel(code: string): string {
  return TAG_CATEGORIES[code] ?? code;
}

const VOICED = ['', 'Not voiced', 'Ero scenes only', 'Partially', 'Fully'];

export function voicedLabel(voiced?: number | null): string {
  return voiced == null ? '' : (VOICED[voiced] ?? '');
}
