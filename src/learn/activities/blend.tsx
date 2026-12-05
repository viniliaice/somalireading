/** blend — build the word by tapping its sound tiles in order; each tile says its sound. */
import { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import BlendWord from '../../BlendWord';
import { tokenize } from '../../curriculum';
import { Emoji } from '../../school/activities';
import { AudioMessage, StepAudio, useStepAudio } from '../shell/audio';
import type { ActivityProps } from '../shell/types';

export default function BlendActivity({ step, onAnswered, onDone }: ActivityProps) {
  const word = step.word ?? '';
  const target = useMemo(() => tokenize(word), [word]);
  // A stable shuffle: reverse, then rotate, so the tiles never start in order.
  const bank = useMemo(() => {
    const r = target.map((tile, id) => ({ tile, id })).reverse();
    const k = Math.min(1, r.length - 1);
    return [...r.slice(k), ...r.slice(0, k)];
  }, [target]);
  const [placed, setPlaced] = useState<number[]>([]);
  const [result, setResult] = useState<'idle' | 'right' | 'wrong'>('idle');
  const { play, message } = useStepAudio(step.id);
  const add = (id: number) => {
    if (result === 'right' || placed.includes(id)) return;
    const tile = bank.find(b => b.id === id)!.tile;
    play(`sound:${tile}`);
    const next = [...placed, id];
    setPlaced(next);
    if (next.length === target.length) {
      const ok = next.map(i => bank.find(b => b.id === i)!.tile).join('') === target.join('');
      setResult(ok ? 'right' : 'wrong');
      onAnswered({ correct: ok, skill: step.skill });
      if (ok) { window.setTimeout(() => play(`word:${word}`), 450); onDone(); }
    }
  };
  const remove = (id: number) => { if (result !== 'right') { setPlaced(p => p.filter(x => x !== id)); setResult('idle'); } };
  return (
    <div className="sc-kid-card">
      <p className="sc-kid-ask">{step.prompt}</p>
      {step.emoji && <div className="sc-kid-picture"><Emoji symbol={step.emoji} size={88} />{step.audioKey && <StepAudio audioKey={step.audioKey} />}</div>}
      <div className="sc-build-slots" aria-label="Erayga aad dhisayso">
        {target.map((_, i) => {
          const id = placed[i];
          const tile = id === undefined ? '' : bank.find(b => b.id === id)!.tile;
          return (
            <button key={i} type="button" className={`sc-build-slot ${tile ? 'filled' : ''} ${result}`} disabled={!tile} onClick={() => id !== undefined && remove(id)} aria-label={tile ? `Ka saar ${tile}` : `Meel ${i + 1}`}>
              {tile}
            </button>
          );
        })}
      </div>
      <div className="sc-build-bank">
        {bank.map(b => (
          <button key={b.id} type="button" className="sc-build-tile" disabled={placed.includes(b.id) || result === 'right'} onClick={() => add(b.id)} aria-label={`Dhawaaqa ${b.tile}`}>
            {b.tile}
          </button>
        ))}
      </div>
      <AudioMessage message={message} />
      {result === 'wrong' && <button type="button" className="sc-btn secondary small" onClick={() => { setPlaced([]); setResult('idle'); }}><RotateCcw size={14} aria-hidden="true" /> Bilow mar kale</button>}
      {result === 'right' && <BlendWord word={word} compact />}
    </div>
  );
}
