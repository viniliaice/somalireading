/**
 * Somali word sound-out engine.
 *
 *   readSomaliWord('Caano', 'sound-out')  ->  c … aa … n … o   (a full recording per sound, with a pause)
 *   readSomaliWord('Caano', 'blend')      ->  c-aa-n-o         (the same recordings run together)
 *
 * Every sound is one of the 31 approved recordings in /audio/sounds. Words are parsed with the strict
 * parser (any word a teacher types works; there is no word list), the recordings are decoded once and
 * cached, and each reading is scheduled sample-accurately with the Web Audio API through the shared
 * player in ../blend, so a new reading, a tapped sound or `stopReading()` always stops the previous
 * one — sounds never pile up. Nothing plays until the child taps a button (no autoplay).
 *
 * The glottal stop (’ in su’aal, da’) has no recording: it is a stop of the voice. In Blend the sound
 * before it ends sharply, the voice stays silent for a moment and the next sound starts fresh (no
 * overlap); in Sound out its tile lights up during a short silent beat. It is never skipped.
 *
 * Honest limitation: joining separately recorded sounds is not natural connected speech. Blend
 * mode helps children hear how sounds join; it does not replace a real recording of the word.
 */
import { audioByPath, isApproved, stopAudio } from '../audio';
import { playClipShaped, playTimeline, prefetchClip, type TimelineClip, type TimelineOutcome } from '../blend';
import { SOMALI_SOUNDS, isRecordedSound, soundFile, type ReadUnit, type SomaliSound } from './inventory';
import { parseSomaliWord, unsupportedSummary, wordStarts, type ParsedWord, type UnsupportedSegment } from './parser';
import { soundTiming } from './timing';

export type ReadMode = 'sound-out' | 'blend';

/** Pauses (seconds) between sounds in sound-out mode. */
export const SOUND_OUT_PACES = { slow: 0.8, medium: 0.5, fast: 0.3 } as const;
export type SoundOutPace = keyof typeof SOUND_OUT_PACES;
export const DEFAULT_SOUND_OUT_GAP = SOUND_OUT_PACES.medium;
/** Blend mode: each sound starts this much before the previous one ends (a negative gap = overlap). */
export const DEFAULT_BLEND_GAP = -0.03;

/** Extra quiet between the words of a phrase ("Iska warran?"). */
export const WORD_PAUSE = 0.35;

/** Glottal stop: how long its tile stays lit in Sound out (silent), and how long the voice stops in Blend. */
export const GLOTTAL_STOP_SOUND_OUT = 0.3;
export const GLOTTAL_STOP_BLEND = 0.09;
/** Blend: the sound before a glottal stop is cut off this sharply (seconds of fade). */
export const GLOTTAL_CUT_FADE = 0.012;

const SOUND_OUT_GAP_RANGE = [0.1, 2.5] as const;
const BLEND_GAP_RANGE = [-0.06, 0.2] as const;
const clamp = (x: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, x));

export type ReadStatus = 'played' | 'stopped' | 'unsupported' | 'unapproved' | 'missing-audio' | 'playback-error' | 'empty';
export type ReadResult = {
  status: ReadStatus;
  sounds: ReadUnit[];
  unsupported: UnsupportedSegment[];
  /** Sounds whose recording could not be found or is not approved. */
  missing: string[];
  /** A short, child/teacher-friendly Somali message ('' when the word played). */
  message: string;
};
export type ReadOptions = {
  /** Seconds between sounds. Sound-out: 0.1–2.5 s (default 0.5). Blend: -0.06–0.2 s (default -0.03, a slight overlap). */
  gap?: number;
  /** Called with the position of the sound being heard (in the word's sounds), or null when it ends. */
  onHighlight?: (soundIndex: number | null) => void;
  /** Sound positions that begin a new word of a phrase (a longer pause is left before them). */
  wordStarts?: readonly number[];
};

export type PlannedClip = TimelineClip & { sound: ReadUnit; index: number; offset: number; duration: number };

/**
 * Lay out a reading. `durations[i]` is the length in seconds of sound i's recording.
 *  - sound-out: each recording whole (only the silence before it is skipped), then `gap` seconds of quiet.
 *  - blend:     each sound from its onset to its end (or, for a recording with an added vowel, to the
 *               start of that vowel), starting just before the previous one ends.
 *  - a glottal stop (’) is a silent clip (its duration entry is ignored): in blend the sound before it
 *    fades out sharply and nothing overlaps it; in sound-out its tile is lit for a short silent beat.
 */
export function planReading(sounds: readonly ReadUnit[], durations: readonly number[], mode: ReadMode, gap?: number,
  starts: readonly number[] = []): { clips: PlannedClip[]; total: number } {
  const g = mode === 'sound-out' ? clamp(gap ?? DEFAULT_SOUND_OUT_GAP, SOUND_OUT_GAP_RANGE) : clamp(gap ?? DEFAULT_BLEND_GAP, BLEND_GAP_RANGE);
  const shaped = sounds.map((sound, i) => {
    if (!isRecordedSound(sound)) {
      return { sound, offset: 0, duration: mode === 'sound-out' ? GLOTTAL_STOP_SOUND_OUT : GLOTTAL_STOP_BLEND, level: 0, fadeOut: 0, silent: true };
    }
    const t = soundTiming(sound);
    const length = durations[i];
    if (mode === 'sound-out') {
      const offset = Math.min(Math.max(0, t.lead - 0.01), Math.max(0, length - 0.05));
      return { sound, offset, duration: length - offset, level: t.level, fadeOut: 0.015 };
    }
    const offset = Math.min(Math.max(0, t.lead - 0.005), Math.max(0, length - 0.06));
    const end = Math.min(length, t.blendEnd ?? t.soundEnd + 0.01);
    const beforeStop = i + 1 < sounds.length && !isRecordedSound(sounds[i + 1]);
    return { sound, offset, duration: Math.max(0.06, end - offset), level: t.level, fadeOut: beforeStop ? GLOTTAL_CUT_FADE : t.blendEnd != null ? 0.03 : 0.015 };
  });
  const clips: PlannedClip[] = [];
  let at = 0;
  shaped.forEach((c, i) => {
    clips.push({ ...c, index: i, path: isRecordedSound(c.sound) ? soundFile(c.sound) : '', at, tiles: [i] });
    const next = shaped[i + 1];
    if (!next) return;
    // An overlap is never more than a quarter of either sound, so no sound is swallowed.
    // Nothing overlaps a glottal stop: the voice really stops there.
    const stop = !isRecordedSound(c.sound) || !isRecordedSound(next.sound);
    const step = g >= 0 ? g : stop ? 0 : Math.max(g, -0.25 * Math.min(c.duration, next.duration));
    at += c.duration + (starts.includes(i + 1) ? Math.max(step, 0) + WORD_PAUSE : step);
  });
  const last = clips[clips.length - 1];
  return { clips, total: last ? last.at + last.duration : 0 };
}

const approved = (s: SomaliSound) => isApproved(audioByPath(soundFile(s)));

const MESSAGES = {
  unapproved: 'Codadka erayga weli lama ansixin.',
  playbackError: 'Codka ma shaqayn. Mar kale isku day.',
  empty: 'Eray lama qorin.',
};
const missingMessage = (sound: string) => `Codka “${sound}” lama helin (${soundFile(sound as SomaliSound)}). Fadlan macallinka u sheeg.`;

function result(status: ReadStatus, sounds: ReadUnit[], extra: Partial<ReadResult> = {}): ReadResult {
  return { status, sounds, unsupported: [], missing: [], message: '', ...extra };
}

function fromOutcome(o: TimelineOutcome, sounds: ReadUnit[]): ReadResult {
  if (o.status === 'played' || o.status === 'stopped') return result(o.status, sounds);
  if (o.status === 'unapproved') return result('unapproved', sounds, { message: MESSAGES.unapproved });
  const sound = sounds.filter(isRecordedSound).find(s => soundFile(s) === o.path);
  if (o.status === 'missing' && sound) return result('missing-audio', sounds, { missing: [sound], message: missingMessage(sound) });
  return result('playback-error', sounds, { missing: sound ? [sound] : [], message: MESSAGES.playbackError });
}

/** Whether a parsed word can be read aloud, and if not, why (without playing anything). */
export function checkReadable(word: string | ParsedWord): ReadResult {
  const parsed = typeof word === 'string' ? parseSomaliWord(word) : word;
  const sounds = parsed.sounds.map(s => s.sound);
  if (parsed.unsupported.length) {
    return result('unsupported', sounds, { unsupported: parsed.unsupported, message: unsupportedSummary(parsed) });
  }
  if (!sounds.some(isRecordedSound)) return result('empty', sounds, { message: MESSAGES.empty });
  const notApproved = sounds.filter(isRecordedSound).filter(s => !approved(s));
  if (notApproved.length) return result('unapproved', sounds, { missing: [...new Set(notApproved)], message: MESSAGES.unapproved });
  return result('played', sounds);
}

/** Play a sequence of sounds (a whole word, or a small combination like c+aa). Call from a tap handler. */
export async function readSounds(sounds: readonly ReadUnit[], mode: ReadMode, options: ReadOptions = {}): Promise<ReadResult> {
  const list = [...sounds];
  const recorded = list.filter(isRecordedSound);
  if (!recorded.length) return result('empty', list, { message: MESSAGES.empty });
  const notApproved = recorded.filter(s => !approved(s));
  if (notApproved.length) return result('unapproved', list, { missing: [...new Set(notApproved)], message: MESSAGES.unapproved });
  const outcome = await playTimeline(recorded.map(soundFile), buffer => {
    const plan = planReading(list, list.map(s => (isRecordedSound(s) ? buffer(soundFile(s)).duration : 0)), mode, options.gap, options.wordStarts);
    return { clips: plan.clips, total: plan.total };
  }, tiles => options.onHighlight?.(tiles.length ? tiles[0] : null));
  return fromOutcome(outcome, list);
}

/**
 * Read any Somali word aloud from the recorded sounds. A word with an unsupported character is not
 * played at all (we never skip a letter or guess a sound); the result explains which character.
 */
export async function readSomaliWord(word: string | ParsedWord, mode: ReadMode, options: ReadOptions = {}): Promise<ReadResult> {
  const parsed = typeof word === 'string' ? parseSomaliWord(word) : word;
  const check = checkReadable(parsed);
  if (check.status !== 'played') return check;
  return readSounds(check.sounds, mode, { wordStarts: wordStarts(parsed), ...options });
}

/** Play one sound (stops anything else that is playing first, so rapid taps never overlap). */
export async function playSomaliSound(sound: SomaliSound): Promise<ReadResult> {
  stopAudio();
  if (!approved(sound)) return result('unapproved', [sound], { missing: [sound], message: MESSAGES.unapproved });
  const t = soundTiming(sound);
  return fromOutcome(await playClipShaped(soundFile(sound), { offset: Math.max(0, t.lead - 0.01), level: t.level }), [sound]);
}

/** Stop whatever is being read. */
export const stopReading = () => stopAudio();

/** Download (but do not decode or play) a word's sounds, so the first tap starts instantly. */
export function preloadWord(word: string | ParsedWord) {
  if (typeof fetch === 'undefined') return;
  const parsed = typeof word === 'string' ? parseSomaliWord(word) : word;
  for (const s of new Set(parsed.sounds.map(x => x.sound).filter(isRecordedSound))) if (approved(s)) prefetchClip(soundFile(s)).catch(() => undefined);
}

/** Check that every one of the 31 sounds is approved and its file loads as audio. */
export async function checkSoundInventory(fetcher: typeof fetch = fetch): Promise<{ sound: SomaliSound; ok: boolean; problem?: string }[]> {
  return Promise.all(SOMALI_SOUNDS.map(async sound => {
    if (!approved(sound)) return { sound, ok: false, problem: 'not approved' };
    try {
      const r = await fetcher(soundFile(sound));
      const type = r.headers.get('content-type') || '';
      if (!r.ok) return { sound, ok: false, problem: `HTTP ${r.status}` };
      if (type.startsWith('text/html')) return { sound, ok: false, problem: 'not an audio file' };
      return { sound, ok: true };
    } catch {
      return { sound, ok: false, problem: 'network error' };
    }
  }));
}
