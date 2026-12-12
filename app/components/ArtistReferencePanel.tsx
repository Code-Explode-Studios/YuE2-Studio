import React, { useState } from 'react';
import type { YueArtistReference } from '../types';
import { useFinishedSongs } from './LibrarySongPicker';

type Profile = YueArtistReference & { id: string; name: string };
const STORAGE = 'studio.experimentalYueArtists.v1';
const valid = (p: unknown): p is Profile => {
  if (!p || typeof p !== 'object') return false;
  const v = p as Partial<Profile>;
  return typeof v.id === 'string' && typeof v.name === 'string' && typeof v.song_id === 'string'
    && Number.isInteger(v.start_seconds) && v.start_seconds! >= 0 && v.start_seconds! <= 360
    && Number.isInteger(v.length_seconds) && v.length_seconds! >= 5 && v.length_seconds! <= 30;
};
function readProfiles(): Profile[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(STORAGE) || '[]');
    return Array.isArray(value) ? value.filter(valid) : [];
  } catch { return []; }
}

/** The current native engine only accepts a song prefix. Do not present this
 * as a trained or verified singer embedding. Saved references are local
 * profiles pointing to immutable native song codes in the library. */
export function ArtistReferencePanel({ value, onChange, controlClassName }: {
  value: YueArtistReference | null; onChange: (value: YueArtistReference | null) => void; controlClassName: string;
}) {
  const { songs } = useFinishedSongs();
  const sources = songs.filter(song => song.ditModel === 'yue2-cpp' && song.nativeReplayAvailable);
  const [profiles, setProfiles] = useState(readProfiles);
  const [name, setName] = useState('');
  const [songId, setSongId] = useState('');
  const [start, setStart] = useState('0');
  const [length, setLength] = useState('10');
  const [issue, setIssue] = useState('');
  const selected = profiles.find(p => p.song_id === value?.song_id && p.start_seconds === value.start_seconds && p.length_seconds === value.length_seconds);
  const source = sources.find(song => song.id === songId);
  const sectionValid = start.trim() !== '' && length.trim() !== '' && Number.isInteger(Number(start)) && Number.isInteger(Number(length))
    && Number(start) >= 0 && Number(start) <= 360 && Number(length) >= 5 && Number(length) <= 30
    && (!source?.durationSeconds || Number(start) + Number(length) <= source.durationSeconds);
  const save = (next: Profile[]) => {
    try { localStorage.setItem(STORAGE, JSON.stringify(next)); setProfiles(next); setIssue(''); return true; }
    catch { setIssue('Could not save the artist profile on this device.'); return false; }
  };
  const add = () => {
    if (!name.trim() || !source || !sectionValid) return;
    const profile = { id: crypto.randomUUID(), name: name.trim(), song_id: source.id, start_seconds: Number(start), length_seconds: Number(length) };
    if (save([...profiles, profile])) { onChange(profile); setName(''); }
  };
  return <details className="mb-2 rounded-lg border border-zinc-200 px-2 py-1.5 text-xs dark:border-white/10" open={value ? true : undefined}>
    <summary className="cursor-pointer font-semibold">Artist reference (experimental){selected ? ' · ' + selected.name : ''}</summary>
    <div className="mt-2 space-y-2">
      <p className="text-zinc-500">Native YuE2 continuation, no training. The reference section is included in the generated audio. It may retain the old melody or words; singer consistency is not guaranteed.</p>
      <label className="block">Saved artist
        <select aria-label="Saved artist" className={controlClassName} value={selected?.id ?? ''} onChange={e => onChange(profiles.find(p => p.id === e.target.value) ?? null)}>
          <option value="">No artist (normal generation)</option>
          {profiles.map(p => <option key={p.id} value={p.id} disabled={!sources.some(song => song.id === p.song_id)}>{p.name}</option>)}
        </select>
      </label>
      {value && <button type="button" className="underline" onClick={() => onChange(null)}>Clear artist</button>}
      {selected && <button type="button" className="ml-2 text-red-400 underline" onClick={() => { if (save(profiles.filter(p => p.id !== selected.id))) onChange(null); }}>Delete saved artist</button>}
      <label className="block">Artist name<input className={controlClassName} maxLength={100} value={name} onChange={e => setName(e.target.value)} /></label>
      <label className="block">Reference song
        <select aria-label="Artist reference song" className={controlClassName} value={songId} onChange={e => setSongId(e.target.value)}>
          <option value="">Choose a generated YuE2 song</option>
          {sources.map(song => <option key={song.id} value={song.id}>{song.title}</option>)}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label>Start (seconds)<input type="number" className={controlClassName} min={0} max={360} step={1} value={start} onChange={e => setStart(e.target.value)} /></label>
        <label>Length (5–30 sec)<input type="number" className={controlClassName} min={5} max={30} step={1} value={length} onChange={e => setLength(e.target.value)} /></label>
      </div>
      <button type="button" disabled={!name.trim() || !source || !sectionValid} onClick={add} className="rounded-md border border-pink-500 px-2 py-1 text-pink-500 disabled:opacity-40">Save artist reference</button>
      {!sources.length && <p className="text-zinc-500">Generate a native YuE2 song with saved replay codes first. Imported audio is not supported in this experiment.</p>}
      {issue && <p role="alert" className="text-red-400">{issue}</p>}
      <p className="text-zinc-500">Keep the original song in your library. Use a fresh prompt and one track per request; no fixed score or vocal replacement.</p>
    </div>
  </details>;
}
