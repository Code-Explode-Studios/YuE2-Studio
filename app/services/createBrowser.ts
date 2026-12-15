import type { Playlist, Song } from '../types';
import type { CreateBrowserTab } from './libraryBrowsePreferences';

/** Browsing is independent of the destination selected in the generator. */
export function createBrowserCollections(tab: CreateBrowserTab, collections: Playlist[]): Playlist[] {
  if (tab === 'songs') return [];
  return collections.filter(collection => tab === 'albums' ? collection.kind === 'album' : collection.kind !== 'album');
}

export function createBrowserSongs(songs: Song[], collection?: Playlist): Song[] {
  if (!collection) return songs;
  const members = new Set(collection.songIds ?? []);
  const isJob = (song: Song) => Boolean(song.isGenerating || song.stage === 'cancelled' || song.stage === 'failed');
  const jobs = songs.filter(song => isJob(song) && song.playlistId === collection.id);
  const byId = new Map(songs.filter(song => !isJob(song) && members.has(song.id)).map(song => [song.id, song]));
  const tracks = [...members].flatMap(id => {
    const song = byId.get(id);
    return song ? [song] : [];
  });
  return [...jobs, ...tracks];
}
