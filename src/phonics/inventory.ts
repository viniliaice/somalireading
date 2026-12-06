/**
 * The Somali sound inventory the reading engine may use: exactly the 31 recorded sounds in
 * public/audio/sounds. Nothing outside this list is ever played or invented.
 */
export const SHORT_VOWELS = ['a', 'e', 'i', 'o', 'u'] as const;
export const CONSONANTS = ['b', 't', 'j', 'x', 'kh', 'd', 'r', 's', 'sh', 'dh', 'c', 'g', 'f', 'q', 'k', 'l', 'm', 'n', 'w', 'h', 'y'] as const;
export const LONG_VOWELS = ['aa', 'ee', 'ii', 'oo', 'uu'] as const;

export const SOMALI_SOUNDS = [...SHORT_VOWELS, ...CONSONANTS, ...LONG_VOWELS] as const;
export type SomaliSound = typeof SOMALI_SOUNDS[number];

/** Two-letter spellings that are ONE sound (digraphs and long vowels). Matched before single letters. */
export const TWO_LETTER_SOUNDS: readonly SomaliSound[] = SOMALI_SOUNDS.filter(s => s.length === 2);

const set = new Set<string>(SOMALI_SOUNDS);
export const isSomaliSound = (g: string): g is SomaliSound => set.has(g);
export const isVowelSound = (g: string) => (SHORT_VOWELS as readonly string[]).includes(g) || (LONG_VOWELS as readonly string[]).includes(g);

/** The recording for a sound. */
export const soundFile = (s: SomaliSound) => `/audio/sounds/${s}.mp3`;

/**
 * The glottal stop (hakad / hamsa), written ’ or ' as in su’aal, da’, go’aan. It is a real part of
 * the word, so it gets its own tile, but it has no recording: it is a short stop of the voice. In
 * Blend the sound before it ends sharply and the next one starts fresh with no overlap; in Sound
 * out its tile lights up during a short silent stop. It is never skipped.
 */
export const GLOTTAL_STOP = '’' as const;
export type GlottalStop = typeof GLOTTAL_STOP;
/** One step of a reading: a recorded sound, or the glottal stop. */
export type ReadUnit = SomaliSound | GlottalStop;
export const isGlottalStop = (u: string): u is GlottalStop => u === GLOTTAL_STOP;
export const isRecordedSound = (u: string): u is SomaliSound => set.has(u);
