/**
 * Lessons that have moved to the typed model. Stages are migrated one at a time; a stage
 * that is not listed here still plays through the older lesson pages (`src/school/LessonView.tsx`).
 */
import { allLessons, allPassages, allVocabulary } from '../../curriculum/index';
import type { GrammarNote, ReadingPassage, VocabularyItem } from '../../curriculum/types';
import type { Lesson, StageId } from '../types';
import { stage1Lessons } from './stage-1';

export const migratedLessons: Partial<Record<StageId, Lesson[]>> = {
  1: stage1Lessons,
};

export const learnLessons = (): Lesson[] => Object.values(migratedLessons).flat();
export const learnLessonById = (id: string): Lesson | undefined => learnLessons().find(l => l.id === id);
export const isMigratedStage = (id: StageId): boolean => Boolean(migratedLessons[id]?.length);

export const vocabById = (id: string): VocabularyItem | undefined => allVocabulary().find(v => v.id === id);
export const passageById = (id: string): ReadingPassage | undefined => allPassages().find(p => p.id === id);
export const grammarById = (id: string): GrammarNote | undefined => allLessons().flatMap(l => l.grammar).find(g => g.id === id);
