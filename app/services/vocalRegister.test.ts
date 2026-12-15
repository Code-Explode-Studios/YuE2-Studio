import { beforeEach, describe, expect, it, vi } from 'vitest';
import { composeScore } from './transcription';
import { vocalOctave } from './scoreApi';
import { prepareVocalRegister, vocalNoteName, vocalTargetNote, vocalTargetShift } from './vocalRegister';
import type { YueRequest } from '../types';

vi.mock('./transcription', () => ({ composeScore: vi.fn() }));
vi.mock('./scoreApi', () => ({ vocalOctave: vi.fn(), failed: (answer: { ok: boolean }) => !answer.ok }));
const compose = vi.mocked(composeScore);
const octave = vi.mocked(vocalOctave);
const score = (abc: string, middle: number) => ({ ok: true as const, abc, middle, in_range: true, range: [36, 79] as [number,number] });
const request: YueRequest = { style:'Country', lyrics:'Sing tonight', music_source:{kind:'local'}, lm_seed:12, seed:34, synth_batch_size:1 };
beforeEach(() => vi.resetAllMocks());

describe('first-generation vocal register', () => {
  it('composes once and lowers the vocal score before the audio request', async () => {
    compose.mockResolvedValue('original');
    octave.mockResolvedValueOnce(score('original',67)).mockResolvedValueOnce(score('lowered',55));
    const result = await prepareVocalRegister(request,'full',-1,undefined,new AbortController().signal);
    expect(compose).toHaveBeenCalledTimes(1);
    expect(octave).toHaveBeenNthCalledWith(2,'original',-1);
    expect(result.request).toMatchObject({abc:'lowered',cot:'full',lm_seed:12,seed:34,lm_batch_size:1});
    expect(result.middle).toBe(55);
    expect(result.request.transpose).toBeUndefined();
  });
  it('can target F3 from G4 with a vocal octave and whole-score semitones', async () => {
    octave.mockResolvedValueOnce(score('original',67)).mockResolvedValueOnce(score('lowered',55));
    const result = await prepareVocalRegister({...request,abc:'original'},'full',0,53,new AbortController().signal);
    expect(compose).not.toHaveBeenCalled();
    expect(result.request.transpose).toBe(-2);
    expect(result.middle).toBe(53);
    expect(vocalNoteName(53)).toBe('F3');
  });
  it('rejects a score with no vocal notes', async () => {
    octave.mockResolvedValue({...score('empty',67),middle:null});
    await expect(prepareVocalRegister({...request,abc:'empty'},'melody',-1,undefined,new AbortController().signal)).rejects.toThrow('no vocal notes');
  });
  it('does not compose after cancellation', async () => {
    const controller = new AbortController();controller.abort();
    await expect(prepareVocalRegister(request,'full',-1,undefined,controller.signal)).rejects.toThrow();
    expect(compose).not.toHaveBeenCalled();
  });
  it('uses standard MIDI octave notation and bounds note choices', () => {
    expect(vocalNoteName(67)).toBe('G4');
    expect(vocalTargetShift(67,55)).toEqual({octaves:-1,semitones:0});
    expect(vocalTargetNote('')).toBeUndefined();
    expect(vocalTargetNote('55')).toBe(55);
    expect(vocalTargetNote('999')).toBeUndefined();
  });
});
