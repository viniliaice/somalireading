/** The card around a word, sentence or question exercise: its title and skill on top, as before. */
import type { ReactNode } from 'react';
import type { LessonStep } from '../types';

export function StepCard({ step, children }: { step: LessonStep; children: ReactNode }) {
  return (
    <section className="sc-card" aria-label={step.title}>
      {step.title && <p className="sc-eyebrow">{step.title} · {step.skill}</p>}
      {children}
    </section>
  );
}
