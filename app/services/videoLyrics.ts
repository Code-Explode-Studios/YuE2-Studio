import { getCurrentLrcIndex, lineProgress, type LrcLine } from './lrc-parser';

export interface LyricPage { text: string; start: number; end: number }

/** Keep original character positions for the karaoke sweep. Split overlong
 * words on Unicode code point boundaries rather than losing any part of the lyric. */
export function lyricPages(text: string, maxWidth: number, measure: (text: string) => number): LyricPage[] {
  const pages: LyricPage[] = [];
  const tokens = Array.from(text.matchAll(/\S+/gu));
  let start = -1, end = 0;
  const flush = () => {
    if (start >= 0) pages.push({ text: text.slice(start, end), start, end });
    start = -1;
  };
  for (const token of tokens) {
    const at = token.index!, finish = at + token[0].length;
    if (start >= 0 && measure(text.slice(start, finish)) <= maxWidth) { end = finish; continue; }
    flush();
    if (measure(token[0]) <= maxWidth) { start = at; end = finish; continue; }
    let offset = at;
    for (const char of Array.from(token[0])) {
      if (start >= 0 && measure(text.slice(start, offset + char.length)) > maxWidth) flush();
      if (start < 0) start = offset;
      offset += char.length;
      end = offset;
    }
  }
  flush();
  return pages;
}

export function activeLyricPage(pages: LyricPage[], consumed: number): number {
  if (!pages.length) return -1;
  const next = pages.findIndex(page => consumed < page.end);
  return next < 0 ? pages.length - 1 : next;
}

export function lyricBounds(width: number, height: number, x: number, y: number, fontSize: number, portrait: boolean, rows = 1) {
  const marginX = width * .06, marginTop = height * (portrait ? .12 : .05), marginBottom = height * (portrait ? .18 : .05);
  const size = Math.max(8, Math.min(fontSize, (width - 2 * marginX) / 3, (height - marginTop - marginBottom) / (Math.max(1, rows) * 1.6)));
  const padding = size * .45;
  const maxWidth = width - marginX * 2 - padding * 2;
  return { size, padding, maxWidth, left: marginX, right: width - marginX, top: marginTop, bottom: height - marginBottom,
    x: Math.max(marginX, Math.min(width - marginX, x)), y: Math.max(marginTop, Math.min(height - marginBottom - size * 1.6 * rows, y)) };
}

export interface VideoLyricOptions {
  width: number; height: number; x: number; y: number; fontSize: number;
  style: 'karaoke' | 'lines' | 'scroll'; maxLines: number; showSections: boolean;
  color: string; background: string; opacity: number; highlight: string; time: number;
  selected?: boolean; letterbox?: number;
}
function rgba(hex: string, opacity: number) {
  const match = /^#([\da-f]{6})$/i.exec(hex);
  const n = match ? parseInt(match[1], 16) : 0;
  return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + Math.max(0, Math.min(1, opacity)) + ')';
}

export function drawVideoLyrics(ctx: CanvasRenderingContext2D, source: LrcLine[], o: VideoLyricOptions) {
  const lines = o.showSections ? source : source.filter(line => !line.isSection);
  const index = getCurrentLrcIndex(lines, o.time);
  if (index < 0) return;
  const line = lines[index];
  const next = lines[index + 1]?.time ?? Math.max(line.time + 5, (line.words?.at(-1)?.time ?? line.time) + 1);
  // Respect the next timestamp, including long phrases. Word-level timing
  // drives page changes and highlighting when enhanced LRC is available.
  const end = Math.max(line.time + .05, next);
  const progress = lineProgress(line, o.time, end);
  if (index === lines.length - 1 && o.time > end + 1) return;
  const count = o.style === 'lines' ? Math.max(1, Math.min(3, Math.floor(o.maxLines) || 1)) : 1;
  const requested = Number.isFinite(o.fontSize) ? o.fontSize : 50;
  const b = lyricBounds(o.width, o.height, o.x, o.y, requested, o.height > o.width, count);
  const bar = o.letterbox ?? 0;
  const top = Math.max(b.top, bar), bottom = Math.min(b.bottom, o.height - bar);
  ctx.save();
  ctx.beginPath(); ctx.rect(b.left, top, b.right - b.left, Math.max(0, bottom - top)); ctx.clip();
  ctx.font = 'bold ' + b.size + 'px Inter, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2, b.size * .045);
  const measure = (text: string) => ctx.measureText(text).width;
  const draw = (text: string, row: number, fraction: number, alpha: number, karaoke: boolean) => {
    const textWidth = Math.min(b.maxWidth, measure(text));
    const pillWidth = textWidth + b.padding * 2, pillHeight = b.size * 1.45;
    const center = Math.max(b.left + pillWidth / 2, Math.min(b.right - pillWidth / 2, b.x));
    const y = Math.max(top + pillHeight / 2, Math.min(bottom - pillHeight / 2 - (count - 1) * b.size * 1.6, b.y + pillHeight / 2)) + row * b.size * 1.6;
    const x = center - textWidth / 2;
    ctx.fillStyle = rgba(o.background, o.opacity / 100 * alpha);
    ctx.beginPath(); ctx.roundRect(center - pillWidth / 2, y - pillHeight / 2, pillWidth, pillHeight, b.size * .4); ctx.fill();
    ctx.strokeStyle = rgba('#000000', .85 * alpha); ctx.fillStyle = rgba(o.color, alpha);
    ctx.strokeText(text, x, y, b.maxWidth); ctx.fillText(text, x, y, b.maxWidth);
    if (karaoke) {
      ctx.save(); ctx.beginPath(); ctx.rect(x, y - pillHeight / 2, textWidth * fraction, pillHeight); ctx.clip();
      ctx.fillStyle = o.highlight; ctx.strokeText(text, x, y, b.maxWidth); ctx.fillText(text, x, y, b.maxWidth); ctx.restore();
    }
    if (o.selected) { ctx.strokeStyle = '#ec4899'; ctx.setLineDash([6,4]); ctx.strokeRect(center-pillWidth/2,y-pillHeight/2,pillWidth,pillHeight);ctx.setLineDash([]); }
  };
  // lineProgress counts letters, not inter-word spaces. Convert back to a
  // character offset so a long line switches pages at its actual word boundary.
  const consumedLetters = progress * line.text.replace(/\s/gu, '').length;
  let consumed = 0, letters = 0;
  for (const char of line.text) {
    if (!/\s/u.test(char)) {
      if (letters + char.length > consumedLetters) { consumed += consumedLetters - letters; break; }
      letters += char.length;
    }
    consumed += char.length;
  }
  const pages = lyricPages(line.text, b.maxWidth, measure);
  const pageIndex = activeLyricPage(pages, consumed);
  if (o.style === 'scroll') {
    const w = measure(line.text), available = b.right - b.left;
    const y = Math.max(top + b.size, Math.min(bottom - b.size, b.y + b.size * .7));
    ctx.fillStyle = rgba(o.background, o.opacity / 100); ctx.fillRect(b.left, y-b.size*.75, available, b.size*1.5);
    const x = b.left + Math.max(0,(available-w)/2) - Math.max(0,w-available)*progress;
    ctx.strokeStyle = '#000'; ctx.fillStyle = o.color;
    ctx.strokeText(line.text,x,y); ctx.fillText(line.text,x,y);
  } else if (pageIndex >= 0) {
    const page = pages[pageIndex];
    const within = Math.max(0, Math.min(page.text.length, consumed-page.start));
    const whole = Math.floor(within);
    const filledWidth = measure(page.text.slice(0, whole)) + (measure(page.text.slice(0, Math.min(page.text.length, whole+1))) - measure(page.text.slice(0, whole))) * (within-whole);
    const fraction = Math.max(0, Math.min(1, filledWidth / Math.max(1, measure(page.text))));
    draw(page.text, 0, fraction, 1, o.style === 'karaoke');
    if (o.style === 'lines') {
      const following = [...pages.slice(pageIndex+1), ...lines.slice(index+1,index+count).flatMap(l => lyricPages(l.text,b.maxWidth,measure))];
      following.slice(0,count-1).forEach((p,i)=>draw(p.text,i+1,0,.7,false));
    }
  }
  ctx.restore();
}

export const VIDEO_SPEED_MIN = .5;
export const VIDEO_SPEED_MAX = 2;
export function videoSpeed(value: number): number {
  return Number.isFinite(value) ? Math.max(VIDEO_SPEED_MIN, Math.min(VIDEO_SPEED_MAX, value)) : 1;
}
export function videoFrameCount(duration: number, fps: number, speed: number): number {
  return Math.max(0, Math.ceil(duration / videoSpeed(speed) * fps));
}

/** Tape-style speed: normalize to a known sample rate, reinterpret that rate,
 * then resample for AAC. Unlike atempo, pitch follows speed. */
export function videoTapeAudioArgs(speed: number): string[] {
  const rate = videoSpeed(speed);
  return rate === 1 ? [] : ['-af', 'aresample=48000,asetrate=' + Math.round(48000 * rate) + ',aresample=48000'];
}
