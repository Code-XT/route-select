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

const PLATFORM_LABELS: Record<string, string> = {
  win: 'Windows', lin: 'Linux', mac: 'macOS', dos: 'DOS', web: 'Browser',
  and: 'Android', ios: 'iOS', mob: 'Mobile', bdp: 'Blu-ray player', dvd: 'DVD player',
  swi: 'Switch', sw2: 'Switch 2', wii: 'Wii', wiu: 'Wii U', n3d: '3DS', nds: 'DS',
  gba: 'Game Boy Advance', gbc: 'Game Boy Color', nes: 'Famicom', sfc: 'Super Famicom',
  ps1: 'PlayStation', ps2: 'PS2', ps3: 'PS3', ps4: 'PS4', ps5: 'PS5', psp: 'PSP', psv: 'PS Vita',
  xb1: 'Xbox', xb3: 'Xbox 360', xbo: 'Xbox One', xxs: 'Xbox Series X/S',
  drc: 'Dreamcast', sat: 'Saturn', scd: 'Sega CD', smd: 'Mega Drive',
  p88: 'PC-88', p98: 'PC-98', pce: 'PC Engine', pcf: 'PC-FX', fm7: 'FM-7', fm8: 'FM-8',
  fmt: 'FM Towns', msx: 'MSX', x1s: 'Sharp X1', x68: 'X68000', tdo: '3DO',
  vnd: 'VNDS', oth: 'Other',
};

/** Full platform name, for places with room to say it. */
export function platformLabel(code: string): string {
  return PLATFORM_LABELS[code] ?? code.toUpperCase();
}
