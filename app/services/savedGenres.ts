import { useSyncExternalStore } from 'react';

export interface SavedGenre {
  id: string;
  name: string;
  style: string;
  note: string;
  sourceTitle: string;
}

const KEY = 'studio.savedGenres.v1';
const EVENT = 'studio:saved-genres';
const EMPTY = '[]';
let cachedRaw: string | undefined;
let cachedGenres: SavedGenre[] = [];

function raw(): string {
  try { return localStorage.getItem(KEY) ?? EMPTY; } catch { return EMPTY; }
}

function valid(value: unknown): value is SavedGenre {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Record<string, unknown>;
  return ['id', 'name', 'style', 'note', 'sourceTitle'].every(key => typeof entry[key] === 'string')
    && Boolean((entry.id as string).trim() && (entry.name as string).trim() && (entry.style as string).trim());
}

export function savedGenres(): SavedGenre[] {
  const next = raw();
  if (next !== cachedRaw) {
    cachedRaw = next;
    try {
      const value: unknown = JSON.parse(next);
      cachedGenres = Array.isArray(value) ? value.filter(valid) : [];
    } catch { cachedGenres = []; }
  }
  return cachedGenres;
}

function write(entries: SavedGenre[]): void {
  localStorage.setItem(KEY, JSON.stringify(entries));
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(listener: () => void): () => void {
  window.addEventListener(EVENT, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(EVENT, listener);
    window.removeEventListener('storage', listener);
  };
}

export function useSavedGenres(): SavedGenre[] {
  return useSyncExternalStore(subscribe, savedGenres, savedGenres);
}

/** Preserve the exact prompt, including punctuation and line breaks.
 * Re-saving a prompt returns the existing entry instead of duplicating it. */
export function saveGenre(input: { name?: string; style: string; note?: string; sourceTitle?: string }): { genre: SavedGenre; created: boolean } {
  if (!input.style.trim()) throw new Error('A style prompt is required.');
  const existing = savedGenres();
  const duplicate = existing.find(entry => entry.style.trim() === input.style.trim());
  if (duplicate) return { genre: duplicate, created: false };
  const genre: SavedGenre = {
    id: crypto.randomUUID(),
    name: input.name?.trim() || input.sourceTitle?.trim() || input.style.trim().split(/[\n,]/)[0].slice(0, 80) || 'Saved genre',
    style: input.style,
    note: input.note ?? '',
    sourceTitle: input.sourceTitle ?? '',
  };
  write([genre, ...existing]);
  return { genre, created: true };
}

export function updateSavedGenre(id: string, fields: Pick<SavedGenre, 'name' | 'style' | 'note'>): void {
  if (!fields.name.trim() || !fields.style.trim()) throw new Error('Name and style are required.');
  const existing = savedGenres();
  if (existing.some(entry => entry.id !== id && entry.style.trim() === fields.style.trim())) throw new Error('This style is already saved.');
  write(existing.map(entry => entry.id === id ? { ...entry, ...fields, name: fields.name.trim() } : entry));
}

export function removeSavedGenre(id: string): void {
  write(savedGenres().filter(entry => entry.id !== id));
}
