/**
 * Word blending ("sound it out, then say it"), built from the recorded phonics sounds.
 *
 * A word is split into sound tiles with `tokenize` (digraphs and long vowels stay one tile).
 * Each tile plays its recorded sound from /audio/sounds/<tile>.mp3, scheduled sample-accurately
 * with the Web Audio API so the sounds can run slowly, then quickly into each other, and finally
 * the real recording of the whole word plays. Every clip must pass the same approval check as
 * the rest of the app (`isApproved`); otherwise nothing plays.
 */
import {audioByPath, isApproved, onStopAudio, stopAudio} from './audio';

export type BlendMode = 'sounds' | 'blend';
export type BlendResult = 'played' | 'unapproved' | 'playback-error' | 'stopped';
export type BlendStep = {at: number; duration: number; path: string; tiles: number[]};

/** Silence between sounds when sounding out slowly ("g … e … r … i"). */
export const SLOW_GAP = 0.45;
/** Pause between the slow pass, the quick pass and the whole word. */
export const PASS_PAUSE = 0.55;
/** In the quick pass each sound starts slightly before the previous one ends. */
export const QUICK_OVERLAP = 0.05;

export const soundPath = (tile: string) => `/audio/sounds/${tile}.mp3`;
export const wordPath = (word: string) => `/audio/words/${word.toLowerCase()}.mp3`;

const playable = (path: string) => isApproved(audioByPath(path));

export function blendAvailability(tiles: string[], word?: string) {
  const missing = tiles.filter(t => !playable(soundPath(t)));
  return {soundsOk: tiles.length > 0 && missing.length === 0, missing, wordOk: !!word && playable(wordPath(word))};
}

/**
 * Timeline for a blend. `durations[i]` is the length in seconds of tile i's sound.
 *  - 'sounds': each sound once, slowly, with a gap after each.
 *  - 'blend':  slow pass, then a quick pass with the sounds running into each other, then the
 *              whole-word recording (if one exists) with every tile highlighted.
 */
export function planBlend(tiles: string[], durations: number[], mode: BlendMode,
  word?: {path: string; duration: number} | null): {steps: BlendStep[]; total: number} {
  const steps: BlendStep[] = [];
  let t = 0;
  tiles.forEach((tile, i) => {
    steps.push({at: t, duration: durations[i], path: soundPath(tile), tiles: [i]});
    t += durations[i] + (i < tiles.length - 1 ? SLOW_GAP : 0);
  });
  if (mode === 'sounds' || tiles.length === 0) return {steps, total: t};

  t += PASS_PAUSE;
  let end = t;
  tiles.forEach((tile, i) => {
    steps.push({at: t, duration: durations[i], path: soundPath(tile), tiles: [i]});
    end = Math.max(end, t + durations[i]);
    const next = durations[i + 1];
    const overlap = next === undefined ? 0 : Math.min(QUICK_OVERLAP, durations[i] * 0.2, next * 0.2);
    t += durations[i] - overlap;
  });
  t = end;
  if (word) {
    t += PASS_PAUSE;
    steps.push({at: t, duration: word.duration, path: word.path, tiles: tiles.map((_, i) => i)});
    t += word.duration;
  }
  return {steps, total: t};
}

// ---------------------------------------------------------------------------------------------
// Web Audio playback
// ---------------------------------------------------------------------------------------------
type WindowWithWebkit = Window & {webkitAudioContext?: typeof AudioContext};
let context: AudioContext | undefined;
function audioContext(): AudioContext | undefined {
  if (context) return context;
  const Ctor = typeof window === 'undefined' ? undefined : window.AudioContext ?? (window as WindowWithWebkit).webkitAudioContext;
  if (!Ctor) return undefined;
  context = new Ctor();
  return context;
}

/** A clip could not be loaded: the file is missing (404 / HTML fallback) or could not be decoded. */
export class AudioLoadError extends Error {
  constructor(readonly path: string, readonly kind: 'missing' | 'decode') {
    super(`${kind === 'missing' ? 'Missing audio file' : 'Could not decode audio file'}: ${path}`);
  }
}

const rawCache = new Map<string, Promise<ArrayBuffer>>();
const decodedCache = new Map<string, Promise<AudioBuffer>>();
function fetchRaw(path: string): Promise<ArrayBuffer> {
  let p = rawCache.get(path);
  if (!p) {
    p = fetch(path).then(r => {
      const type = r.headers.get('content-type') || '';
      if (!r.ok || type.startsWith('text/html')) throw new AudioLoadError(path, 'missing');
      return r.arrayBuffer();
    }, () => { throw new AudioLoadError(path, 'missing'); });
    rawCache.set(path, p);
    p.catch(() => rawCache.delete(path));
  }
  return p;
}
/** Fetch the raw bytes of a clip (cached). Safe before any user gesture: no audio is created. */
export function prefetchClip(path: string): Promise<ArrayBuffer> { return fetchRaw(path); }

/** Decode a clip once and cache it. */
export function loadBuffer(ctx: AudioContext, path: string): Promise<AudioBuffer> {
  let p = decodedCache.get(path);
  if (!p) {
    // Copy the bytes: decodeAudioData detaches the buffer it is given.
    p = fetchRaw(path).then(raw => new Promise<AudioBuffer>((resolve, reject) =>
      ctx.decodeAudioData(raw.slice(0), resolve, () => reject(new AudioLoadError(path, 'decode')))));
    decodedCache.set(path, p);
    p.catch(() => decodedCache.delete(path));
  }
  return p;
}

/** Start downloading a word's clips in the background so blending starts instantly. */
export function preloadBlend(tiles: string[], word?: string) {
  const {soundsOk, wordOk} = blendAvailability(tiles, word);
  if (!soundsOk || typeof fetch === 'undefined') return;
  for (const path of [...new Set(tiles.map(soundPath)), ...(wordOk && word ? [wordPath(word)] : [])]) fetchRaw(path).catch(() => undefined);
}

let session = 0;
let active: {sources: AudioScheduledSourceNode[]; timers: number[]; finish: (r: BlendResult) => void} | undefined;
const oneShots = new Set<AudioScheduledSourceNode>();
function cancelAll() {
  session++;
  for (const s of oneShots) { try { s.stop(); } catch { /* already stopped */ } }
  oneShots.clear();
  if (!active) return;
  const {sources, timers, finish} = active;
  active = undefined;
  for (const s of sources) { try { s.stop(); } catch { /* already stopped */ } }
  for (const t of timers) window.clearTimeout(t);
  finish('stopped');
}
onStopAudio(cancelAll);

/** How one clip is played: a slice of the buffer (`offset`, `duration`), at a level, with a fade-out. */
export type ClipShape = {offset?: number; duration?: number; level?: number; fadeOut?: number};

function schedule(ctx: AudioContext, buffer: AudioBuffer, when: number, shape: ClipShape = {}): AudioBufferSourceNode {
  const offset = Math.min(Math.max(0, shape.offset ?? 0), Math.max(0, buffer.duration - 0.02));
  const duration = Math.max(0.02, Math.min(shape.duration ?? buffer.duration - offset, buffer.duration - offset));
  const level = shape.level ?? 1;
  const fadeOut = Math.min(shape.fadeOut ?? 0.015, duration / 2);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const gain = ctx.createGain();
  // Tiny ramps keep overlapping sounds free of clicks.
  const end = when + duration;
  gain.gain.setValueAtTime(0, when);
  gain.gain.linearRampToValueAtTime(level, when + 0.008);
  gain.gain.setValueAtTime(level, Math.max(when + 0.008, end - fadeOut));
  gain.gain.linearRampToValueAtTime(0, end);
  source.connect(gain).connect(ctx.destination);
  source.start(when, offset, duration);
  return source;
}

/** Prepare the audio context. Call synchronously inside the tap/click handler (mobile browsers). */
export function unlock(): AudioContext | undefined {
  const ctx = audioContext();
  if (ctx && ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/**
 * One clip on a timeline: when it starts (seconds from the start), how it is shaped, and which tiles
 * light up. A `silent` clip (the glottal stop) plays nothing; it only lights its tiles for its duration.
 */
export type TimelineClip = ClipShape & {path: string; at: number; tiles: number[]; silent?: boolean};
export type TimelineOutcome = {status: BlendResult | 'missing'; path?: string};

/**
 * Play a timeline of clips, sample-accurately, as the one active playback. Loads (and caches) every
 * clip first, then asks `plan` to lay them out using the decoded buffers (so plans can use real
 * durations). Any earlier playback is stopped first, and `stopAudio()` stops this one.
 * Call it directly from the tap handler: the audio context is unlocked synchronously.
 */
export async function playTimeline(paths: string[], plan: (buffer: (path: string) => AudioBuffer) => {clips: TimelineClip[]; total: number},
  onHighlight: (tiles: number[]) => void): Promise<TimelineOutcome> {
  const ctx = unlock();
  if (!ctx) return {status: 'playback-error'};
  stopAudio(); // stops any other clip or blend
  const id = ++session;
  const loaded = new Map<string, AudioBuffer>();
  try {
    const unique = [...new Set(paths)];
    const buffers = await Promise.all(unique.map(p => loadBuffer(ctx, p)));
    unique.forEach((p, i) => loaded.set(p, buffers[i]));
    if (ctx.state === 'suspended') await ctx.resume();
  } catch (e) {
    if (id !== session) return {status: 'stopped'};
    return e instanceof AudioLoadError && e.kind === 'missing' ? {status: 'missing', path: e.path} : {status: 'playback-error', path: e instanceof AudioLoadError ? e.path : undefined};
  }
  if (id !== session) return {status: 'stopped'};

  const {clips, total} = plan(p => loaded.get(p)!);
  const lead = 0.05;
  const start = ctx.currentTime + lead;
  return new Promise<TimelineOutcome>(resolve => {
    const sources: AudioScheduledSourceNode[] = [];
    const timers: number[] = [];
    try {
      for (const clip of clips) {
        if (!clip.silent) sources.push(schedule(ctx, loaded.get(clip.path)!, start + clip.at, clip));
        timers.push(window.setTimeout(() => onHighlight(clip.tiles), (lead + clip.at) * 1000));
      }
    } catch {
      for (const s of sources) { try { s.stop(); } catch { /* ignore */ } }
      for (const t of timers) window.clearTimeout(t);
      resolve({status: 'playback-error'});
      return;
    }
    timers.push(window.setTimeout(() => { active = undefined; onHighlight([]); resolve({status: 'played'}); }, (lead + total) * 1000 + 80));
    active = {sources, timers, finish: r => { onHighlight([]); resolve({status: r}); }};
  });
}

/** Sound out (and optionally blend) a word. `onHighlight` receives the tile indices to light up. */
export async function playBlend(tiles: string[], word: string | undefined, mode: BlendMode,
  onHighlight: (tiles: number[]) => void): Promise<BlendResult> {
  const {soundsOk, wordOk} = blendAvailability(tiles, word);
  if (!soundsOk) return 'unapproved';
  const withWord = mode === 'blend' && wordOk && !!word;
  const paths = [...tiles.map(soundPath), ...(withWord ? [wordPath(word!)] : [])];
  const outcome = await playTimeline(paths, buffer => {
    const plan = planBlend(tiles, tiles.map(t => buffer(soundPath(t)).duration), mode,
      withWord ? {path: wordPath(word!), duration: buffer(wordPath(word!)).duration} : null);
    return {clips: plan.steps, total: plan.total};
  }, onHighlight);
  return outcome.status === 'missing' ? 'playback-error' : outcome.status;
}

/**
 * Play a single approved clip right away without stopping other one-shots, so sounds can run
 * into each other when a child slides a finger along the word. Resolves when the clip ends.
 */
export async function playClip(path: string): Promise<BlendResult> {
  const r = await playClipShaped(path);
  return r.status === 'missing' ? 'playback-error' : r.status;
}

/** Like `playClip`, but reports a missing file separately and can play a slice of the clip at a level. */
export async function playClipShaped(path: string, shape: ClipShape = {}): Promise<TimelineOutcome> {
  if (!playable(path)) return {status: 'unapproved'};
  const ctx = unlock();
  if (!ctx) return {status: 'playback-error'};
  const id = session;
  let buffer: AudioBuffer;
  try { buffer = await loadBuffer(ctx, path); } catch (e) {
    return {status: e instanceof AudioLoadError && e.kind === 'missing' ? 'missing' : 'playback-error', path};
  }
  if (id !== session) return {status: 'stopped'};
  const source = schedule(ctx, buffer, ctx.currentTime + 0.005, shape);
  oneShots.add(source);
  return new Promise(resolve => {
    source.onended = () => { const was = oneShots.delete(source); resolve({status: was ? 'played' : 'stopped'}); };
  });
}
