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
