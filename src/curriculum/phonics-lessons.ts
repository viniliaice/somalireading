/**
 * Stage 1 phonics lessons for the school.
 *
 * Each of the eight preserved phonics units becomes a school lesson with real,
 * one-step-per-page content. Every letter card, word and game is built from
 * the existing Stage 1 data in `src/curriculum.ts` (letters, key words, the
 * short/long vowel pairs and the Stage 1 check), so nothing is re-authored and
 * every sound or word a child hears is one of the approved recordings.
 * Distractors are chosen deterministically so lessons are stable between visits.
 */
import { assessment, byG, letters, pairs, tokenize, units, type Unit } from '../curriculum';
import { exercise, type Exercise, type PhonicsSpec } from './types';

const letterOrder = letters.map(l => l.grapheme);

/** Two other letters near `g` in the alphabet order, but never `g` itself or a letter sharing its first sound. */
function letterDistractors(g: string, n = 2): string[] {
  const i = letterOrder.indexOf(g);
  const out: string[] = [];
  for (let step = 3; out.length < n && step < letterOrder.length * 2; step += 4) {
    const cand = letterOrder[(i + step) % letterOrder.length];
    if (cand !== g && !out.includes(cand) && cand[0] !== g[0] && !(g.length === 2 && cand === g[0])) out.push(cand);
  }
  return out;
}

/** Two other key words with different first letters. */
function wordDistractors(word: string, n = 2): string[] {
  const i = letters.findIndex(l => l.word === word);
  const first = tokenize(word)[0];
  const out: string[] = [];
  for (let step = 5; out.length < n && step < letters.length * 3; step += 6) {
    const cand = letters[(i + step) % letters.length].word;
    if (cand !== word && !out.includes(cand) && tokenize(cand)[0] !== first) out.push(cand);
  }
  return out;
}

/** Rotate the options by a stable amount so the right answer is not always first. */
function arrange<T>(answer: T, others: T[], seed: number): T[] {
  const all = [answer, ...others];
  const k = seed % all.length;
  return [...all.slice(k), ...all.slice(0, k)];
}

const firstLetter = (unit: number, g: string, seed: number): Exercise => {
  const l = byG(g);
  return exercise({
    id: `s1-u${unit}-first-${g}`, type: 'phonics-first-letter', group: g,
    titleSo: 'Xarafka hore', skill: 'akhris', objective: true,
    promptSo: `Erayga “${l.word}” xarafkee ayuu ku bilaabmaa?`, promptEn: `Which letter does “${l.word}” start with?`,
    word: l.word, emoji: l.emoji, answer: g, options: arrange(g, letterDistractors(g), seed),
  });
};

const pictureWord = (unit: number, g: string, seed: number): Exercise => {
  const l = byG(g);
  return exercise({
    id: `s1-u${unit}-picture-${g}`, type: 'phonics-picture-word', group: g,
    titleSo: 'Sawirka iyo erayga', skill: 'akhris', objective: true,
    promptSo: 'Akhri erayada. Kee la socda sawirka?', promptEn: 'Read the words. Which one matches the picture?',
    word: l.word, emoji: l.emoji, answer: l.word, options: arrange(l.word, wordDistractors(l.word), seed),
  });
};

const buildWord = (unit: number, word: string, group?: string): Exercise => {
  const l = letters.find(x => x.word === word);
  return exercise({
    id: `s1-u${unit}-build-${word}`, type: 'phonics-build', group,
    titleSo: 'Erayga dhis', skill: 'qoris', objective: true,
    promptSo: 'Dhawaaqyada si sax ah isugu xiji si aad erayga u dhisto.', promptEn: 'Put the sounds in order to build the word.',
    word, emoji: l?.emoji, answer: tokenize(word),
  });
};

const longVowel = (unit: number, p: typeof pairs[number], i: number): Exercise => exercise({
  id: `s1-u${unit}-length-${p.long}`, type: 'phonics-length', group: p.long,
  titleSo: 'Gaaban mise dheer?', skill: 'dhagaysi', objective: true,
  promptSo: 'Dhagayso labada eray. Kee leh shaqal dheer?', promptEn: 'Listen to both words. Which has the long vowel?',
  answer: p.long, options: arrange(p.long, [p.short], i),
});

/**
 * The reading ladder (practice, not graded — it never changes mastery or saved progress):
 * 1 hear each sound, 2 small combinations (c+aa, n+o), 3 sound the word out, 4 blend it,
 * 5 try to read it alone first, then reveal the sounds and check. Words come from the lesson vocabulary.
 */
const READ_LEVELS: Record<1 | 2 | 3 | 4 | 5, { titleSo: string; promptSo: string; promptEn: string }> = {
  1: { titleSo: 'Tallaabo 1 · Dhawaaqyada', promptSo: 'Taabo xaraf kasta oo dhagayso dhawaaqiisa.', promptEn: 'Tap each tile and listen to its sound.' },
  2: { titleSo: 'Tallaabo 2 · Isku-darka yaryar', promptSo: 'Taabo qayb kasta: shibbanaha iyo shaqalka ayaa wada socda.', promptEn: 'Tap each part: a consonant and its vowel go together.' },
  3: { titleSo: 'Tallaabo 3 · Dhawaaq dhawaaq', promptSo: 'Riix “Dhawaaq kasta” oo dhawaaq kasta ku celi.', promptEn: 'Press “Sound out” and repeat each sound.' },
  4: { titleSo: 'Tallaabo 4 · Isku dar', promptSo: 'Riix “Isku dar” si dhawaaqyadu isugu xirmaan, kadib adiguna dheh.', promptEn: 'Press “Blend” to join the sounds, then say it yourself.' },
  5: { titleSo: 'Tallaabo 5 · Keligaa akhri', promptSo: 'Marka hore keligaa akhri. Kadib eeg oo dhagayso.', promptEn: 'Read it on your own first. Then reveal and listen.' },
};
const readStep = (unit: number, level: 1 | 2 | 3 | 4 | 5, word: string): Exercise => exercise({
  id: `s1-u${unit}-read${level}-${word}`, type: 'phonics-read', level, word,
  emoji: letters.find(l => l.word === word)?.emoji,
  skill: 'akhris', objective: false, ...READ_LEVELS[level],
});
export const readingLadder = (unit: number): Exercise[] => [
  readStep(unit, 1, 'dhar'), readStep(unit, 2, 'caano'), readStep(unit, 3, 'bisad'),
  readStep(unit, 4, 'moos'), readStep(unit, 5, 'libaax'), readStep(unit, 5, 'shukumaan'),
];

/** The Stage 1 check (unit 8) reuses the preserved assessment questions. */
const checkItem = (item: typeof assessment[number], i: number): Exercise => {
  const pictured = letters.find(l => item.prompt.includes('sawir') && l.word === item.answer);
  return exercise({
    id: `s1-u8-check-${i + 1}`, type: 'phonics-quiz',
    titleSo: item.area, skill: 'akhris', objective: true,
    promptSo: item.prompt, answer: item.answer, options: item.options, emoji: pictured?.emoji,
  });
};

export type PhonicsLessonContent = { phonics: PhonicsSpec; exercises: Exercise[] };

/** Build the cards and games for one preserved phonics unit. */
export function phonicsContent(u: Unit): PhonicsLessonContent {
  const id = u.id;
  const asLetters = (gs: string[]) => gs.map(key => ({ key, kind: 'letter' as const }));
  switch (id) {
    case 1: // the five vowels: card, then "which letter starts this word?"
      return {
        phonics: { unit: id, groups: asLetters(u.letters) },
        exercises: [
          ...u.letters.map((g, i) => firstLetter(id, g, i)),
          pictureWord(id, 'a', 1), pictureWord(id, 'u', 2),
        ],
      };
    case 2: // fifteen consonants, alternating the two picture games, then three words to build
      return {
        phonics: { unit: id, groups: asLetters(u.letters) },
        exercises: [
          ...u.letters.map((g, i) => (i % 2 === 0 ? firstLetter(id, g, i) : pictureWord(id, g, i))),
          buildWord(id, 'bisad'), buildWord(id, 'moos'), buildWord(id, 'nal'),
        ],
      };
    case 3: // special Somali sounds
      return {
        phonics: { unit: id, groups: asLetters(u.letters) },
        exercises: [
          ...u.letters.map((g, i) => firstLetter(id, g, i + 1)),
          buildWord(id, 'caano'), buildWord(id, 'qalin'),
        ],
      };
    case 4: // two letters, one sound — build the key word straight after each card
      return {
        phonics: { unit: id, groups: asLetters(u.letters) },
        exercises: [
          ...u.letters.map(g => buildWord(id, byG(g).word, g)),
          firstLetter(id, 'sh', 2), firstLetter(id, 'dh', 1),
        ],
      };
    case 5: // short and long vowels, taught with the recorded word pairs
      return {
        phonics: { unit: id, groups: pairs.map(p => ({ key: p.long, kind: 'pair' as const })) },
        exercises: pairs.map((p, i) => longVowel(id, p, i)),
      };
    case 6: // blending whole words from the unit's letters
      return {
        phonics: { unit: id, groups: asLetters(u.letters) },
        exercises: [...u.letters.map(g => buildWord(id, byG(g).word, g)), ...readingLadder(id)],
      };
    case 7: // practice games only, mixing everything from the unit's letters
      return {
        phonics: { unit: id, groups: [] },
        exercises: [
          ...u.letters.map((g, i) => pictureWord(id, g, i + 2)),
          ...u.letters.map((g, i) => firstLetter(id, g, i)),
          buildWord(id, 'tufaax'),
        ],
      };
    default: // unit 8: the Stage 1 check
      return {
        phonics: { unit: id, groups: [] },
        exercises: assessment.map(checkItem),
      };
  }
}

export const phonicsUnits = units;
