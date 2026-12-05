import type { LessonStep, Skill } from '../types';

export interface Answer {
  correct: boolean;
  skill: Skill;
  /** Set when one word of a flashcard set was marked; recorded as a word review, not as the step’s grade. */
  vocabId?: string;
}

/**
 * What every activity receives. Activities draw the question and report answers; the shell
 * owns everything around them: progress bar, exit, the audio button and its failure message,
 * the feedback line, the finish screen and stars.
 */
export interface ActivityProps {
  step: LessonStep;
  onAnswered: (answer: Answer) => void;
  /** The learner has finished this step (answered correctly, matched everything, …). */
  onDone: () => void;
  /** The learner came back to a step they already answered in this sitting. */
  reviewing?: boolean;
}
