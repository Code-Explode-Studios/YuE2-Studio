import { describe, expect, it } from 'vitest';
import { getCurrentLrcIndex, getPreviewLrcIndex, parseLrc } from './lrc-parser';

describe('karaoke lyric preview', () => {
  const lines = parseLrc('[00:05.00]First line\n[00:10.00]Second line');
  it('shows lyrics one second before their actual time', () => {
    expect(getPreviewLrcIndex(lines, 3.99)).toBe(-1);
    expect(getPreviewLrcIndex(lines, 4)).toBe(0);
    expect(getPreviewLrcIndex(lines, 9)).toBe(1);
    expect(getCurrentLrcIndex(lines, 9)).toBe(0);
    expect(lines[1].time).toBe(10);
  });
  it('keeps one wall-clock second of lead at changed playback speeds', () => {
    expect(getPreviewLrcIndex(lines, 8, 2)).toBe(1);
    expect(getPreviewLrcIndex(lines, 9.5, .5)).toBe(1);
    expect(getPreviewLrcIndex(lines, 9.49, .5)).toBe(0);
  });
  it('handles invalid rate and an empty lyric file', () => {
    expect(getPreviewLrcIndex(lines, 4, NaN)).toBe(0);
    expect(getPreviewLrcIndex([], 10)).toBe(-1);
  });
});
