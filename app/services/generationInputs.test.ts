import { describe, expect, it } from 'vitest';
import { generationCount, pinnedGenerationSeed } from './generationInputs';

describe('generation inputs', () => {
  it.each([
    ['', 8, 1], ['7', 2, 2], ['3.9', 8, 3], ['0', 8, 1],
    ['-3', 8, 1], ['NaN', 8, 1], [undefined, 8, 1], [9, 9, 9],
    [3, 0, 1], [3, NaN, 1], ['999', 9, 9],
  ])('normalizes count %s with limit %s to %s', (value, maximum, expected) => {
    expect(generationCount(value, Number(maximum))).toBe(expected);
  });

  it.each([0, '0', 42, '42', Number.MAX_SAFE_INTEGER])('retains exact pinned seed %s', value => {
    expect(pinnedGenerationSeed(value)).toBe(Number(value));
  });

  it.each(['', ' ', '-1', -2, '1.5', Infinity, NaN, '9007199254740992', undefined, null, true])
    ('treats %s as an unpinned seed', value => {
      expect(pinnedGenerationSeed(value)).toBeUndefined();
    });
});
