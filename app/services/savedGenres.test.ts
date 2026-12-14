// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { saveGenre, savedGenres, updateSavedGenre, removeSavedGenre } from './savedGenres';

beforeEach(() => localStorage.clear());

describe('saved genres', () => {
  it('preserves full style text and source notes', () => {
    const prompt = 'Rock and roll, 110 BPM, warm vocals\nAnalog guitar, live drums';
    const { genre } = saveGenre({ style: prompt, sourceTitle: 'Test song', note: 'Great vocal sound' });
    expect(savedGenres()).toEqual([genre]);
    expect(genre.style).toBe(prompt);
    expect(genre.note).toBe('Great vocal sound');
    expect(genre.sourceTitle).toBe('Test song');
    expect(JSON.parse(localStorage.getItem('studio.savedGenres.v1')!)[0].style).toBe(prompt);
  });
  it('does not duplicate the same prompt', () => {
    const first = saveGenre({ style: 'Rock, warm guitar' });
    const second = saveGenre({ style: ' Rock, warm guitar ' });
    expect(second.created).toBe(false);
    expect(second.genre.id).toBe(first.genre.id);
    expect(savedGenres()).toHaveLength(1);
  });
  it('edits a recipe without changing its identity and removes it', () => {
    const { genre } = saveGenre({ style: 'Jazz' });
    updateSavedGenre(genre.id, { name: 'Late night jazz', style: 'Jazz, brushed drums', note: 'Use this' });
    expect(savedGenres()[0]).toMatchObject({ id: genre.id, name: 'Late night jazz', style: 'Jazz, brushed drums' });
    removeSavedGenre(genre.id);
    expect(savedGenres()).toEqual([]);
  });
  it('rejects blank prompts and recovers from malformed storage', () => {
    expect(() => saveGenre({ style: '  ' })).toThrow();
    localStorage.setItem('studio.savedGenres.v1', '{invalid');
    expect(savedGenres()).toEqual([]);
  });
});
