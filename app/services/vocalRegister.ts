import type { YueRequest, YueCot } from '../types';
import { composeScore } from './transcription';
import { failed, vocalOctave } from './scoreApi';

export const VOCAL_NOTES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
export function vocalNoteName(midi: number): string {
  return VOCAL_NOTES[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1);
}
export function vocalRegisterOctaves(value: string): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(-2, Math.min(2, Math.round(n))) : 0;
}
export function vocalTargetNote(value: string): number | undefined {
  const n = Number(value);
  return value.trim() && Number.isInteger(n) && n >= 36 && n <= 79 ? n : undefined;
}
/** Move the vocal by octaves first. Any remaining semitones are a whole-score
 * transposition so the melody and chords remain in the same harmonic relation. */
export function vocalTargetShift(middle: number, target: number) {
  const octaves = Math.max(-2, Math.min(2, Math.round((target - middle) / 12)));
  return { octaves, semitones: target - middle - octaves * 12 };
}

export async function prepareVocalRegister(
  request: YueRequest, cot: YueCot, octaves: number, target: number | undefined, signal: AbortSignal,
): Promise<{ request: YueRequest; middle: number | null; inRange: boolean }> {
  signal.throwIfAborted();
  if (cot === 'off' || request.semantic_tokens) throw new Error('Vocal register needs a score and a fresh performance.');
  let abc = request.abc?.trim() || await composeScore({
    style: request.style, lyrics: request.lyrics, cot, lmSeed: request.lm_seed,
    abcSampling: request.abc_sampling, harmony: request.harmony,
  }, signal);
  signal.throwIfAborted();
  let measured = await vocalOctave(abc, 0);
  signal.throwIfAborted();
  if (failed(measured)) throw new Error(measured.error);
  if (measured.middle === null) throw new Error('The score has no vocal notes to transpose.');
  const shift = target === undefined ? vocalRegisterOctaves(String(octaves)) : vocalTargetShift(measured.middle, target).octaves;
  for(let i=0;i<Math.abs(shift);i++){
    const edited = await vocalOctave(abc, shift < 0 ? -1 : 1);
    signal.throwIfAborted();
    if(failed(edited)) throw new Error(edited.error);
    abc = edited.abc;
    measured = edited;
  }
  if(measured.middle === null) throw new Error('The adjusted score has no vocal notes.');
  const transpose = target === undefined ? (request.transpose ?? 0) : target - measured.middle;
  if(!Number.isInteger(transpose) || Math.abs(transpose)>24) throw new Error('Target pitch is outside the supported transposition range.');
  const middle = measured.middle + transpose;
  const inRange = middle >= measured.range[0] && middle <= measured.range[1];
  return { request: { ...request, abc, cot, lm_batch_size: 1, transpose: transpose || undefined }, middle, inRange };
}
