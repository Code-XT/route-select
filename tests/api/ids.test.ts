import { describe, expect, it } from 'vitest';
import { entityPath, parseVndbId } from '../../src/api/ids';

describe('ids', () => {
  it('maps supported vndbids to entity paths', () => {
    expect(entityPath('v17')).toBe('/v/17');
    expect(entityPath('c5')).toBe('/c/5');
    expect(entityPath('r1')).toBe('/r/1');
    expect(entityPath('s12')).toBe('/s/12');
    expect(entityPath('p3')).toBe('/p/3');
    expect(entityPath('g7')).toBe('/g/7');
    expect(entityPath('i9')).toBe('/i/9');
  });

  it('returns null for unsupported and invalid ids', () => {
    expect(entityPath('d9')).toBeNull();
    expect(entityPath('u3')).toBeNull();
    expect(entityPath('x1')).toBeNull();
    expect(entityPath('17')).toBeNull();
    expect(parseVndbId('x1')).toBeNull();
  });

  it('parses ids', () => {
    expect(parseVndbId('v17')).toEqual({ kind: 'v', num: 17 });
    expect(parseVndbId('u3')).toEqual({ kind: 'u', num: 3 });
  });
});
