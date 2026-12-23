import { describe, expect, it } from 'vitest';
import { parseBBCode } from '../../src/bbcode/parse';

describe('parseBBCode', () => {
  it('parses simple formatting', () => {
    expect(parseBBCode('[b]x[/b]')).toEqual([
      { type: 'b', children: [{ type: 'text', text: 'x' }] },
    ]);
  });

  it('parses url with attribute', () => {
    expect(parseBBCode('[url=/c123]Haru[/url]')).toEqual([
      {
        type: 'url',
        href: '/c123',
        children: [{ type: 'text', text: 'Haru' }],
      },
    ]);
  });

  it('turns bare vndbids into idlinks at word boundaries', () => {
    const nodes = parseBBCode('see v17 and v4.4, not nov17');
    expect(nodes).toEqual([
      { type: 'text', text: 'see ' },
      { type: 'idlink', id: 'v17' },
      { type: 'text', text: ' and ' },
      { type: 'idlink', id: 'v4.4' },
      { type: 'text', text: ', not nov17' },
    ]);
  });

  it('keeps raw contents literal', () => {
    expect(parseBBCode('[raw][b]x[/b][/raw]')).toEqual([{ type: 'text', text: '[b]x[/b]' }]);
  });

  it('keeps code contents literal in a code node', () => {
    expect(parseBBCode('[code][b]x[/b][/code]')).toEqual([
      { type: 'code', text: '[b]x[/b]' },
    ]);
  });

  it('keeps unclosed spoiler as literal text', () => {
    expect(parseBBCode('[spoiler]twist')).toEqual([{ type: 'text', text: '[spoiler]twist' }]);
  });

  it('keeps stray closing tags literal', () => {
    expect(parseBBCode('a[/b]c')).toEqual([{ type: 'text', text: 'a[/b]c' }]);
  });

  it('parses nested tags', () => {
    expect(parseBBCode('[b]a[i]b[/i]c[/b]')).toEqual([
      {
        type: 'b',
        children: [
          { type: 'text', text: 'a' },
          { type: 'i', children: [{ type: 'text', text: 'b' }] },
          { type: 'text', text: 'c' },
        ],
      },
    ]);
  });

  it('turns newlines into br and bare urls into url nodes', () => {
    const nodes = parseBBCode('a\nhttps://example.com/x b');
    expect(nodes[0]).toEqual({ type: 'text', text: 'a' });
    expect(nodes[1]).toEqual({ type: 'br' });
    expect(nodes[2]).toEqual({
      type: 'url',
      href: 'https://example.com/x',
      children: [{ type: 'text', text: 'https://example.com/x' }],
    });
  });

  it('parses javascript urls without crashing', () => {
    const nodes = parseBBCode('[url=javascript:alert(1)]x[/url]');
    expect(nodes).toEqual([
      { type: 'url', href: 'javascript:alert(1)', children: [{ type: 'text', text: 'x' }] },
    ]);
  });
});
