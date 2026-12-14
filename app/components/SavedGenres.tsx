import React, { useState } from 'react';
import { Bookmark, ChevronDown, Copy, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useSavedGenres, saveGenre, updateSavedGenre, removeSavedGenre, type SavedGenre } from '../services/savedGenres';

const field = 'w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-pink-500 dark:border-white/10 dark:bg-black/30 dark:text-white';
const button = 'rounded-md border border-zinc-200 px-3 py-1.5 text-xs font-semibold hover:border-pink-400 dark:border-white/10';
const primary = 'rounded-md bg-pink-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-pink-500 disabled:opacity-40';

export function SavedGenrePicker({ style, onApply }: { style: string; onApply: (style: string) => void }) {
  const genres = useSavedGenres();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const filtered = genres.filter(genre => (genre.name + ' ' + genre.style).toLowerCase().includes(query.trim().toLowerCase()));
  return <div className="mb-2">
    <button type="button" onClick={() => { setOpen(value => !value); setMessage(''); }}
      aria-expanded={open} className="flex w-full items-center gap-2 rounded-md border border-zinc-200 px-2 py-1.5 text-left text-xs font-semibold hover:border-pink-400 dark:border-white/10">
      <Bookmark size={13} /><span className="flex-1">Saved Genres ({genres.length})</span><ChevronDown size={13} className={open ? 'rotate-180' : ''} />
    </button>
    {open && <div className="mt-1 space-y-2 rounded-lg border border-zinc-200 p-2 dark:border-white/10 dark:bg-black/20">
      <input className={field + ' text-xs'} value={query} onChange={event => setQuery(event.target.value)} placeholder="Find a saved genre…" aria-label="Search saved genres" />
      <div className="max-h-48 space-y-1 overflow-y-auto">
        {filtered.map(genre => <button key={genre.id} type="button" title={genre.style}
          onClick={() => { onApply(genre.style); setOpen(false); setMessage(''); }}
          className="block w-full rounded px-2 py-1.5 text-left text-xs hover:bg-pink-500/10">
          <span className="block font-semibold">{genre.name}</span><span className="block truncate text-zinc-500">{genre.style}</span>
        </button>)}
        {!filtered.length && <p className="px-1 text-xs text-zinc-500">{genres.length ? 'No matching genres.' : 'Save a style from a song or from this form.'}</p>}
      </div>
      <button type="button" disabled={!style.trim()} className={button + ' w-full disabled:opacity-40'} onClick={() => {
        try { const result = saveGenre({ style }); setMessage(result.created ? 'Style saved.' : 'This style is already saved.'); }
        catch (error) { setMessage(String(error)); }
      }}>Save current style</button>
      {message && <p role="status" className="text-xs text-zinc-500">{message}</p>}
    </div>}
  </div>;
}

type Draft = Pick<SavedGenre, 'name' | 'style' | 'note'> & { id?: string };
export function SavedGenresPage({ onApply }: { onApply: (style: string) => void }) {
  const genres = useSavedGenres();
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [message, setMessage] = useState('');
  const [removing, setRemoving] = useState<string | null>(null);
  const filtered = genres.filter(genre => [genre.name, genre.style, genre.note, genre.sourceTitle].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  const save = () => {
    if (!draft) return;
    try {
      if (draft.id) updateSavedGenre(draft.id, draft);
      else {
        const result = saveGenre(draft);
        if (!result.created) { setMessage('This exact style is already saved.'); return; }
      }
      setDraft(null); setMessage('Genre saved.');
    } catch (error) { setMessage(String(error)); }
  };
  return <section className="h-full min-h-0 w-full overflow-y-auto p-4 sm:p-7">
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold">Saved Genres</h1><p className="mt-1 text-sm text-zinc-500">Your reusable music recipes: full style prompts and notes, not just genre tags.</p></div>
        <button type="button" className={primary + ' flex items-center gap-2'} onClick={() => { setDraft({ name: '', style: '', note: '' }); setMessage(''); }}><Plus size={15} /> New genre</button>
      </div>
      <label className="flex items-center gap-2"><Search size={16} /><input className={field} aria-label="Search saved genres" placeholder="Search genres, prompts or notes…" value={query} onChange={event => setQuery(event.target.value)} /></label>
      {draft && <div className="space-y-3 rounded-xl border border-pink-500/30 p-4">
        <h2 className="font-semibold">{draft.id ? 'Edit genre' : 'New genre'}</h2>
        <label className="block text-xs font-semibold">Genre name<input className={field + ' mt-1'} value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} /></label>
        <label className="block text-xs font-semibold">Style prompt<textarea rows={5} className={field + ' mt-1'} value={draft.style} onChange={event => setDraft({ ...draft, style: event.target.value })} /></label>
        <label className="block text-xs font-semibold">Notes<textarea rows={2} className={field + ' mt-1'} value={draft.note} onChange={event => setDraft({ ...draft, note: event.target.value })} /></label>
        <div className="flex gap-2"><button type="button" className={primary} disabled={!draft.name.trim() || !draft.style.trim()} onClick={save}>Save genre</button><button type="button" className={button} onClick={() => { setDraft(null); setMessage(''); }}>Cancel</button></div>
      </div>}
      {message && <p role="status" className="text-sm text-zinc-500">{message}</p>}
      {!filtered.length && <p className="rounded-xl border border-zinc-200 p-6 text-sm text-zinc-500 dark:border-white/10">{genres.length ? 'No matching genres.' : 'Right-click any song with a style and choose Save genre, or create a genre here.'}</p>}
      {filtered.map(genre => <article key={genre.id} className="space-y-3 rounded-xl border border-zinc-200 bg-white p-4 dark:border-white/10 dark:bg-zinc-900/50">
        <div><h2 className="font-semibold">{genre.name}</h2>{genre.sourceTitle && <p className="text-xs text-zinc-500">Saved from: {genre.sourceTitle}</p>}</div>
        <p className="whitespace-pre-wrap break-words text-sm">{genre.style}</p>
        {genre.note && <p className="whitespace-pre-wrap break-words text-xs text-zinc-500">{genre.note}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className={primary} onClick={() => onApply(genre.style)}>Use style in Create</button>
          <button type="button" className={button + ' flex items-center gap-1'} onClick={() => { setDraft({ id: genre.id, name: genre.name, style: genre.style, note: genre.note }); setMessage(''); }}><Pencil size={13} /> Edit</button>
          <button type="button" className={button + ' flex items-center gap-1'} onClick={() => { void navigator.clipboard.writeText(genre.style).then(() => setMessage('Style copied.')).catch(error => setMessage(String(error))); }}><Copy size={13} /> Copy</button>
          {removing === genre.id ? <><button type="button" className={button + ' text-rose-500'} onClick={() => { try { removeSavedGenre(genre.id); setRemoving(null); if (draft?.id === genre.id) setDraft(null); setMessage('Genre removed.'); } catch (error) { setMessage(String(error)); } }}>Confirm remove</button><button type="button" className={button} onClick={() => setRemoving(null)}>Cancel</button></> : <button type="button" className={button + ' flex items-center gap-1'} onClick={() => setRemoving(genre.id)}><Trash2 size={13} /> Remove</button>}
        </div>
      </article>)}
    </div>
  </section>;
}
