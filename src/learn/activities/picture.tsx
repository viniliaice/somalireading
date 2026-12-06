/**
 * picture — a picture prompt: pick the first letter of the pictured word, pick the word that
 * matches the picture, or match words to their pictures and meanings.
 */
import { useState } from 'react';
import { Emoji } from '../../school/activities';
import { TapText as T } from '../../school/TapWords';
import type { ActivityProps } from '../shell/types';
import { StepCard } from './card';
import { ChoiceActivity } from './choice';

function MatchPairs({ step, onAnswered, onDone }: ActivityProps) {
  const pairs = step.pairs ?? [];
  const [chosenLeft, setChosenLeft] = useState<string | null>(null);
  const [matches, setMatches] = useState<Record<string, string>>({});
  const [wrong, setWrong] = useState<string | null>(null);
  const rights = [...pairs.map(p => p.right)].sort((a, b) => a.localeCompare(b));
  const complete = Object.keys(matches).length === pairs.length;
  const pickRight = (right: string) => {
    if (!chosenLeft || complete) return;
    const pair = pairs.find(p => p.left === chosenLeft);
    if (pair && pair.right === right) {
      const next = { ...matches, [chosenLeft]: right };
      setMatches(next);
      setWrong(null);
      setChosenLeft(null);
      if (Object.keys(next).length === pairs.length) { onAnswered({ correct: true, skill: step.skill }); onDone(); }
    } else {
      setWrong(right);
      onAnswered({ correct: false, skill: step.skill });
    }
  };
  return (
    <StepCard step={step}>
      <p className="sc-note"><T text={step.prompt || 'Dhinaca bidix dooro, ka dibna dhinaca midig u dhigma.'} /></p>
      <div className="sc-tile-row">
        {pairs.map(p => (
          <button key={p.left} type="button" className={`sc-chip ${chosenLeft === p.left ? 'selected' : ''} ${matches[p.left] ? 'correct disabled' : ''}`}
            disabled={Boolean(matches[p.left])} aria-pressed={chosenLeft === p.left} onClick={() => setChosenLeft(p.left)}>
            {p.emoji && <Emoji symbol={p.emoji} />} {p.left}
          </button>
        ))}
      </div>
      <div className="sc-tile-row">
        {rights.map(right => (
          <button key={right} type="button" className={`sc-chip ${Object.values(matches).includes(right) ? 'correct disabled' : ''} ${wrong === right ? 'wrong' : ''}`}
            disabled={Object.values(matches).includes(right)} onClick={() => pickRight(right)}>{right}</button>
        ))}
      </div>
    </StepCard>
  );
}

export default function PictureActivity(props: ActivityProps) {
  return props.step.pairs ? <MatchPairs {...props} /> : <ChoiceActivity {...props} />;
}
