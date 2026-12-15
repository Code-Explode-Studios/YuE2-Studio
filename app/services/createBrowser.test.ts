import { describe, expect, it } from 'vitest';
import type { Playlist, Song } from '../types';
import { createBrowserCollections, createBrowserSongs } from './createBrowser';

const album: Playlist = { id: 'album-1', name: 'Sexual Healing', kind: 'album', songIds: ['two', 'one'] };
const playlist: Playlist = { id: 'list-1', name: 'Favorites', songIds: ['three'] };
const track = (id: string, fields: Partial<Song> = {}): Song => ({
  id, title: id, lyrics: '', style: '', coverUrl: '', duration: '3:00',
  createdAt: new Date(0), tags: [], ...fields,
});
const songs = [track('job-1', { isGenerating: true, playlistId: album.id }), track('one'), track('two'), track('three'),
  track('job-2', { isGenerating: true, playlistId: playlist.id })];

describe('Create collection navigation', () => {
  it('always shows the entire library in All songs even if an album is the generation destination', () => {
    const collections = createBrowserCollections('songs', [album, playlist]);
    const rememberedAlbum = collections.find(entry => entry.id === album.id);
    expect(rememberedAlbum).toBeUndefined();
    expect(createBrowserSongs(songs, rememberedAlbum)).toBe(songs);
  });

  it('shows only the opened collection and its own pending generations', () => {
    expect(createBrowserSongs(songs, album).map(song => song.id)).toEqual(['job-1', 'two', 'one']);
    expect(createBrowserSongs(songs, playlist).map(song => song.id)).toEqual(['job-2', 'three']);
  });

  it('returns to the collection grid without inheriting another collection or destination', () => {
    const collections = createBrowserCollections('albums', [album, playlist]);
    expect(collections).toEqual([album]);
    expect(collections.find(entry => entry.id === '')).toBeUndefined();
    expect(createBrowserCollections('playlists', [album, playlist])).toEqual([playlist]);
  });

  it('ignores a stale saved album ID after the collection is removed', () => {
    const collections = createBrowserCollections('albums', [playlist]);
    expect(collections.find(entry => entry.id === album.id)).toBeUndefined();
  });
});
