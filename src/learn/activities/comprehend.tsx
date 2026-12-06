/**
 * comprehend — answer questions: a question with choices (the Stage 1 check), or the questions
 * about a passage, one per screen, graded once at the end, all or nothing.
 */
import { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { TapText as T } from '../../school/TapWords';
import { passageById } from '../content/index';
import type { ActivityProps } from '../shell/types';
import { StepCard } from './card';
import { ChoiceActivity } from './choice';

function PassageQuestions({ step, onAnswered, onDone }: ActivityProps) {
  const passage = step.passageId ? passageById(step.passageId) : undefined;
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [index, setIndex] = useState(0);
  const [finished, setFinished] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  if (!passage) return <p className="sc-note">Qoraal lama helin.</p>;
  const questions = passage.questions;
  const score = questions.filter(q => answers[q.id] === q.answer).length;
  const choose = (qid: string, o: string) => {
    if (finished) return;
    const next = { ...answers, [qid]: o };
    setAnswers(next);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (index + 1 < questions.length) setIndex(index + 1);
      else {
        setFinished(true);
        onAnswered({ correct: questions.every(q => next[q.id] === q.answer), skill: step.skill });
        onDone();
      }
    }, 350);
  };
  if (finished) {
    return (
      <StepCard step={step}>
        <p className="sc-note">{passage.titleSo} · {score}/{questions.length} sax</p>
        <ul className="sc-answer-list">
          {questions.map(q => (
            <li key={q.id} className={answers[q.id] === q.answer ? 'ok' : 'no'}>
              <span aria-hidden="true">{answers[q.id] === q.answer ? '✓' : '✗'}</span> {q.so} <strong>{q.answer}</strong>
            </li>
          ))}
        </ul>
        <button type="button" className="sc-btn secondary small" onClick={() => { setAnswers({}); setIndex(0); setFinished(false); }}><RotateCcw size={14} aria-hidden="true" /> Mar kale</button>
      </StepCard>
    );
  }
  const q = questions[index];
  return (
    <StepCard step={step}>
      <p className="sc-note">{passage.titleSo} · Su’aal {index + 1}/{questions.length}</p>
      <p className="sc-question-text"><strong><T text={q.so} /></strong> <small className="sc-note" lang="en">({q.en})</small></p>
      <div className="sc-answer-options">
        {q.options.map(o => (
          <button key={o} type="button" aria-pressed={answers[q.id] === o} className={`sc-chip ${answers[q.id] === o ? 'selected' : ''}`} onClick={() => choose(q.id, o)}>{o}</button>
        ))}
      </div>
      {index > 0 && <button type="button" className="sc-btn ghost small" onClick={() => setIndex(index - 1)}>← Su’aashii hore</button>}
    </StepCard>
  );
}

export default function ComprehendActivity(props: ActivityProps) {
  return props.step.passageId ? <PassageQuestions {...props} /> : <ChoiceActivity {...props} />;
}
