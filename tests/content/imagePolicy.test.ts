import { describe, expect, it } from 'vitest';
import { imagePolicy } from '../../src/content/imagePolicy';
import { DEFAULT_SETTINGS } from '../../src/settings/settings';

const settings = DEFAULT_SETTINGS;

describe('imagePolicy', () => {
  it.each([
    [0, 0, 'show'],
    [0.4, 0.9, 'show'],
    [0.5, 0, 'blur'],
    [1.4, 1.4, 'blur'],
    [1.5, 0, 'hide'],
    [0, 1.5, 'hide'],
  ] as const)('(%f, %f) -> %s', (sexual, violence, expected) => {
    expect(imagePolicy({ sexual, violence }, settings)).toBe(expected);
  });

  it('returns hide for null images', () => {
    expect(imagePolicy(null, settings)).toBe('hide');
  });

  it('respects custom thresholds', () => {
    expect(imagePolicy({ sexual: 1.2, violence: 0 }, { ...settings, sexualShowBelow: 2 })).toBe(
      'show',
    );
  });

  it('hide-all-non-safe style thresholds (blur == show) never blur', () => {
    const s = { ...settings, sexualBlurBelow: settings.sexualShowBelow, violenceBlurBelow: settings.violenceShowBelow };
    expect(imagePolicy({ sexual: 0.6, violence: 0 }, s)).toBe('hide');
    expect(imagePolicy({ sexual: 0.2, violence: 0 }, s)).toBe('show');
  });
});
