import React, { useRef, useState } from 'react';
import { ArrowDown, ArrowUp, CheckCircle2, Disc3, FileText, FolderOpen, Loader2, Trash2 } from 'lucide-react';
import type { Playlist, YueRequest } from '../types';
import { ALBUM_FILE_LIMIT, ALBUM_TRACK_LIMIT, albumTrackError, parseAlbumTrack, resolveAlbumName } from '../services/albumCreator';
import type { AlbumCreatorState } from '../services/useAlbumCreator';
import { SavedGenrePicker } from './SavedGenres';

const field = 'w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-pink-500 dark:border-white/10 dark:bg-black/30';
const button = 'rounded-lg border border-zinc-200 px-3 py-2 text-xs font-semibold hover:border-pink-500 disabled:opacity-40 dark:border-white/10';
const primary = 'rounded-xl bg-linear-to-r from-orange-500 to-pink-600 px-4 py-3 text-sm font-bold text-white disabled:opacity-40';
export interface AlbumEngine {
  base: YueRequest | null;
  reason?: string;
  textLimit?: number;
}
export function AlbumCreatorControls({ album, playlists, engine }: { album: AlbumCreatorState; playlists: Playlist[]; engine: AlbumEngine }) {
  const picker = useRef<HTMLInputElement>(null);
  const filesPicker = useRef<HTMLInputElement>(null);
  const [reading,setReading] = useState(false);
  const invalid = album.tracks.filter(t=>albumTrackError(t,engine.textLimit)).length;
  const completed = album.jobs.filter(j=>j.status==='completed').length;
  const read = async (files: File[]) => {
    if (album.locked || reading) return;
    const txt = files.filter(f=>/\.txt$/i.test(f.name));
    if (!txt.length) { album.setMessage('No TXT files found.'); return; }
    if (txt.length>ALBUM_TRACK_LIMIT || txt.some(f=>f.size>ALBUM_FILE_LIMIT)) { album.setMessage('Import up to 100 TXT files, each no larger than 256 KiB.'); return; }
    setReading(true);
    try {
      const sorted = txt.sort((a,b)=>(a.webkitRelativePath||a.name).localeCompare(b.webkitRelativePath||b.name,undefined,{numeric:true,sensitivity:'base'}));
      const tracks = await Promise.all(sorted.map(async f=>parseAlbumTrack(f.webkitRelativePath||f.name,await f.text())));
      album.clear(); album.setTracks(tracks);album.setSelected(tracks[0].id);
      const folder = sorted[0].webkitRelativePath.split('/')[0];
      const resolved = resolveAlbumName(tracks, folder);
      if (resolved.name) album.setName(resolved.name);
      album.setMessage(resolved.conflict ? 'Different [ALBUM] names found. Using the first name in track order; review Album name before generating.' : '');
    } catch(error){album.setMessage(String(error));} finally {setReading(false);}
  };
  return <div className="space-y-3">
    <div className="rounded-xl border border-pink-500/30 p-3">
      <h2 className="flex items-center gap-2 text-sm font-bold"><Disc3 size={16} className="text-pink-500"/> Album Creator</h2>
      <p className="mt-1 text-xs text-zinc-500">Import one TXT per song. Review the queue, then generate tracks one at a time.</p>
    </div>
    <label className="block space-y-1 text-xs font-semibold">Album name<input disabled={album.locked} className={field} value={album.name} onChange={e=>album.setName(e.target.value)} placeholder="My new album"/></label>
    <div className="space-y-2 rounded-xl border border-dashed border-zinc-400 p-3 text-center dark:border-white/20">
      <input type="file" multiple hidden ref={node=>{picker.current=node;node?.setAttribute('webkitdirectory','');}} onChange={e=>{void read(Array.from(e.target.files??[]));e.target.value='';}}/>
      <input type="file" multiple hidden accept=".txt,text/plain" ref={filesPicker} onChange={e=>{void read(Array.from(e.target.files??[]));e.target.value='';}}/>
      <button type="button" disabled={album.locked||reading} onClick={()=>picker.current?.click()} className={button+' flex w-full items-center justify-center gap-2'}><FolderOpen size={17} className="text-pink-500"/> Import TXT folder</button>
      <button type="button" disabled={album.locked||reading} onClick={()=>filesPicker.current?.click()} className={button+' w-full'}>Choose TXT files</button>
      <p className="text-xs text-zinc-500">{reading?'Reading…':album.tracks.length+' tracks loaded'}</p>
      {album.tracks.length>0 && <p className={'text-xs '+(invalid?'text-amber-500':'text-emerald-500')}>{invalid?invalid+' tracks need attention':'All files valid'}</p>}
      <details className="text-left text-xs text-zinc-500"><summary className="cursor-pointer">TXT format</summary><pre className="mt-2 whitespace-pre-wrap">{"[ALBUM]\nAlbum name (optional)\n\n[TITLE]\nSong name\n\n[STYLE]\nFull music description\n\n[LYRICS]\n[Verse 1]\nYour lyrics here"}</pre></details>
    </div>
    <label className="block space-y-1 text-xs font-semibold">Variations per song<select className={field} disabled={album.locked} value={album.variations} onChange={e=>album.setVariations(Number(e.target.value))}>{[1,2,3].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
    <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={album.randomize} disabled={album.locked} onChange={e=>album.setRandomize(e.target.checked)} className="accent-pink-500"/> Randomize seeds</label>
    <label className="block space-y-1 text-xs font-semibold">Save into<select className={field} disabled={album.locked} value={album.destination} onChange={e=>album.setDestination(e.target.value)}>
      <option value="new">Create new library album</option><option value="">All songs only</option>
      {playlists.filter(p=>p.kind==='album').map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
    </select></label>
    <div className="rounded-lg bg-zinc-200/60 p-3 dark:bg-white/5"><p className="text-xs text-zinc-500">Total generations</p><p className="text-xl font-bold tabular-nums">{album.tracks.length*album.variations} songs</p>{album.jobs.length>0&&<><progress className="w-full accent-pink-500" value={completed} max={album.jobs.length}/><p className="text-xs">{completed} / {album.jobs.length} completed{album.album?' · '+album.album.name:''}</p></>}</div>
    {engine.reason && <p className="text-xs text-amber-500">{engine.reason}</p>}
    {album.message && <p role="status" className="text-xs text-amber-500">{album.message}</p>}
    {album.jobs.length>0 && album.locked ? <div className="space-y-2">
      <button type="button" className={primary+' w-full'} disabled={album.starting||(!album.running&&!album.engineMatches)} onClick={album.running?album.pause:album.resume}>{album.running?'Pause after current track':'Resume album queue'}</button>
      <button type="button" className={button+' w-full'} onClick={album.cancelPending}>Cancel unsent tracks</button>
      <p className="text-xs text-zinc-500">Pausing lets the current track finish. Stop an active track from the progress list.</p>
    </div>: <button type="button" className={primary+' flex w-full items-center justify-center gap-2'} disabled={reading||album.starting||!engine.base||!!invalid||!album.tracks.length||(album.destination==='new'&&!album.name.trim())} onClick={()=>{if(engine.base)void album.start(engine.base,playlists,engine.textLimit);}}><Disc3 size={18}/>{album.jobs.length?'Generate album again':'Generate Album'}</button>}
  </div>;
}

export function AlbumCreatorQueue({ album, textLimit }: { album: AlbumCreatorState; textLimit?: number }) {
  const selected=album.tracks.find(t=>t.id===album.selected);
  const edit=(patch:Partial<NonNullable<typeof selected>>)=>album.setTracks(old=>old.map(t=>t.id===selected?.id?{...t,...patch}:t));
  const move=(id:string,delta:number)=>album.setTracks(old=>{const i=old.findIndex(t=>t.id===id),j=i+delta;if(i<0||j<0||j>=old.length)return old;const next=[...old];[next[i],next[j]]=[next[j],next[i]];return next;});
  return <section className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex items-center justify-between"><h2 className="text-lg font-bold">Album queue</h2><span className="text-xs text-zinc-500">{album.tracks.length} tracks</span></div>
      {!album.tracks.length&&<p className="rounded-xl border border-dashed border-zinc-400 p-6 text-sm text-zinc-500 dark:border-white/20">Import a folder of song TXT files to begin.</p>}
      <div className="space-y-1">{album.tracks.map((track,i)=>{const issue=albumTrackError(track,textLimit);return <div key={track.id} className={'flex items-center gap-2 rounded-lg border p-2 '+(track.id===album.selected?'border-pink-500/60 bg-pink-500/10':'border-zinc-200 dark:border-white/5')}>
        <button type="button" onClick={()=>album.setSelected(track.id)} className="flex min-w-0 flex-1 items-center gap-2 text-left"><span className="w-6 text-xs tabular-nums text-zinc-500">{String(i+1).padStart(2,'0')}</span><FileText size={18} className="shrink-0 text-pink-500"/><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{track.title}</span><span className="block truncate text-xs text-zinc-500">{track.file}</span>{issue&&<span className="block text-xs text-amber-500">{issue}</span>}</span>{!issue&&<CheckCircle2 size={15} className="shrink-0 text-emerald-500"/>}</button>
        {!album.locked&&<div className="flex shrink-0 gap-1"><button type="button" title="Move up" aria-label="Move up" disabled={i===0} onClick={()=>move(track.id,-1)} className="p-1 disabled:opacity-30"><ArrowUp size={15}/></button><button type="button" title="Move down" aria-label="Move down" disabled={i===album.tracks.length-1} onClick={()=>move(track.id,1)} className="p-1 disabled:opacity-30"><ArrowDown size={15}/></button><button type="button" title="Remove track" aria-label="Remove track" onClick={()=>{album.setTracks(old=>old.filter(t=>t.id!==track.id));if(album.selected===track.id)album.setSelected('');}} className="p-1 text-rose-500"><Trash2 size={15}/></button></div>}
      </div>;})}</div>
      {selected&&<div className="space-y-3 rounded-xl border border-zinc-200 p-3 dark:border-white/10">
        <h3 className="text-xs font-bold uppercase text-zinc-500">Selected track</h3>
        <fieldset disabled={album.locked} className="space-y-3">
          <label className="block space-y-1 text-xs font-semibold">Title<input className={field} value={selected.title} onChange={e=>edit({title:e.target.value})}/></label>
          <SavedGenrePicker style={selected.style} onApply={style=>edit({style})}/>
          <label className="block space-y-1 text-xs font-semibold">Style<textarea className={field} rows={4} value={selected.style} onChange={e=>edit({style:e.target.value})}/></label>
          <label className="block space-y-1 text-xs font-semibold">Lyrics<textarea className={field+' font-mono'} rows={10} value={selected.lyrics} onChange={e=>edit({lyrics:e.target.value})}/></label>
          {selected.issue&&<button type="button" className={button} onClick={()=>edit({issue:undefined})}>I've reviewed the imported formatting</button>}
        </fieldset>
      </div>}
      {album.jobs.length>0&&<div className="space-y-2"><h3 className="font-semibold">Generation progress</h3>{album.jobs.map(job=><div key={job.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-zinc-200 p-2 dark:border-white/10"><span className="min-w-0 flex-1 truncate text-sm">{job.request.title}</span>{['sending','queued','running'].includes(job.status)&&<Loader2 size={14} className="animate-spin text-pink-500"/>}<span className={'text-xs capitalize '+(job.status==='completed'?'text-emerald-500':job.status==='failed'||job.status==='unknown'?'text-amber-500':'text-zinc-500')}>{job.status}</span>{['failed','cancelled'].includes(job.status)&&<button type="button" disabled={album.running||!album.engineMatches} onClick={()=>album.retry(job.id)} className={button}>Retry</button>}{job.status==='unknown'&&<button type="button" className={button} onClick={()=>{if(window.confirm('Check Studio first: an accepted job may still be running. Dismiss tracking without retrying?'))album.abandonUnknown(job.id);}}>Dismiss tracking</button>}{(job.status==='queued'||job.status==='running')&&<button type="button" className={button} onClick={()=>void album.cancelCurrent(job.id)}>Stop track</button>}{job.status==='running'&&album.jobProgress(job.jobId)!==undefined&&<progress aria-label={'Progress: '+job.request.title} className="w-full accent-pink-500" max={1} value={album.jobProgress(job.jobId)}/>}{job.error&&<p className="w-full text-xs text-amber-500">{job.error}</p>}</div>)}</div>}
    </div>
  </section>;
}
