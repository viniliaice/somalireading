/**
 * Curriculum checks. Pure: give it data, get a list of issues back. It runs in the test suite
 * (errors fail the build) and in development (everything is printed to the console); it is
 * never part of what learners download.
 */
import { isApproved } from '../audio';
import { bookById } from '../books/index';
import { tokenize } from '../curriculum';
import { resolveAudio } from './audio';
import { learnLessons } from './content/index';
import { learningStages, stageLessonCount } from './stages';
import type { LearningStage, Lesson, LessonStep, Trail } from './types';

export type CurriculumIssueCode =
  | 'unknown-lesson' | 'duplicate-id' | 'unreachable-prerequisite' | 'unseen-grapheme'
  | 'missing-audio' | 'missing-book' | 'empty-stage' | 'empty-trail';

export interface CurriculumIssue {
  code: CurriculumIssueCode;
  severity: 'error' | 'warning';
  /** Where it is: a lesson id, `lesson/step`, a stage, or a trail id. */
  where: string;
  message: string;
}

export interface CurriculumData {
  stages: LearningStage[];
  lessons: Lesson[];
  trails: Trail[];
  /** Lessons per stage, counting stages that have not moved to the typed model yet. */
  lessonCount: (stage: LearningStage) => number;
  audio: (key: string) => { approved: boolean } | undefined;
  bookExists: (id: string) => boolean;
}

export const defaultCurriculumData = (): CurriculumData => ({
  stages: learningStages,
  lessons: learnLessons(),
  trails: [],
  lessonCount: s => stageLessonCount(s.id),
  audio: key => { const a = resolveAudio(key); return a && { approved: isApproved(a) }; },
  bookExists: id => Boolean(bookById(id)),
});

/** Steps where the learner decodes or spells the word, so every letter in it should be taught already. */
const isDecodingStep = (s: LessonStep) => Boolean(s.word) && (s.kind === 'blend' || (s.kind === 'read' && s.level !== undefined) || (s.kind === 'write' && !s.choices && !s.tokens));

export function validateCurriculum(data: CurriculumData = defaultCurriculumData()): CurriculumIssue[] {
  const issues: CurriculumIssue[] = [];
  const add = (code: CurriculumIssueCode, severity: CurriculumIssue['severity'], where: string, message: string) => issues.push({ code, severity, where, message });
  const byId = new Map<string, Lesson>();

  // duplicate-id: lesson ids, and step ids across all lessons (step ids are progress keys).
  const stepOwner = new Map<string, string>();
  for (const l of data.lessons) {
    if (byId.has(l.id)) add('duplicate-id', 'error', l.id, `Lesson id ${l.id} is used twice.`);
    byId.set(l.id, l);
    for (const s of l.steps) {
      const owner = stepOwner.get(s.id);
      if (owner !== undefined) add('duplicate-id', 'error', `${l.id}/${s.id}`, `Step id ${s.id} is also used in ${owner}.`);
      else stepOwner.set(s.id, l.id);
    }
  }

  // unknown-lesson / unreachable-prerequisite.
  for (const l of data.lessons) {
    for (const ref of [...l.assumes, ...(l.opensAfter ? [l.opensAfter] : [])]) {
      const target = byId.get(ref);
      if (!target) add('unknown-lesson', 'error', l.id, `${l.id} refers to ${ref}, which does not exist.`);
      else if (target.stage > l.stage) add('unreachable-prerequisite', 'error', l.id, `${l.id} (stage ${l.stage}) needs ${ref} from a later stage (${target.stage}).`);
    }
  }
  const needs = (l: Lesson) => [...l.assumes, ...(l.opensAfter ? [l.opensAfter] : [])].filter(id => byId.has(id));
  for (const l of data.lessons) {
    // A prerequisite chain that loops back to the lesson can never be satisfied.
    const seen = new Set<string>();
    const stack = [...needs(l)];
    while (stack.length) {
      const id = stack.pop()!;
      if (id === l.id) { add('unreachable-prerequisite', 'error', l.id, `${l.id} ends up requiring itself.`); break; }
      if (seen.has(id)) continue;
      seen.add(id);
      stack.push(...needs(byId.get(id)!));
    }
  }

  // unseen-grapheme: decoding steps should only use letters taught in this lesson or one it assumes.
  const taughtBefore = (l: Lesson): Set<string> => {
    const out = new Set<string>(l.teaches);
    const seen = new Set<string>([l.id]);
    const stack = [...l.assumes];
    while (stack.length) {
      const id = stack.pop()!;
      const p = byId.get(id);
      if (!p || seen.has(id)) continue;
      seen.add(id);
      p.teaches.forEach(g => out.add(g));
      stack.push(...p.assumes);
    }
    return out;
  };
  for (const l of data.lessons) {
    if (l.stage !== 1) continue; // only Stage 1 teaches letter by letter
    const taught = taughtBefore(l);
    for (const s of l.steps.filter(isDecodingStep)) {
      const unseen = [...new Set(tokenize(s.word!).filter(g => !taught.has(g)))];
      if (unseen.length) add('unseen-grapheme', 'warning', `${l.id}/${s.id}`, `“${s.word}” uses ${unseen.join(', ')} before ${unseen.length > 1 ? 'they are' : 'it is'} taught.`);
    }
  }

  // missing-audio / missing-book.
  for (const l of data.lessons) for (const s of l.steps) {
    if (s.audioKey) {
      const a = data.audio(s.audioKey);
      if (!a) add('missing-audio', 'error', `${l.id}/${s.id}`, `Audio ${s.audioKey} is not in any manifest.`);
      else if (!a.approved) add('missing-audio', 'warning', `${l.id}/${s.id}`, `Audio ${s.audioKey} is not recorded and approved yet (the button explains this to the learner).`);
    }
    if (s.bookId && !data.bookExists(s.bookId)) add('missing-book', 'error', `${l.id}/${s.id}`, `Book ${s.bookId} does not exist.`);
  }

  // empty-stage: an available stage must have something to play.
  for (const st of data.stages) {
    if (st.status === 'available' && data.lessonCount(st) === 0) add('empty-stage', 'error', `stage ${st.id}`, `Stage ${st.id} is marked available but has no lessons.`);
  }

  // empty-trail / unknown-lesson in trails.
  for (const t of data.trails) {
    if (t.lessonIds.length === 0) add('empty-trail', 'error', t.id, `Trail ${t.id} has no lessons.`);
    for (const id of t.lessonIds) if (!byId.has(id)) add('unknown-lesson', 'error', t.id, `Trail ${t.id} lists ${id}, which does not exist.`);
  }

  return issues;
}

/** Development only: print every issue once, errors first. */
export function reportCurriculumIssues(issues: CurriculumIssue[] = validateCurriculum()): void {
  if (!issues.length) return;
  const errors = issues.filter(i => i.severity === 'error');
  const warnings = issues.filter(i => i.severity === 'warning');
  console.groupCollapsed(`[curriculum] ${errors.length} error(s), ${warnings.length} warning(s)`);
  for (const i of [...errors, ...warnings]) console[i.severity === 'error' ? 'error' : 'warn'](`${i.code} · ${i.where} · ${i.message}`);
  console.groupEnd();
}
