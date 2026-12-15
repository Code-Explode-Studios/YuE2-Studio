// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { albumRequests, albumTrackError, parseAlbumTrack } from './albumCreator';

describe('album TXT import', () => {
  const source = '\uFEFF[TITLE]\r\nFirst song\r\n\r\n[STYLE]\r\nCountry, warm vocals\r\n\r\n[LYRICS]\r\n[Verse 1]\r\nA new day\r\n[Chorus]\r\nSing again';
  it('preserves verse markers and normalizes Windows line endings', () => {
    const track = parseAlbumTrack('01.txt', source);
    expect(track).toMatchObject({ title:'First song', style:'Country, warm vocals', lyrics:'[Verse 1]\nA new day\n[Chorus]\nSing again' });
    expect(albumTrackError(track)).toBeUndefined();
  });
  it('uses the filename if a title is omitted', () => {
    const track = parseAlbumTrack('Album/02 Second.txt', '[STYLE]\nRock\n[LYRICS]\nHello');
    expect(track.title).toBe('02 Second');
  });
  it('rejects missing or repeated required sections', () => {
    expect(albumTrackError(parseAlbumTrack('bad.txt','[STYLE]\nRock'))).toBeTruthy();
    expect(albumTrackError(parseAlbumTrack('bad.txt','[STYLE]\nRock\n[STYLE]\nPop\n[LYRICS]\nHello'))).toContain('Duplicate');
  });
  it('checks combined Flash text length without truncation', () => {
    const track = parseAlbumTrack('track.txt','[STYLE]\nRock\n[LYRICS]\n'+'a'.repeat(4096));
    expect(albumTrackError(track,4096)).toContain('exceed');
    expect(track.lyrics).toHaveLength(4096);
    expect(albumTrackError(track,8192)).toBeUndefined();
  });
  it('makes independent requests in track order, with one generation per variation', () => {
    const a = parseAlbumTrack('01.txt',source);
    const b = parseAlbumTrack('02.txt','[TITLE]\nSecond\n[STYLE]\nJazz\n[LYRICS]\nBye');
    const requests = albumRequests([a,b],2,{ style:'',lyrics:'',music_source:{kind:'local'}, seed:12,lm_seed:34 },'album-1',false);
    expect(requests.map(r=>r.title)).toEqual(['First song · Take 1','First song · Take 2','Second · Take 1','Second · Take 2']);
    expect(requests[2]).toMatchObject({style:'Jazz',lyrics:'Bye',playlist_id:'album-1',lm_batch_size:1,synth_batch_size:1,seed:12,lm_seed:34});
    expect(requests[1].seed).toBe(13);
  });
});
