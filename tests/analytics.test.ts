import { describe, expect, it } from 'vitest';
import { cleanUrl, countedPage } from '../src/analytics';

describe('analytics', () => {
  it('counts VNDB entries by kind and id', () => {
    expect(countedPage('/v/2002')).toEqual({ route: '/v/[id]', path: '/v/2002' });
  });

  it('drops search words, filters, list labels and unknown addresses', () => {
    expect(cleanUrl('https://x.test/search?q=private+words&vmin=3#top')).toBe('https://x.test/search');
    expect(cleanUrl('https://x.test/list/12')).toBe('https://x.test/list');
    expect(cleanUrl('https://x.test/someone@mail.test')).toBe('https://x.test/not-found');
  });
});
