/** Normalize persisted or agent-supplied counts to the same bounds as the Create form. */
export function generationCount(value: unknown, maximum: number): number {
  const limit = Number.isFinite(maximum) ? Math.max(1, Math.floor(maximum)) : 1;
  const count = typeof value === 'number' || typeof value === 'string' ? Number(value) : NaN;
  return Number.isFinite(count) ? Math.max(1, Math.min(limit, Math.trunc(count))) : 1;
}

/** A blank, negative or non-exact JS integer is not a pinned seed. Zero is valid. */
export function pinnedGenerationSeed(value: unknown): number | undefined {
  if (typeof value !== 'number' && typeof value !== 'string') return undefined;
  if (typeof value === 'string' && !value.trim()) return undefined;
  const seed = Number(value);
  return Number.isSafeInteger(seed) && seed >= 0 ? seed : undefined;
}
