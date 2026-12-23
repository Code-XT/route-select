import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, SETTINGS_KEY, getSettings, updateSettings } from '../../src/settings/settings';

describe('settings', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('returns defaults with no stored value', () => {
    expect(getSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('round-trips through localStorage', () => {
    updateSettings({ spoilerLevel: 2, textSpeed: 'instant' });
    expect(getSettings().spoilerLevel).toBe(2);
    expect(getSettings().textSpeed).toBe('instant');
  });

  it('merges defaults for missing keys', () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ textSpeed: 'fast' }));
    const s = getSettings();
    expect(s.textSpeed).toBe('fast');
    expect(s.sexualShowBelow).toBe(DEFAULT_SETTINGS.sexualShowBelow);
    expect(s.rememberToken).toBe(true);
  });

  it('survives malformed storage', () => {
    localStorage.setItem(SETTINGS_KEY, '{not json');
    expect(getSettings()).toEqual(DEFAULT_SETTINGS);
  });
});
