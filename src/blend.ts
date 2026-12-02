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

const rawCache = new Map<string, Promise<ArrayBuffer>>();
const decodedCache = new Map<string, Promise<AudioBuffer>>();
function fetchRaw(path: string): Promise<ArrayBuffer> {
  let p = rawCache.get(path);
  if (!p) {
    p = fetch(path).then(r => {
      const type = r.headers.get('content-type') || '';
      if (!r.ok || type.startsWith('text/html')) throw new Error(`missing ${path}`);
      return r.arrayBuffer();
    });
    rawCache.set(path, p);
    p.catch(() => rawCache.delete(path));
  }
  return p;
}
function loadBuffer(ctx: AudioContext, path: string): Promise<AudioBuffer> {
  let p = decodedCache.get(path);
  if (!p) {
    // Copy the bytes: decodeAudioData detaches the buffer it is given.
    p = fetchRaw(path).then(raw => new Promise<AudioBuffer>((resolve, reject) => ctx.decodeAudioData(raw.slice(0), resolve, reject)));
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

function schedule(ctx: AudioContext, buffer: AudioBuffer, when: number): AudioBufferSourceNode {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const gain = ctx.createGain();
  // Tiny ramps keep overlapping sounds free of clicks.
  const end = when + buffer.duration;
  gain.gain.setValueAtTime(0, when);
  gain.gain.linearRampToValueAtTime(1, when + 0.008);
  gain.gain.setValueAtTime(1, Math.max(when + 0.008, end - 0.015));
  gain.gain.linearRampToValueAtTime(0, end);
  source.connect(gain).connect(ctx.destination);
  source.start(when);
  return source;
}

/** Prepare the audio context. Call synchronously inside the tap/click handler (mobile browsers). */
function unlock(): AudioContext | undefined {
  const ctx = audioContext();
  if (ctx && ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** Sound out (and optionally blend) a word. `onHighlight` receives the tile indices to light up. */
export async function playBlend(tiles: string[], word: string | undefined, mode: BlendMode,
  onHighlight: (tiles: number[]) => void): Promise<BlendResult> {
  const {soundsOk, wordOk} = blendAvailability(tiles, word);
  if (!soundsOk) return 'unapproved';
  const ctx = unlock();
  if (!ctx) return 'playback-error';
  stopAudio(); // stops any other clip or blend
  const id = ++session;
  let buffers: AudioBuffer[];
  let wordBuffer: AudioBuffer | undefined;
  try {
    buffers = await Promise.all(tiles.map(t => loadBuffer(ctx, soundPath(t))));
    if (mode === 'blend' && wordOk && word) wordBuffer = await loadBuffer(ctx, wordPath(word));
    if (ctx.state === 'suspended') await ctx.resume();
  } catch { return id === session ? 'playback-error' : 'stopped'; }
  if (id !== session) return 'stopped';

  const plan = planBlend(tiles, buffers.map(b => b.duration), mode,
    wordBuffer && word ? {path: wordPath(word), duration: wordBuffer.duration} : null);
  const lookup = new Map<string, AudioBuffer>(tiles.map((t, i) => [soundPath(t), buffers[i]]));
  if (wordBuffer && word) lookup.set(wordPath(word), wordBuffer);
  const lead = 0.05;
  const start = ctx.currentTime + lead;
  return new Promise<BlendResult>(resolve => {
    const sources: AudioScheduledSourceNode[] = [];
    const timers: number[] = [];
    try {
      for (const step of plan.steps) {
        sources.push(schedule(ctx, lookup.get(step.path)!, start + step.at));
        timers.push(window.setTimeout(() => onHighlight(step.tiles), (lead + step.at) * 1000));
      }
    } catch {
      for (const s of sources) { try { s.stop(); } catch { /* ignore */ } }
      for (const t of timers) window.clearTimeout(t);
      resolve('playback-error');
      return;
    }
    timers.push(window.setTimeout(() => { active = undefined; onHighlight([]); resolve('played'); }, (lead + plan.total) * 1000 + 80));
    active = {sources, timers, finish: r => { onHighlight([]); resolve(r); }};
  });
}

/**
 * Play a single approved clip right away without stopping other one-shots, so sounds can run
 * into each other when a child slides a finger along the word. Resolves when the clip ends.
 */
export async function playClip(path: string): Promise<BlendResult> {
  if (!playable(path)) return 'unapproved';
  const ctx = unlock();
  if (!ctx) return 'playback-error';
  const id = session;
  let buffer: AudioBuffer;
  try { buffer = await loadBuffer(ctx, path); } catch { return 'playback-error'; }
  if (id !== session) return 'stopped';
  const source = schedule(ctx, buffer, ctx.currentTime + 0.005);
  oneShots.add(source);
  return new Promise(resolve => {
    source.onended = () => { const was = oneShots.delete(source); resolve(was ? 'played' : 'stopped'); };
  });
}
