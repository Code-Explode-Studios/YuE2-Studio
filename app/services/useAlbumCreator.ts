import { useEffect, useRef, useState } from 'react';
import type { Playlist, Song, YueJob, YueRequest } from '../types';
import { createNativePlaylist } from './nativeLibrary';
import { libraryChanged } from './studioQueries';
import { albumRequests, albumTrackError, type AlbumTrack } from './albumCreator';

export type AlbumJob = { id: string; request: YueRequest; status: 'waiting' | 'sending' | 'queued' | 'running' | 'completed' | 'failed' | 'cancelled' | 'unknown'; jobId?: string; error?: string };
export function useAlbumCreator({ generate, cancel, songs, busy, paused, engineKey }: {
  generate: (request: YueRequest) => Promise<string | null | undefined>;
  cancel: (id: string) => Promise<void>;
  songs: Song[];
  busy: boolean; paused: boolean; engineKey: string;
}) {
  const [open, setOpen] = useState(false);
  const [tracks, setTracks] = useState<AlbumTrack[]>([]);
  const [selected, setSelected] = useState('');
  const [name, setName] = useState('');
  const [destination, setDestination] = useState('new');
  const [variations, setVariations] = useState(1);
  const [randomize, setRandomize] = useState(true);
  const [jobs, setJobs] = useState<AlbumJob[]>([]);
  const [running, setRunning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [message, setMessage] = useState('');
  const [album, setAlbum] = useState<Playlist | null>(null);
  const sending = useRef(false);
  const snapshotEngine = useRef('');
  const locked = starting || jobs.some(j => ['waiting','sending','queued','running','unknown'].includes(j.status));
  const update = (id: string, patch: Partial<AlbumJob>) => setJobs(old => old.map(job => job.id === id ? { ...job, ...patch } : job));
  const start = async (base: YueRequest, playlists: Playlist[], textLimit?: number) => {
    if (sending.current || locked || busy || paused || !tracks.length) return;
    const invalid = tracks.find(track => albumTrackError(track, textLimit));
    if (invalid) { setMessage(invalid.file + ': ' + albumTrackError(invalid,textLimit)); return; }
    if (destination === 'new' && !name.trim()) { setMessage('Enter an album name.'); return; }
    if (destination !== 'new' && destination !== '' && !playlists.some(p => p.id === destination && p.kind === 'album')) { setMessage('Choose an existing album.'); return; }
    sending.current = true; setStarting(true); setMessage('');
    try {
      const target = destination === 'new' ? await createNativePlaylist(name.trim(), '', [], 'album') : playlists.find(p => p.id === destination) ?? null;
      setAlbum(target);
      if (target) libraryChanged();
      snapshotEngine.current = engineKey;
      setJobs(albumRequests(tracks, variations, base, target?.id ?? '', randomize).map(request => ({ id: crypto.randomUUID(), request, status: 'waiting' })));
      setRunning(true);
    } catch(error) { setMessage('Could not create album: ' + String(error)); }
    finally { sending.current = false; setStarting(false); }
  };
  useEffect(() => {
    if (running && snapshotEngine.current !== engineKey) {
      setRunning(false); setMessage('Engine changed. Restore the original model before resuming.');
    }
  }, [engineKey, running]);
  useEffect(() => {
    const stop = () => { setRunning(false); setMessage('Album queue paused. Unsent tracks will not start.'); };
    window.addEventListener('yue:cancel-all', stop);
    return () => window.removeEventListener('yue:cancel-all', stop);
  }, []);
  const current = jobs.find(j => ['queued','running','unknown'].includes(j.status) && j.jobId);
  // Poll the exact accepted job, not a title or a potentially stale library row.
  useEffect(() => {
    if (!current?.jobId) return;
    const jobId = current.jobId, id = current.id;
    let live = true, checking = false;
    const poll = async () => {
      if (checking) return;
      checking = true;
      try {
        const response = await fetch('/v1/music/jobs/' + encodeURIComponent(jobId));
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const job = await response.json() as YueJob;
        if (!live) return;
        if (!['queued','running','completed','failed','cancelled'].includes(job.status)) throw new Error('Unknown job status');
        update(id, { status: job.status, error: job.status === 'failed' ? 'Generation failed. Check the Studio job details.' : undefined });
        if (job.status === 'failed' || job.status === 'cancelled') setRunning(false);
      } catch(error) {
        if (live) { update(id,{status:'unknown',error:'Could not confirm job status. Checking again; no duplicate will be submitted.'}); setRunning(false); }
      } finally { checking = false; }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 2000);
    return () => { live = false; window.clearInterval(timer); };
  }, [current?.jobId]);
  useEffect(() => {
    if (!running || starting || paused || busy || sending.current || snapshotEngine.current !== engineKey || jobs.some(j => ['sending','queued','running','unknown'].includes(j.status))) return;
    const next = jobs.find(j => j.status === 'waiting');
    if (!next) { setRunning(false); return; }
    sending.current = true;
    update(next.id, { status: 'sending' });
    void generate(next.request).then(jobId => {
      if (jobId) update(next.id, { jobId, status: 'queued' });
      else if (jobId === null) { update(next.id, { status: 'failed', error: 'The server rejected the request. Review the Studio error before retrying.' }); setRunning(false); }
      else { update(next.id, { status: 'unknown', error: 'Submission was not confirmed. Check the main generation queue before retrying.' }); setRunning(false); }
    }).catch(error => { update(next.id, { status: 'unknown', error: String(error) }); setRunning(false); })
      .finally(() => { sending.current = false; });
  }, [jobs, running, starting, paused, busy, engineKey, generate]);
  const resume = () => {
    if (snapshotEngine.current !== engineKey) { setMessage('Restore the original model before resuming.'); return; }
    if (jobs.some(j => j.status === 'unknown')) { setMessage('Resolve the unconfirmed job before resuming.'); return; }
    setMessage(''); setRunning(true);
  };
  const retry = (id: string) => {
    if (running || sending.current || snapshotEngine.current !== engineKey) return;
    update(id, { status: 'waiting', jobId: undefined, error: undefined });
  };
  const cancelCurrent = async (id: string) => {
    const job = jobs.find(j => j.id === id && (j.status === 'queued' || j.status === 'running'));
    if (!job?.jobId) return;
    setRunning(false);
    await cancel(job.jobId);
  };
  const cancelPending = () => { setRunning(false); setJobs(old => old.map(j => j.status === 'waiting' ? {...j,status:'cancelled'} : j)); };
  const abandonUnknown = (id: string) => { if (!running && !sending.current) update(id, { status: 'cancelled', error: 'Tracking dismissed; any accepted server job was not cancelled.' }); };
  const clear = () => { if (locked) return; setJobs([]); setAlbum(null); setMessage(''); };
  return { open,setOpen,tracks,setTracks,selected,setSelected,name,setName,destination,setDestination,variations,setVariations,randomize,setRandomize,
    jobs,running,starting,locked,message,setMessage,album,start,resume,retry,cancelPending,cancelCurrent,abandonUnknown,clear,pause:()=>setRunning(false),
    engineMatches: snapshotEngine.current === engineKey,
    jobProgress: (jobId: string | undefined) => jobId ? songs.find(song => song.jobId === jobId && song.isGenerating)?.progress : undefined };
}
export type AlbumCreatorState = ReturnType<typeof useAlbumCreator>;
