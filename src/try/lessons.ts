/**
 * “Isku day casharrada” — four short sample lessons for the homepage.
 *
 * Nothing here is new curriculum. Every step is put together from existing Stage 1 material:
 * the letter cards, picture words and approved recordings in `src/curriculum.ts`, and the
 * step wording (titles, Somali prompts, English lines) of the Stage 1 lesson steps in
 * `src/learn/content/stage-1.ts`, which is read from there rather than copied.
 *
 * The four lessons follow one small sequence, and later lessons only ask the child to read
 * letters the earlier ones taught:
 *   1 Shaqallada     a, i, u                 (meet each vowel, then its first-letter check)
 *   2 Shibbanayaasha n, l, g, q              (meet each consonant, then its first-letter check)
 *   3 Erayga dhis    nal, ilig, qalin        (build each word from its sound tiles)
 *   4 Keligaa akhri  nal, ilig, qalin        (sound out → blend → read alone, then a check)
 *
 * These are practice lessons: answers are not saved to the learner’s progress.
 */
import { byG, letters, tokenize } from '../curriculum';
import { learnLessons } from '../learn/content/index';
import type { Lesson, LessonStep } from '../learn/types';
import { sampleCards } from './meta';

const stage1 = learnLessons().flatMap(l => l.steps);

/** The wording (title, Somali prompt, English line) an existing Stage 1 step uses. */
function wordingOf(match: (s: LessonStep) => boolean): Pick<LessonStep, 'title' | 'prompt' | 'promptEn'> {
  const s = stage1.find(match);
  if (!s) throw new Error('Sample lessons: no Stage 1 step to take the wording from.');
  return { title: s.title, prompt: s.prompt, promptEn: s.promptEn };
}

const MEET = wordingOf(s => s.kind === 'meet' && Boolean(s.grapheme));
const FIRST_LETTER = wordingOf(s => s.kind === 'picture' && s.choose === 'letter');
const PICTURE_WORD = wordingOf(s => s.kind === 'picture' && s.choose === 'word');
const BUILD = wordingOf(s => s.kind === 'blend');
const READ = (level: 3 | 4 | 5) => wordingOf(s => s.kind === 'read' && s.level === level && !s.passageId);

const emojiOf = (word: string) => letters.find(l => l.word === word)?.emoji;

const meet = (n: number, g: string): LessonStep => ({
  id: `try-${n}-meet-${g}`, kind: 'meet', ...MEET, answer: '', grapheme: g, audioKey: `sound:${g}`, skill: 'akhris', graded: false,
});

/**
 * “Which letter does <word> start with?” — same wording as Stage 1, with the word swapped in.
 * The choices are only letters this sample has already taught, so a child is never asked to
 * tell apart a letter they have not met yet.
 */
function firstLetter(n: number, g: string, choices: string[]): LessonStep {
  const { word, emoji } = byG(g);
  const swap = (t: string | undefined) => t?.replace(/“[^”]*”/, `“${word}”`);
  return {
    id: `try-${n}-first-${g}`, kind: 'picture', choose: 'letter',
    title: FIRST_LETTER.title, prompt: swap(FIRST_LETTER.prompt)!, promptEn: swap(FIRST_LETTER.promptEn),
    answer: g, choices, word, audioKey: `word:${word}`, emoji, skill: 'akhris', graded: true,
  };
}

const pictureWord = (n: number, word: string, choices: string[]): LessonStep => ({
  id: `try-${n}-picture-${word}`, kind: 'picture', choose: 'word', ...PICTURE_WORD,
  answer: word, choices, word, emoji: emojiOf(word), skill: 'akhris', graded: true,
});

const build = (n: number, word: string): LessonStep => ({
  id: `try-${n}-build-${word}`, kind: 'blend', ...BUILD, answer: tokenize(word), word,
  audioKey: `word:${word}`, emoji: emojiOf(word), skill: 'qoris', graded: true,
});

const read = (n: number, level: 3 | 4 | 5, word: string): LessonStep => ({
  id: `try-${n}-read${level}-${word}`, kind: 'read', ...READ(level), answer: '', word, level,
  emoji: emojiOf(word), skill: 'akhris', graded: false,
});

/** Title, emoji, minutes and goal come from the homepage card, so the two always agree. */
const card = (n: number) => {
  const c = sampleCards[n - 1];
  return { id: `try-${n}`, stage: 1 as const, title: c.title, emoji: c.emoji, minutes: c.minutes, goals: [c.goal], recap: [c.goal] };
};

export const sampleLessons: Lesson[] = [
  {
    ...card(1),
    teaches: ['a', 'i', 'u'], assumes: [],
    steps: [
      meet(1, 'a'), meet(1, 'i'), firstLetter(1, 'i', ['a', 'i']),
      meet(1, 'u'), firstLetter(1, 'u', ['i', 'a', 'u']), firstLetter(1, 'a', ['u', 'a', 'i']),
    ],
  },
  {
    ...card(2),
    teaches: ['n', 'l', 'g', 'q'], assumes: ['try-1'],
    steps: [
      meet(2, 'n'), firstLetter(2, 'n', ['a', 'n', 'u']),
      meet(2, 'l'), firstLetter(2, 'l', ['n', 'l', 'i']),
      meet(2, 'g'), firstLetter(2, 'g', ['g', 'l', 'n']),
      meet(2, 'q'), firstLetter(2, 'q', ['n', 'g', 'q']),
    ],
  },
  {
    ...card(3),
    teaches: [], assumes: ['try-1', 'try-2'],
    steps: [build(3, 'nal'), build(3, 'ilig'), build(3, 'qalin'), pictureWord(3, 'qalin', ['nal', 'qalin', 'ilig'])],
  },
  {
    ...card(4),
    teaches: [], assumes: ['try-1', 'try-2', 'try-3'],
    steps: [read(4, 3, 'nal'), read(4, 4, 'ilig'), read(4, 5, 'qalin'), pictureWord(4, 'nal', ['ilig', 'qalin', 'nal']), pictureWord(4, 'ilig', ['ilig', 'nal', 'qalin'])],
  },
];
