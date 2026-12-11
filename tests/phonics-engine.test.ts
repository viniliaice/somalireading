// @vitest-environment jsdom
import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {SOMALI_SOUNDS, soundFile, type SomaliSound} from '../src/phonics/inventory';
import analysis from '../src/phonics/sound-analysis.json';

// ---------------------------------------------------------------------------------------------
// A fake Web Audio context that records what is scheduled, so timing and stopping can be checked.
// ---------------------------------------------------------------------------------------------
const durationOf = (path: string) => {
  const g = path.replace('/audio/sounds/', '').replace('.mp3', '');
  return (analysis.sounds.find(s => s.grapheme === g)?.durationMs ?? 400) / 1000;
};
class FakeSource {
  buffer: {duration: number; path: string} | null = null;
  started: {when: number; offset: number; duration: number} | null = null;
  stopped = false;
  onended: (() => void) | null = null;
  connect<T>(n: T) { return n; }
  start(when: number, offset = 0, duration?: number) { this.started = {when, offset, duration: duration ?? this.buffer!.duration}; }
  stop() { this.stopped = true; queueMicrotask(() => this.onended?.()); }
}
class FakeCtx {
  static instances: FakeCtx[] = [];
  state: 'running' | 'suspended' = 'suspended';
  currentTime = 0;
  destination = {};
  sources: FakeSource[] = [];
  resumed = 0;
  constructor() { FakeCtx.instances.push(this); }
  createBufferSource() { const s = new FakeSource(); this.sources.push(s); return s; }
  createGain() { return {gain: {setValueAtTime() {}, linearRampToValueAtTime() {}}, connect<T>(n: T) { return n; }}; }
  decodeAudioData(raw: ArrayBuffer, ok: (b: unknown) => void, fail: (e: unknown) => void) {
    const path = new TextDecoder().decode(raw);
    if (path.startsWith('BAD')) fail(new Error('bad'));
    else ok({duration: durationOf(path), path});
  }
  resume() { this.resumed++; this.state = 'running'; return Promise.resolve(); }
}

let fetched: string[] = [];
let missingPaths = new Set<string>();
const fakeFetch = vi.fn(async (path: string) => {
  fetched.push(path);
  const missing = missingPaths.has(path);
  return {
    ok: !missing, status: missing ? 404 : 200,
    headers: {get: () => (missing ? 'text/html' : 'audio/mpeg')},
    arrayBuffer: async () => new TextEncoder().encode(path).buffer,
  };
});

type Engine = typeof import('../src/phonics/engine');
let engine: Engine;
let audio: typeof import('../src/audio');

beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  FakeCtx.instances = [];
  fetched = [];
  missingPaths = new Set();
  (window as unknown as {AudioContext: unknown}).AudioContext = FakeCtx;
  vi.stubGlobal('fetch', fakeFetch);
  engine = await import('../src/phonics/engine');
  audio = await import('../src/audio');
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

const ctx = () => FakeCtx.instances[0];
const live = () => ctx().sources.filter(s => !s.stopped);
const paths = (sources: FakeSource[]) => sources.map(s => s.buffer!.path);
const run = (ms = 10_000) => vi.advanceTimersByTimeAsync(ms);

describe('the 31 recorded sounds', () => {
  it('has exactly the 31 sounds, each mapped to its own file, all present and approved', async () => {
    expect(SOMALI_SOUNDS).toHaveLength(31);
    expect(new Set(SOMALI_SOUNDS).size).toBe(31);
    for (const s of SOMALI_SOUNDS) {
      expect(soundFile(s)).toBe(`/audio/sounds/${s}.mp3`);
      const file = join('public', soundFile(s));
      expect(existsSync(file), file).toBe(true);
      const head = readFileSync(file).subarray(0, 3);
      const isMp3 = head.toString('latin1') === 'ID3' || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0);
      expect(isMp3, `${file} is an MP3`).toBe(true);
      expect(audio.isApproved(audio.audioByPath(soundFile(s))), s).toBe(true);
    }
  });

  it('has timing analysis for every sound, with gentle level changes only', () => {
    expect(analysis.sounds.map(s => s.grapheme).sort()).toEqual([...SOMALI_SOUNDS].sort());
    for (const s of analysis.sounds) {
      expect(Math.abs(s.gainDb), s.grapheme).toBeLessThanOrEqual(6);
      expect(s.peakDb + s.gainDb, s.grapheme).toBeLessThanOrEqual(-0.95); // -1 dBFS ceiling (values are rounded to 0.1 dB)
      expect(s.clippedSamples, s.grapheme).toBe(0);
      // Quiet fricatives keep at least 300 ms of sound: nothing is trimmed aggressively.
      if (['s', 'sh', 'f', 'h'].includes(s.grapheme)) expect(s.activeMs, s.grapheme).toBeGreaterThanOrEqual(300);
      // Vowels are never shortened in blend mode.
      if (['a', 'e', 'i', 'o', 'u', 'aa', 'ee', 'ii', 'oo', 'uu'].includes(s.grapheme)) expect(s.blendEndMs, s.grapheme).toBeNull();
      // Held consonants (Anas says them as "Ma", "Na"...) are only cut where the added vowel starts,
      // and always keep at least 150 ms of the consonant.
      if (['l', 'm', 'n', 'r', 'w', 'y'].includes(s.grapheme) && s.blendEndMs != null) expect(s.blendEndMs - s.leadSilenceMs, s.grapheme).toBeGreaterThanOrEqual(150);
    }
  });

  it('short "a" is a real vowel, clearly shorter than "aa", with its own honest audit record', () => {
    const a = analysis.sounds.find(s => s.grapheme === 'a')!;
    const aa = analysis.sounds.find(s => s.grapheme === 'aa')!;
    expect(a.vowelLikeMs).toBeGreaterThanOrEqual(120); // the old breath-only file measured 50 ms
    expect(a.notes).toEqual([]);
    expect(aa.activeMs).toBeGreaterThan(a.activeMs);
    const entry = audio.audioById('sound:a')!;
    expect(audio.isApproved(entry)).toBe(true);
    expect(entry.speaker).toMatch(/ElevenLabs|synthetic/i);
    for (const form of ['upper', 'lower']) expect(audio.audioById(`name:a:${form}`)!.speaker).toBe(entry.speaker);
    // the owner's own recordings keep the owner's record
    expect(audio.audioById('sound:c')!.speaker).toMatch(/Project owner/);
    expect(audio.audioById('word:af')!.speaker).toMatch(/Project owner/);
  });

  it('labels the Anas recordings as an AI voice, and keeps c and dh as the owner\'s', () => {
    for (const g of audio.ANAS_SOUNDS) {
      const e = audio.audioById(`sound:${g}`)!;
      expect(audio.isApproved(e), g).toBe(true);
      expect(e.speaker, g).toMatch(/Anas/);
    }
    for (const w of audio.ANAS_WORDS) expect(audio.audioById(`word:${w}`)!.speaker, w).toMatch(/Anas/);
    expect(audio.audioById('name:b:upper')!.speaker).toMatch(/Anas/);
    for (const g of ['c', 'dh', 'e', 'i', 'o', 'u']) expect(audio.audioById(`sound:${g}`)!.speaker, g).toMatch(/Project owner/);
    for (const w of ['caano', 'dhar', 'bisad']) expect(audio.audioById(`word:${w}`)!.speaker, w).toMatch(/Project owner/);
  });

  it('checks that all 31 files load, and names any that do not', async () => {
    const ok = await engine.checkSoundInventory(fakeFetch as unknown as typeof fetch);
    expect(ok.filter(r => r.ok)).toHaveLength(31);
    missingPaths.add('/audio/sounds/kh.mp3');
    const bad = await engine.checkSoundInventory(fakeFetch as unknown as typeof fetch);
    expect(bad.filter(r => !r.ok)).toEqual([{sound: 'kh', ok: false, problem: 'HTTP 404'}]);
  });
});

describe('planning a reading', () => {
  const sounds: SomaliSound[] = ['c', 'aa', 'n', 'o'];
  const durations = sounds.map(s => durationOf(soundFile(s)));

  it('sounds out in order with the chosen pause between sounds', () => {
    const slow = engine.planReading(sounds, durations, 'sound-out', 0.8);
    expect(slow.clips.map(c => c.sound)).toEqual(sounds);
    expect(slow.clips.map(c => c.tiles)).toEqual([[0], [1], [2], [3]]);
    for (let i = 1; i < 4; i++) {
      const prev = slow.clips[i - 1];
      expect(slow.clips[i].at).toBeCloseTo(prev.at + prev.duration + 0.8);
    }
    const fast = engine.planReading(sounds, durations, 'sound-out', 0.3);
    expect(fast.total).toBeLessThan(slow.total);
    // Sound-out plays each recording whole (only the silence before it is skipped).
    slow.clips.forEach((c, i) => expect(c.offset + c.duration).toBeCloseTo(durations[i]));
  });

  it('blends with the sounds running into each other, much faster than sounding out', () => {
    const blend = engine.planReading(sounds, durations, 'blend');
    const out = engine.planReading(sounds, durations, 'sound-out');
    expect(blend.clips.map(c => c.sound)).toEqual(sounds);
    for (let i = 1; i < 4; i++) {
      const prev = blend.clips[i - 1];
      const overlap = prev.at + prev.duration - blend.clips[i].at;
      expect(overlap).toBeGreaterThan(0);
      expect(overlap).toBeLessThanOrEqual(0.25 * Math.min(prev.duration, blend.clips[i].duration) + 1e-9);
    }
    expect(blend.total).toBeLessThan(out.total * 0.6);
  });

  it('stops a consonant with an added vowel early in blend mode only', () => {
    const dh = analysis.sounds.find(s => s.grapheme === 'dh')!;
    expect(dh.blendEndMs).not.toBeNull();
    const [blendDh] = engine.planReading(['dh'], [durationOf(soundFile('dh'))], 'blend').clips;
    expect(blendDh.offset + blendDh.duration).toBeCloseTo(dh.blendEndMs! / 1000);
    const [outDh] = engine.planReading(['dh'], [durationOf(soundFile('dh'))], 'sound-out').clips;
    expect(outDh.offset + outDh.duration).toBeCloseTo(durationOf(soundFile('dh')));
  });

  it('keeps pauses within safe limits', () => {
    const tooLong = engine.planReading(['b', 'a'], [0.3, 0.3], 'sound-out', 99);
    expect(tooLong.clips[1].at - (tooLong.clips[0].at + tooLong.clips[0].duration)).toBeLessThanOrEqual(2.5);
    const tooTight = engine.planReading(['b', 'a'], [0.3, 0.3], 'blend', -1);
    expect(tooTight.clips[0].at + tooTight.clips[0].duration - tooTight.clips[1].at).toBeLessThanOrEqual(0.06 + 1e-9);
  });
});

describe('playing words', () => {
  it('does not create any audio before the first tap (no autoplay), even when preloading', async () => {
    engine.preloadWord('caano');
    await run(100);
    expect(FakeCtx.instances).toHaveLength(0);
    expect(fetched).toEqual(expect.arrayContaining(['/audio/sounds/c.mp3', '/audio/sounds/aa.mp3']));
  });

  it('sounds out "Caano" in order, highlighting each sound as it plays', async () => {
    const lit: (number | null)[] = [];
    const done = engine.readSomaliWord('Caano', 'sound-out', {onHighlight: i => lit.push(i)});
    await run();
    expect(await done).toMatchObject({status: 'played', sounds: ['c', 'aa', 'n', 'o']});
    expect(ctx().resumed).toBeGreaterThan(0); // unlocked inside the tap (needed on Android Chrome / iOS)
    const scheduled = ctx().sources;
    expect(paths(scheduled)).toEqual(['/audio/sounds/c.mp3', '/audio/sounds/aa.mp3', '/audio/sounds/n.mp3', '/audio/sounds/o.mp3']);
    const starts = scheduled.map(s => s.started!.when);
    expect([...starts].sort((a, b) => a - b)).toEqual(starts);
    expect(lit).toEqual([0, 1, 2, 3, null]);
  });

  it('blends the same recorded sounds, overlapping slightly', async () => {
    const done = engine.readSomaliWord('dhar', 'blend');
    await run();
    expect((await done).status).toBe('played');
    const s = ctx().sources;
    expect(paths(s)).toEqual(['/audio/sounds/dh.mp3', '/audio/sounds/a.mp3', '/audio/sounds/r.mp3']);
    expect(s[1].started!.when).toBeLessThan(s[0].started!.when + s[0].started!.duration);
  });

  it('decodes each recording once and reuses it', async () => {
    const first = engine.readSomaliWord('moos', 'sound-out');
    await run();
    await first;
    const again = engine.readSomaliWord('moos', 'blend');
    await run();
    await again;
    expect(fetched.filter(p => p === '/audio/sounds/m.mp3')).toHaveLength(1);
  });

  it('stops immediately, and replays from the start', async () => {
    const lit: (number | null)[] = [];
    const first = engine.readSomaliWord('shukumaan', 'sound-out', {onHighlight: i => lit.push(i)});
    await run(700);
    engine.stopReading();
    expect(await first).toMatchObject({status: 'stopped'});
    expect(live()).toHaveLength(0);
    expect(lit[lit.length - 1]).toBeNull();
    const count = ctx().sources.length;
    const second = engine.readSomaliWord('shukumaan', 'sound-out');
    await run();
    expect((await second).status).toBe('played');
    expect(paths(ctx().sources.slice(count))[0]).toBe('/audio/sounds/sh.mp3');
  });

  it('never lets rapid taps overlap: each new reading or sound stops the one before', async () => {
    const a = engine.readSomaliWord('caano', 'sound-out');
    const b = engine.readSomaliWord('bisad', 'blend'); // tapped again before the first even loaded
    await run(200);
    expect((await a).status).toBe('stopped');
    expect(paths(live())).toEqual(['b', 'i', 's', 'a', 'd'].map(s => soundFile(s as SomaliSound)));
    const tap1 = engine.playSomaliSound('kh');
    expect((await b).status).toBe('stopped');
    expect(live()).toHaveLength(0);
    await run(10);
    const tap2 = engine.playSomaliSound('sh');
    await run(10);
    expect(paths(live())).toEqual(['/audio/sounds/sh.mp3']);
    expect((await tap1).status).toBe('stopped');
    ctx().sources[ctx().sources.length - 1].onended?.();
    expect((await tap2).status).toBe('played');
  });

  it('explains clearly when a recording is missing, and plays nothing', async () => {
    missingPaths.add('/audio/sounds/kh.mp3');
    const done = engine.readSomaliWord('khudaar', 'blend');
    await run();
    const r = await done;
    expect(r.status).toBe('missing-audio');
    expect(r.missing).toEqual(['kh']);
    expect(r.message).toContain('kh');
    expect(r.message).toContain('/audio/sounds/kh.mp3');
    expect(ctx().sources).toHaveLength(0);
    const tap = engine.playSomaliSound('kh');
    await run();
    expect((await tap).status).toBe('missing-audio');
  });

  it('refuses words with unsupported characters without loading or playing anything', async () => {
    const r = await engine.readSomaliWord('pasta', 'sound-out');
    expect(r.status).toBe('unsupported');
    expect(r.unsupported.map(u => u.text)).toEqual(['p']);
    const n = await engine.readSomaliWord('1943', 'blend');
    expect(n).toMatchObject({status: 'unsupported'});
    expect(n.message).toMatch(/^Tani waa tiro: “1943”/);
    expect(await engine.readSomaliWord('', 'blend')).toMatchObject({status: 'empty'});
    expect(FakeCtx.instances).toHaveLength(0);
  });

  it('plays the glottal stop as a real stop: a sharp cut, silence, then a fresh start (blend)', async () => {
    const lit: (number | null)[] = [];
    const done = engine.readSomaliWord('su’aal', 'blend', {onHighlight: i => lit.push(i)});
    await run();
    expect(await done).toMatchObject({status: 'played', sounds: ['s', 'u', '’', 'aa', 'l']});
    const s = ctx().sources.map(x => x.started!);
    expect(s).toHaveLength(4); // s, u, aa, l — the stop itself plays nothing
    const silence = s[2].when - (s[1].when + s[1].duration);
    expect(silence).toBeGreaterThanOrEqual(engine.GLOTTAL_STOP_BLEND - 1e-9); // no overlap into or out of the stop
    expect(s[3].when).toBeLessThan(s[2].when + s[2].duration); // ordinary sounds still overlap slightly
    expect(lit).toContain(2); // the ’ tile lights up
    const plan = engine.planReading(['s', 'u', '’', 'aa', 'l'], [0.4, 0.3, 0, 0.7, 0.4], 'blend');
    expect(plan.clips[1].fadeOut).toBe(engine.GLOTTAL_CUT_FADE);
    expect(plan.clips[2]).toMatchObject({silent: true, duration: engine.GLOTTAL_STOP_BLEND, path: ''});
  });

  it('gives the glottal stop its own silent beat in sound-out mode', () => {
    const plan = engine.planReading(['d', 'a', '’'], [0.4, 0.3, 0], 'sound-out', 0.5);
    expect(plan.clips[2]).toMatchObject({silent: true, duration: engine.GLOTTAL_STOP_SOUND_OUT, tiles: [2]});
    expect(plan.clips[2].at).toBeCloseTo(plan.clips[1].at + plan.clips[1].duration + 0.5, 6);
  });

  it('leaves a longer pause between the words of a phrase', async () => {
    const done = engine.readSomaliWord('ba ba', 'blend');
    await run();
    await done;
    const s = ctx().sources.map(x => x.started!);
    expect(s[2].when - (s[1].when + s[1].duration)).toBeGreaterThanOrEqual(engine.WORD_PAUSE - 1e-9);
  });

  it('falls back to webkitAudioContext (older Android / iOS browsers)', async () => {
    vi.resetModules();
    delete (window as unknown as {AudioContext?: unknown}).AudioContext;
    (window as unknown as {webkitAudioContext: unknown}).webkitAudioContext = FakeCtx;
    const fresh = await import('../src/phonics/engine');
    const done = fresh.readSomaliWord('nal', 'blend');
    await run();
    expect((await done).status).toBe('played');
    delete (window as unknown as {webkitAudioContext?: unknown}).webkitAudioContext;
  });
});
