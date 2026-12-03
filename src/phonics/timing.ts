/**
 * Per-sound timing and level adjustments, measured from the recordings by
 * scripts/analyze-phonics-sounds.py (re-run it whenever a sound is re-recorded).
 *
 * The recordings are never edited. At play time the engine only:
 *  - skips the silence before each sound (a -40 dB threshold, so quiet s / sh / f / h are kept whole),
 *  - matches loudness (at most ±6 dB, never above -1 dBFS), and
 *  - in Blend mode only, stops a consonant whose recording carries an added vowel ("dh" said as
 *    "dha") at the start of that vowel, so "dh + a + r" does not become "dha-a-r". Sound-out mode
 *    always plays the full recording.
 */
import analysis from './sound-analysis.json';
import type { SomaliSound } from './inventory';

export type SoundTiming = {
  /** Seconds of silence before the sound starts. */
  lead: number;
  /** Seconds from the start of the file to the end of the sound (before the trailing silence). */
  soundEnd: number;
  /** Blend mode: where to stop a sound that carries an added vowel, or null to play it whole. */
  blendEnd: number | null;
  /** Linear gain for loudness matching. */
  level: number;
  notes: string[];
};

type Row = { grapheme: string; leadSilenceMs: number; activeMs: number; blendEndMs: number | null; gainDb: number; notes: string[] };

const table = new Map<string, SoundTiming>((analysis.sounds as Row[]).map(r => [r.grapheme, {
  lead: r.leadSilenceMs / 1000,
  soundEnd: (r.leadSilenceMs + r.activeMs) / 1000,
  blendEnd: r.blendEndMs == null ? null : r.blendEndMs / 1000,
  level: 10 ** (r.gainDb / 20),
  notes: r.notes,
}]));

const neutral: SoundTiming = { lead: 0, soundEnd: Infinity, blendEnd: null, level: 1, notes: [] };

export const soundTiming = (s: SomaliSound | string): SoundTiming => table.get(s) ?? neutral;
export const analysedSounds = () => [...table.keys()];
