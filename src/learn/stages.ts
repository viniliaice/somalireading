/**
 * The seven stages, stated once. Names and taglines come from the stage files in
 * `src/curriculum/stage-*.ts`; a stage is `available` only when it has lessons to play.
 */
import { stages as curriculumStages } from '../curriculum/index';
import type { Stage } from '../curriculum/types';
import { STAGE_IDS, type LearningStage, type StageId, type StageStatus } from './types';

export const stageKey = (id: StageId): string => `stage-${id}`;

export function stageIdOf(key: string): StageId | undefined {
  const m = /^stage-(\d)$/.exec(key);
  const n = m ? Number(m[1]) : NaN;
  return (STAGE_IDS as readonly number[]).includes(n) ? (n as StageId) : undefined;
}

/** An empty stage is never available. */
export function statusFor(lessonCount: number): StageStatus {
  return lessonCount > 0 ? 'available' : 'coming-soon';
}

export const stagePath = (id: StageId): string => `#/dugsi/${id}`;

export function curriculumStage(id: StageId): Stage {
  const st = curriculumStages.find(s => s.id === stageKey(id));
  if (!st) throw new Error(`No curriculum stage for ${id}`);
  return st;
}

export function stageLessonCount(id: StageId): number {
  return curriculumStage(id).modules.reduce((n, m) => n + m.lessons.length, 0);
}

export const learningStages: LearningStage[] = STAGE_IDS.map(id => {
  const st = curriculumStage(id);
  return {
    id,
    name: st.titleSo,
    tagline: st.levelSo,
    status: statusFor(stageLessonCount(id)),
    path: stagePath(id),
  };
});

export const learningStage = (id: StageId): LearningStage => learningStages[id];
