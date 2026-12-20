import type { YueRequest } from '../types';

export interface AlbumTrack { id: string; file: string; title: string; style: string; lyrics: string; albumName?: string; issue?: string }
export const ALBUM_TRACK_LIMIT = 100;
export const ALBUM_FILE_LIMIT = 256 * 1024;

/** Only these four headers are structural. Verse/Chorus/Bridge tags remain literal lyrics. */
export function parseAlbumTrack(file: string, raw: string): AlbumTrack {
  const sections = { album: '', title: '', style: '', lyrics: '' };
  let current: keyof typeof sections | null = null;
  let issue: string | undefined;
  const seen = new Set<string>();
  for (const line of raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n')) {
    const header = /^\s*\[(ALBUM|TITLE|STYLE|LYRICS)\]\s*$/i.exec(line);
    if (header) {
      current = header[1].toLowerCase() as keyof typeof sections;
      if (seen.has(current)) issue = 'Duplicate [' + header[1].toUpperCase() + '] header.';
      seen.add(current);
    } else if (current) sections[current] += line + '\n';
    else if (line.trim()) issue = 'Text before the first header. Use optional [ALBUM], then [TITLE], [STYLE], [LYRICS].';
  }
  return { id: crypto.randomUUID(), file, title: sections.title.trim() || file.split('/').pop()!.replace(/\.txt$/i, ''),
    style: sections.style.trim(), lyrics: sections.lyrics.trim(), albumName: sections.album.trim() || undefined, issue };
}

/** The first non-empty header in sorted track order wins; warn on conflicts. */
export function resolveAlbumName(tracks: AlbumTrack[], folder: string) {
  const names = [...new Set(tracks.map(track => track.albumName?.trim()).filter((name): name is string => !!name))];
  return { name: names[0] || folder, conflict: names.length > 1 };
}

export function albumTrackError(track: AlbumTrack, textLimit?: number): string | undefined {
  if (track.issue) return track.issue;
  if (!track.title.trim()) return 'Title is required.';
  if (!track.style.trim()) return 'Style is required.';
  if (!track.lyrics.trim()) return 'Lyrics are required.';
  if (textLimit && Array.from(track.style.trim()).length + Array.from(track.lyrics.trim()).length > textLimit)
    return 'Style + lyrics exceed the model limit of ' + textLimit.toLocaleString() + ' characters.';
}

export function albumRequests(tracks: AlbumTrack[], variations: number, base: YueRequest, albumId: string, randomize: boolean): YueRequest[] {
  const count = Math.max(1, Math.min(3, Math.floor(variations) || 1));
  const seed = () => Math.floor(Math.random() * 0x100000000);
  return tracks.flatMap(track => Array.from({ length: count }, (_, i) => ({
    ...base, title: track.title.trim() + (count > 1 ? ' · Take ' + (i + 1) : ''),
    style: track.style.trim(), lyrics: track.lyrics.trim(), playlist_id: albumId || undefined,
    lm_batch_size: 1, synth_batch_size: 1,
    seed: randomize ? seed() : ((base.seed ?? 0) + i) >>> 0,
    ...(base.music_source?.kind === 'local' ? { lm_seed: randomize ? seed() : ((base.lm_seed ?? 0) + i) >>> 0 } : {}),
  })));
}
