/**
 * Strict Somali word parser for the sound-out engine.
 *
 *  - Longest match first: kh, sh, dh, aa, ee, ii, oo, uu are single sounds.
 *  - Case-insensitive lookup, but every segment keeps the text exactly as written ("Caano" -> C | aa | n | o).
 *  - Repeated consonants are never merged (haddii -> h a d d ii); only the eight two-letter sounds join.
 *  - Anything that is not one of the 31 recorded sounds is reported as unsupported — never skipped,
 *    never replaced by a "close" sound. That includes the apostrophe used for the glottal stop
 *    (su'aal), letters Somali does not use (p, v, z) and accented letters.
 *  - Spaces, hyphens and punctuation (. , ? ! … / quotes) separate the words of a phrase: they are
 *    not sounds, so they are shown as gaps (a short pause when read), not errors. The apostrophe is
 *    NOT punctuation in Somali — it writes the glottal stop — so it is always reported.
 */
import { isSomaliSound, type SomaliSound } from './inventory';

export type SoundSegment = {
  kind: 'sound';
  /** Lower-case key into the 31-sound inventory. */
  sound: SomaliSound;
  /** The text as written (keeps capitals). */
  text: string;
  start: number;
  end: number;
  /** Position among the sound segments only (0, 1, 2 …), used for highlighting. */
  index: number;
};
export type UnsupportedReason = 'glottal-stop' | 'letter' | 'digit' | 'symbol';
export type UnsupportedSegment = { kind: 'unsupported'; text: string; start: number; end: number; reason: UnsupportedReason };
export type BreakSegment = { kind: 'break'; text: string; start: number; end: number };
export type Segment = SoundSegment | UnsupportedSegment | BreakSegment;

export type ParsedWord = {
  /** The input after Unicode NFC normalisation (segment positions refer to this string). */
  text: string;
  segments: Segment[];
  sounds: SoundSegment[];
  unsupported: UnsupportedSegment[];
  /** True when the word has at least one sound and nothing unsupported, so it can be read aloud. */
  readable: boolean;
};

const APOSTROPHES = new Set(["'", '\u2019', '\u2018', '\u02BC', '\u02BB', '`', '\u00B4']);
const isBreak = (ch: string) => !APOSTROPHES.has(ch) && /[\s\p{P}]/u.test(ch);

function unsupportedReason(ch: string): UnsupportedReason {
  if (APOSTROPHES.has(ch)) return 'glottal-stop';
  if (/\p{L}|\p{M}/u.test(ch)) return 'letter';
  if (/\p{N}/u.test(ch)) return 'digit';
  return 'symbol';
}

/** Lower-case one character, or '' when lower-casing would change its length (e.g. 'İ'). */
const lower = (ch: string) => { const l = ch.toLowerCase(); return l.length === ch.length ? l : ''; };

export function parseSomaliWord(input: string): ParsedWord {
  const text = input.normalize('NFC');
  const chars = Array.from(text); // code points, so emoji / astral symbols stay whole
  const segments: Segment[] = [];
  const sounds: SoundSegment[] = [];
  const unsupported: UnsupportedSegment[] = [];
  let pos = 0; // UTF-16 offset
  for (let i = 0; i < chars.length;) {
    const ch = chars[i];
    const next = chars[i + 1];
    const pair = next === undefined ? '' : lower(ch) + lower(next);
    if (pair.length === 2 && isSomaliSound(pair)) {
      const seg: SoundSegment = { kind: 'sound', sound: pair, text: ch + next, start: pos, end: pos + ch.length + next.length, index: sounds.length };
      segments.push(seg); sounds.push(seg);
      pos = seg.end; i += 2;
      continue;
    }
    const one = lower(ch);
    if (one && isSomaliSound(one)) {
      const seg: SoundSegment = { kind: 'sound', sound: one, text: ch, start: pos, end: pos + ch.length, index: sounds.length };
      segments.push(seg); sounds.push(seg);
    } else if (isBreak(ch)) {
      const prev = segments[segments.length - 1];
      if (prev?.kind === 'break') { prev.text += ch; prev.end += ch.length; } else segments.push({ kind: 'break', text: ch, start: pos, end: pos + ch.length });
    } else {
      const seg: UnsupportedSegment = { kind: 'unsupported', text: ch, start: pos, end: pos + ch.length, reason: unsupportedReason(ch) };
      segments.push(seg); unsupported.push(seg);
    }
    pos += ch.length; i += 1;
  }
  return { text, segments, sounds, unsupported, readable: sounds.length > 0 && unsupported.length === 0 };
}

/** Just the sound keys of a word, in order (unsupported characters are reported by `parseSomaliWord`). */
export const soundsOf = (word: string): SomaliSound[] => parseSomaliWord(word).sounds.map(s => s.sound);

/** Indices (in the sound list) of sounds that start a new word after a space or punctuation. */
export function wordStarts(parsed: ParsedWord): number[] {
  const out: number[] = [];
  let afterBreak = false;
  for (const seg of parsed.segments) {
    if (seg.kind === 'break') afterBreak = true;
    else if (seg.kind === 'sound') { if (afterBreak && seg.index > 0) out.push(seg.index); afterBreak = false; }
    else afterBreak = false;
  }
  return out;
}

/**
 * Small "combinations" for practice: each chunk is the consonants up to and including the next
 * vowel sound (c+aa, n+o). Consonants left at the end of a word join the last chunk (bi | sad).
 * Returns indices into the word's sound segments.
 */
export function soundChunks(sounds: readonly SomaliSound[]): number[][] {
  const vowels = new Set(['a', 'e', 'i', 'o', 'u', 'aa', 'ee', 'ii', 'oo', 'uu']);
  const chunks: number[][] = [];
  let cur: number[] = [];
  sounds.forEach((s, i) => {
    cur.push(i);
    if (vowels.has(s)) { chunks.push(cur); cur = []; }
  });
  if (cur.length) { if (chunks.length) chunks[chunks.length - 1].push(...cur); else chunks.push(cur); }
  return chunks;
}

/** A short Somali explanation of why a character cannot be sounded out. */
export function unsupportedMessage(seg: UnsupportedSegment): string {
  switch (seg.reason) {
    case 'glottal-stop': return `Calaamadda “${seg.text}” (hakad / hamsa) cod duuban uma hayno weli.`;
    case 'letter': return `Xarafka “${seg.text}” kuma jiro 31-ka dhawaaq ee duuban.`;
    case 'digit': return `Tirada “${seg.text}” lama dhawaaqi karo halkan.`;
    default: return `Calaamadda “${seg.text}” dhawaaq ma leh.`;
  }
}
