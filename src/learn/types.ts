/**
 * The learning model, stated once.
 *
 *   LearningStage   — the seven stages (0–6) and whether each can be played.
 *   Lesson          — an ordered list of LessonSteps, plus what it teaches and assumes.
 *   LessonStep      — one page of a lesson; `kind` picks the activity that plays it.
 *   Trail           — an ordered list of lessons inside one pathway (pathways: see
 *                     `src/curriculum/pathways.ts`).
 *
 * See `docs/learning-model.md` for a one-page summary of these shapes.
 */
import type { CoreSkill } from '../curriculum/types';

export type StageId = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export const STAGE_IDS: readonly StageId[] = [0, 1, 2, 3, 4, 5, 6];

export type StageStatus = 'available' | 'in-development' | 'coming-soon';

export interface LearningStage {
  id: StageId;
  /** Somali name, e.g. “Xarfaha iyo Dhawaaqyada”. */
  name: string;
  /** One short Somali line under the name. */
  tagline: string;
  status: StageStatus;
  /** Hash path of the stage map, e.g. `#/dugsi/1`. */
  path: string;
}

/** What the learner does on a page. Each kind has exactly one activity component. */
export type ActivityKind = 'meet' | 'blend' | 'read' | 'picture' | 'listen' | 'write' | 'comprehend';
export const ACTIVITY_KINDS: readonly ActivityKind[] = ['meet', 'blend', 'read', 'picture', 'listen', 'write', 'comprehend'];

export type Skill = CoreSkill;

/**
 * One page of a lesson.
 *
 * The first block is the shape every step has. `id` is the progress key: for every step that
 * existed as an exercise before, it is that exercise’s id, so saved progress keeps matching.
 * The second block holds the few kind-specific details an activity needs; each is optional and
 * only read by the activity named in its comment.
 */
export interface LessonStep {
  id: string;
  kind: ActivityKind;
  /** The Somali instruction or question shown to the learner. */
  prompt: string;
  /** The right answer for graded steps; '' for steps that are not graded. */
  answer: string | string[];
  choices?: string[];
  /** An id in the phonics audio manifest (`src/audio.ts`) or the school manifest (`src/curriculum/audio.ts`). */
  audioKey?: string;
  /** The word this step is about. Decoding steps (blend, read, write) are checked against the letters taught so far. */
  word?: string;
  /** A storybook this step opens (none in Stage 1 yet). */
  bookId?: string;
  skill: Skill;
  /** Graded steps count towards stars and mastery; practice steps never do. */
  graded: boolean;
  title?: string;
  promptEn?: string;
  emoji?: string;

  /** meet: a letter card for this grapheme. */
  grapheme?: string;
  /** meet: a short/long vowel pair card (the long word); listen: the pair being compared. */
  pair?: string;
  /** meet: word cards; when graded, the remember / don’t-remember flashcards. */
  vocabIds?: string[];
  /** meet: a grammar note. */
  noteId?: string;
  /** read: one page of this passage (`prompt` holds the text); comprehend: its questions. */
  passageId?: string;
  /** read: page number and page count of a passage that is split over pages. */
  page?: { index: number; count: number };
  /** read: the reading-ladder step (1 sounds · 2 small parts · 3 sound out · 4 blend · 5 read alone). */
  level?: 1 | 2 | 3 | 4 | 5;
  /** picture: what the choices are (letters show as “A a”). */
  choose?: 'letter' | 'word';
  /** picture: match each left item with its right item. */
  pairs?: { left: string; right: string; emoji?: string }[];
  /** write: a sentence with a ______ blank (choices fill it), the tiles to order, or a hint. */
  sentence?: string;
  tokens?: string[];
  hint?: string;
  translationEn?: string;
}

export interface Lesson {
  id: string;
  stage: StageId;
  title: string;
  steps: LessonStep[];
  /** Graphemes this lesson introduces (Stage 1), used by the validator for decoding steps. */
  teaches: string[];
  /** Lessons whose content this one builds on. */
  assumes: string[];
  /** If set, this lesson only opens after that lesson. No Stage 1 lesson is locked today. */
  opensAfter?: string;

  /** Shown on the first page (“Maanta waxaad baran doontaa”) and the last page. */
  goals: string[];
  recap: string[];
  minutes: number;
  emoji: string;
  /** The old full phonics app for this unit (tracing, scenes), linked from the finish page. */
  legacyRoute?: string;
}

/** An ordered list of lessons inside one pathway. */
export interface Trail {
  id: string;
  pathway: string;
  title: string;
  lessonIds: string[];
}
