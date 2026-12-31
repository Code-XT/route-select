import { describe, expect, it } from 'vitest';
import type { Release } from '../../src/api/types';
import {
  getLinks,
  groupOf,
  isOut,
  preferredLanguage,
  sortForReader,
  verdict,
} from '../../src/pages/vn/releaseModel';

const TODAY = '2026-12-31';

function rel(id: string, over: Partial<Release> & { rtype?: string; mtl?: boolean; lang?: string } = {}): Release {
  const { rtype = 'complete', mtl = false, lang = 'en', ...rest } = over;
  return {
    id,
    title: id,
    alttitle: null,
    languages: [{ lang, title: null, latin: null, mtl, main: true }],
    platforms: ['win'],
    released: '2014-03-31',
    minage: null,
    uncensored: null,
    official: true,
    patch: false,
    freeware: false,
    vns: [{ id: 'v1', title: 'x', rtype }],
    ...rest,
  } as Release;
}
const say = (...r: Release[]) => verdict(r, 'v1', 'en', TODAY);

describe('release model', () => {
  it('answers whether the VN can be read, best route first', () => {
    expect(say(rel('a'), rel('b', { official: false }))).toBe('Yes, officially in English on Windows.');
    expect(say(rel('a', { official: false }))).toBe('Yes, in an unofficial English version on Windows.');
    expect(say(rel('a', { official: false, patch: true }))).toMatch(/patch on Windows\. You need the original/);
    expect(say(rel('a', { mtl: true, official: false }))).toBe('Only machine translated into English.');
    expect(say(rel('a', { rtype: 'partial' }))).toMatch(/partly/);
    expect(say(rel('a', { released: 'TBA' }))).toMatch(/^Not yet/);
    expect(say(rel('a', { rtype: 'trial' }))).toBe('Only a trial in English.');
  });

  it('answers for the chosen device and mentions a patch beside a fan version', () => {
    const list = [
      rel('fan', { official: false, platforms: ['psv'] }),
      rel('patch', { official: false, patch: true }),
    ];
    expect(verdict(list, 'v1', 'en', TODAY)).toBe(
      'Yes, in an unofficial English version on PS Vita. There is also a patch for the original on Windows.',
    );
    expect(verdict(list, 'v1', 'en', TODAY, 'win')).toBe(
      'Yes, with an English patch on Windows. You need the original game too.',
    );
  });

  it('handles partial and missing dates', () => {
    expect(isOut('2026', TODAY)).toBe(true);
    expect(isOut('2027-01', TODAY)).toBe(false);
    expect(isOut('TBA', TODAY)).toBe(false);
    expect(isOut(null, TODAY)).toBe(false);
    expect(groupOf(rel('a', { released: '2027' }), 'v1', TODAY)).toBe('upcoming');
  });

  it('picks a language from the saved choice, then the browser, then English', () => {
    const all = ['ja', 'en', 'zh-Hans', 'pt-br'];
    expect(preferredLanguage(all, 'ja', ['en-US'])).toBe('ja');
    expect(preferredLanguage(all, 'ko', ['zh-CN'])).toBe('zh-Hans');
    expect(preferredLanguage(all, null, ['pt-BR'])).toBe('pt-br');
    expect(preferredLanguage(all, null, ['fr'])).toBe('en');
    expect(preferredLanguage(['ja'], null, ['fr'])).toBe('ja');
  });

  it('puts official and recent editions first', () => {
    const list = [
      rel('fan', { official: false, released: '2020' }),
      rel('old', { released: '2005' }),
      rel('new', { released: '2018-01-01' }),
    ];
    expect(sortForReader(list, 'en').map((r) => r.id)).toEqual(['new', 'old', 'fan']);
  });

  it('lists stores before the website and drops unsafe links', () => {
    const link = (label: string, url = 'https://x.test') => ({ label, url, name: '', id: '' });
    expect(
      getLinks([
        link('Official website'),
        link('SteamDB'),
        link('Steam'),
        link('Bad', 'javascript:alert(1)'),
      ]).map((l) => l.label),
    ).toEqual(['Steam', 'Official website']);
  });
});
