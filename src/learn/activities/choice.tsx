/**
 * Tap-to-answer choices, shared by the picture (first letter / picture–word), listen
 * (long or short vowel) and comprehend (Stage 1 check) activities.
 * A wrong choice greys out; the right one plays the word. The shell shows the feedback line.
 */
import { useState } from 'react';
import { letters, pairs } from '../../curriculum';
import { Emoji } from '../../school/activities';
import { StepAudio, useStepAudio, AudioMessage } from '../shell/audio';
import type { ActivityProps } from '../shell/types';

export const meaningOf = (word: string) => letters.find(l => l.word === word)?.meaning;
const letterLabel = (o: string) => (o.length === 2 ? o[0].toUpperCase() + o[1] : o.toUpperCase()) + ' ' + o;

export function ChoiceActivity({ step, onAnswered, onDone }: ActivityProps) {
  const [picked, setPicked] = useState<string | null>(null);
  const [wrong, setWrong] = useState<string[]>([]);
  const { play, message } = useStepAudio(step.id);
  const right = picked !== null && picked === step.answer;
  const isLength = step.kind === 'listen';
  const isFirstLetter = step.choose === 'letter';
  const choose = (o: string) => {
    if (right) return;
    const ok = o === step.answer;
    setPicked(o);
    if (!ok) setWrong(w => [...w, o]);
    onAnswered({ correct: ok, skill: step.skill });
    if (ok) {
      if (step.word) play(`word:${step.word}`);
      else if (isLength) play(`word:${o}`);
      onDone();
    }
  };
  return (
    <div className="sc-kid-card">
      <p className="sc-kid-ask">{step.prompt}</p>
      {step.emoji && (
        <div className="sc-kid-picture">
          {isFirstLetter && step.audioKey
            ? <button type="button" className="sc-picture" onClick={() => play(step.audioKey!)} aria-label={`Dhagayso ${step.word}`}><Emoji symbol={step.emoji} size={96} /></button>
            : <Emoji symbol={step.emoji} size={96} />}
          {isFirstLetter && step.audioKey && <StepAudio audioKey={step.audioKey} />}
        </div>
      )}
      <div className={`sc-kid-options ${isFirstLetter ? 'letters' : ''}`}>
        {(step.choices ?? []).map(o => (
          <div key={o} className="sc-kid-option-wrap">
            <button type="button"
              className={`sc-kid-option ${right && o === step.answer ? 'right' : ''} ${wrong.includes(o) ? 'wrong' : ''}`}
              disabled={wrong.includes(o) || (right && o !== step.answer)}
              onClick={() => choose(o)}>
              {isFirstLetter ? letterLabel(o) : o}
            </button>
            {isLength && <StepAudio audioKey={`word:${o}`} label={`Dhagayso ${o}`} small />}
          </div>
        ))}
      </div>
      <AudioMessage message={message} />
      {right && isLength && <p className="sc-kid-meaning">{String(step.answer)} = <span lang="en">{pairs.find(p => p.long === step.answer)?.longMeaning}</span></p>}
      {right && step.choose === 'word' && step.word && <p className="sc-kid-meaning" lang="en">{meaningOf(step.word)}</p>}
    </div>
  );
}
