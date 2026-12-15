import { describe, expect, it } from 'vitest';
import { activeLyricPage, lyricBounds, lyricPages, videoFrameCount, videoSpeed, videoTapeAudioArgs } from './videoLyrics';
import { EXTRA_VIDEO_PRESETS, isExtraVideoPreset } from './videoPresets';

describe('bounded video lyrics', () => {
  const measure = (text: string) => Array.from(text).length * 10;
  it('splits long lines into readable pages without losing words', () => {
    const text = 'We do not talk anymore but the music keeps playing all night';
    const pages = lyricPages(text, 150, measure);
    expect(pages.length).toBeGreaterThan(1);
    expect(pages.map(page => page.text).join(' ')).toBe(text);
    for (const page of pages) {
      expect(measure(page.text)).toBeLessThanOrEqual(150);
      expect(text.slice(page.start, page.end)).toBe(page.text);
    }
    expect(activeLyricPage(pages, 0)).toBe(0);
    expect(activeLyricPage(pages, pages[0].end)).toBe(1);
    expect(activeLyricPage(pages, text.length)).toBe(pages.length - 1);
  });
  it('splits an overlong word without discarding characters', () => {
    const text = 'supercalifragilistic';
    const pages = lyricPages(text, 50, measure);
    expect(pages.map(page => page.text).join('')).toBe(text);
    expect(pages.every(page => measure(page.text) <= 50)).toBe(true);
  });
  it('reserves portrait margins and keeps enlarged text inside the frame', () => {
    const b = lyricBounds(1080, 1920, 1070, 1900, 160, true);
    expect(b.size).toBe(160);
    expect(b.maxWidth + b.padding * 2).toBeLessThanOrEqual(b.right - b.left + .0001);
    expect(b.y + b.size * 1.6).toBeLessThanOrEqual(b.bottom + .0001);
    expect(b.bottom).toBeLessThan(1920);
  });
  it('does not produce negative widths at normal export sizes', () => {
    for (const [w, h] of [[1080,1080], [1080,1920], [1920,1080]]) {
      expect(lyricBounds(w,h,0,0,160,h>w,3).maxWidth).toBeGreaterThan(0);
    }
  });
});

describe('retimed export', () => {
  it('generates the correct number of frames for slow and fast songs', () => {
    expect(videoFrameCount(180, 30, 1)).toBe(5400);
    expect(videoFrameCount(180, 30, 1.5)).toBe(3600);
    expect(videoFrameCount(180, 30, .5)).toBe(10800);
  });
  it('limits speed to the supported pitch-preserving tempo range', () => {
    expect(videoSpeed(0)).toBe(.5);
    expect(videoSpeed(10)).toBe(2);
    expect(videoSpeed(NaN)).toBe(1);
  });
  it('exposes sixteen distinct new effects', () => {
    expect(new Set(EXTRA_VIDEO_PRESETS).size).toBe(16);
    expect(isExtraVideoPreset('Musical Rain')).toBe(true);
    expect(isExtraVideoPreset('NCS Circle')).toBe(false);
  });
});

describe('tape-style video speed', () => {
  it('changes sample rate and pitch together, not tempo alone', () => {
    expect(videoTapeAudioArgs(.5)).toEqual(['-af','aresample=48000,asetrate=24000,aresample=48000']);
    expect(videoTapeAudioArgs(1)).toEqual([]);
    expect(videoTapeAudioArgs(1.25)).toEqual(['-af','aresample=48000,asetrate=60000,aresample=48000']);
    expect(videoTapeAudioArgs(2)).toEqual(['-af','aresample=48000,asetrate=96000,aresample=48000']);
  });
});
