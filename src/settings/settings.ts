import { useCallback, useEffect, useState } from 'react';

export interface Settings {
  sexualShowBelow: number;
  sexualBlurBelow: number;
  violenceShowBelow: number;
  violenceBlurBelow: number;
  spoilerLevel: 0 | 1 | 2;
  textSpeed: 'slow' | 'normal' | 'fast' | 'instant';
  reduceMotion: boolean;
  rememberToken: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  sexualShowBelow: 0.5,
  sexualBlurBelow: 1.5,
  violenceShowBelow: 1,
  violenceBlurBelow: 1.5,
  spoilerLevel: 0,
  textSpeed: 'normal',
  reduceMotion: false,
  rememberToken: true,
};

export const SETTINGS_KEY = 'rs-settings-v1';
const CHANGE_EVENT = 'rs-settings-change';

function storage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch {
    // unavailable
  }
  return null;
}

export function getSettings(): Settings {
  const store = storage();
  if (!store) return { ...DEFAULT_SETTINGS };
  try {
    const raw = store.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<Settings>;
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function updateSettings(patch: Partial<Settings>): Settings {
  const next = { ...getSettings(), ...patch };
  const store = storage();
  store?.setItem(SETTINGS_KEY, JSON.stringify(next));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }
  return next;
}

export function useSettings(): [Settings, (patch: Partial<Settings>) => void] {
  const [settings, setSettings] = useState<Settings>(() => getSettings());

  useEffect(() => {
    const sync = () => setSettings(getSettings());
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const update = useCallback((patch: Partial<Settings>) => {
    updateSettings(patch);
  }, []);

  return [settings, update];
}
