/**
 * Stage 1 — Xarfaha iyo Dhawaaqyada, in the typed lesson model.
 *
 * Nothing here is re-authored. Every step is converted from the existing Stage 1 data
 * (`src/curriculum/stage-1.ts`, which builds on `src/curriculum.ts` and `phonics-lessons.ts`),
 * in the same page order the lessons had before, so:
 *   - every prompt, word, picture and answer has the same text, and
 *   - every graded step keeps its old exercise id, so saved progress still matches.
 */
import { pairs, tokenize, units } from '../../curriculum';
import { stageById } from '../../curriculum/index';
import type { Exercise, Lesson as CurriculumLesson } from '../../curriculum/types';
import type { Lesson, LessonStep } from '../types';

/** One exercise of the old model → one step of the new one. Same id, same text. */
export function stepFromExercise(ex: Exercise): LessonStep {
  const base = { id: ex.id, skill: ex.skill, graded: ex.objective, title: ex.titleSo, promptEn: ex.promptEn, emoji: ex.emoji };
  const answer = ex.answer ?? '';
  switch (ex.type) {
    case 'phonics-first-letter':
      return { ...base, kind: 'picture', choose: 'letter', prompt: ex.promptSo ?? '', answer, choices: ex.options, word: ex.word, audioKey: ex.word ? `word:${ex.word}` : undefined };
    case 'phonics-picture-word':
      return { ...base, kind: 'picture', choose: 'word', prompt: ex.promptSo ?? '', answer, choices: ex.options, word: ex.word };
    case 'phonics-build':
      return { ...base, kind: 'blend', prompt: ex.promptSo ?? '', answer, word: ex.word, audioKey: ex.word ? `word:${ex.word}` : undefined };
    case 'phonics-length':
      return { ...base, kind: 'listen', prompt: ex.promptSo ?? '', answer, choices: ex.options, pair: String(answer) };
    case 'phonics-read':
      return { ...base, kind: 'read', prompt: ex.promptSo ?? '', answer: '', word: ex.word, level: ex.level };
    case 'phonics-quiz':
      return { ...base, kind: 'comprehend', prompt: ex.promptSo ?? '', answer, choices: ex.options };
    case 'flashcards':
      return { ...base, kind: 'meet', prompt: ex.promptSo ?? '', answer: '', vocabIds: ex.vocabIds };
    case 'order-words':
      return { ...base, kind: 'write', prompt: ex.promptSo ?? '', answer, tokens: ex.tokens, hint: ex.hintSo, translationEn: ex.translationEn };
    case 'fill-blank':
      return { ...base, kind: 'write', prompt: ex.promptSo ?? '', answer, choices: ex.options, sentence: ex.sentenceSo, translationEn: ex.translationEn };
    case 'spelling':
      return { ...base, kind: 'write', prompt: ex.promptSo ?? '', answer: ex.word ?? '', word: ex.word, hint: ex.hintSo };
    case 'match-word-picture':
      return { ...base, kind: 'picture', prompt: ex.promptSo ?? '', answer: '', pairs: ex.pairs };
    case 'read-answer':
      return { ...base, kind: 'comprehend', prompt: ex.promptSo ?? '', answer: '', passageId: ex.passageId };
    default:
      throw new Error(`Stage 1 has no ${ex.type} exercises; add a conversion before migrating one (${ex.id}).`);
  }
}

/** A phonics unit: a card for each letter (or vowel pair), its games straight after, then the rest. */
function phonicsSteps(l: CurriculumLesson): LessonStep[] {
  const steps: LessonStep[] = [];
  const used = new Set<string>();
  for (const g of l.phonics!.groups) {
    steps.push(g.kind === 'pair'
      ? { id: `${l.id}-card-${g.key}`, kind: 'meet', prompt: 'Shaqal gaaban iyo shaqal dheer', answer: '', pair: g.key, skill: 'dhagaysi', graded: false }
      : { id: `${l.id}-card-${g.key}`, kind: 'meet', prompt: 'Taabo xarafka oo dhagayso dhawaaqiisa', answer: '', grapheme: g.key, audioKey: `sound:${g.key}`, skill: 'akhris', graded: false });
    for (const ex of l.exercises.filter(e => e.group === g.key && !used.has(e.id))) {
      used.add(ex.id);
      steps.push(stepFromExercise(ex));
    }
  }
  for (const ex of l.exercises.filter(e => !used.has(e.id))) steps.push(stepFromExercise(ex));
  return steps;
}

type Phase = 'dhagayso' | 'baro' | 'ku-hadal' | 'akhri' | 'faham' | 'isticmaal';
const phaseOfExercise = (ex: Exercise): Phase => {
  switch (ex.type) {
    case 'listen-choose': return 'dhagayso';
    case 'flashcards': return 'baro';
    case 'roleplay': case 'repeat-record': case 'describe-picture': case 'open-speaking': return 'ku-hadal';
    case 'read-answer': case 'match-qa': return 'faham';
    default: return 'isticmaal';
  }
};

/** Split a passage into pages of about 400 characters, exactly as the lesson pages did. */
export function passagePages(so: string): string[] {
  const paras: string[] = [];
  for (const para of so.split(/\n\s*\n/).map(x => x.trim()).filter(Boolean)) {
    const last = paras[paras.length - 1];
    if (last !== undefined && last.length + para.length < 400) paras[paras.length - 1] = `${last}\n\n${para}`;
    else paras.push(para);
  }
  return paras;
}

/** Any other lesson, in learning-cycle order: words, notes, reading, then the exercises. */
function cycleSteps(l: CurriculumLesson): LessonStep[] {
  if (l.dialogues.length || l.speaking.length) throw new Error(`${l.id}: dialogues and speaking tasks are not migrated yet.`);
  const ex = (p: Phase) => l.exercises.filter(e => phaseOfExercise(e) === p).map(stepFromExercise);
  const steps: LessonStep[] = [...ex('dhagayso')];
  for (let i = 0; i < l.vocab.length; i += 2) {
    steps.push({ id: `${l.id}-words-${i / 2 + 1}`, kind: 'meet', prompt: 'Erayada cusub', answer: '', vocabIds: l.vocab.slice(i, i + 2).map(v => v.id), skill: 'akhris', graded: false });
  }
  for (const g of l.grammar) steps.push({ id: g.id, kind: 'meet', prompt: g.explanationSo, title: g.titleSo, answer: '', noteId: g.id, skill: 'akhris', graded: false });
  steps.push(...ex('baro'), ...ex('ku-hadal'));
  for (const p of l.passages) {
    const pages = passagePages(p.so);
    pages.forEach((text, index) => steps.push({
      id: `${p.id}-page-${index + 1}`, kind: 'read', prompt: text, title: p.titleSo, answer: '',
      passageId: p.id, page: { index, count: pages.length }, audioKey: `passage:${p.id}`, skill: 'akhris', graded: false,
    }));
  }
  steps.push(...ex('faham'), ...ex('isticmaal'));
  return steps;
}

/** The graphemes a lesson introduces: its letters, or the long vowels of its vowel pairs. */
function taughtBy(l: CurriculumLesson): string[] {
  if (!l.phonics) return [];
  return l.phonics.groups.flatMap(g => g.kind === 'letter'
    ? [g.key]
    : tokenize(pairs.find(p => p.long === g.key)!.long).filter(t => t.length === 2 && t[0] === t[1]));
}

const curriculumLessons = stageById('stage-1')!.modules.flatMap(m => m.lessons);

export const stage1Lessons: Lesson[] = curriculumLessons.map((l, i) => ({
  id: l.id,
  stage: 1,
  title: l.titleSo,
  steps: l.phonics ? phonicsSteps(l) : cycleSteps(l),
  teaches: taughtBy(l),
  assumes: i === 0 ? [] : [curriculumLessons[i - 1].id],
  goals: l.objectivesSo,
  recap: l.reviewSo,
  minutes: l.minutes,
  emoji: l.phonics ? units.find(u => u.id === l.phonics!.unit)?.icon ?? '🔤' : stageById('stage-1')!.emoji,
  legacyRoute: l.legacyRoute,
}));
