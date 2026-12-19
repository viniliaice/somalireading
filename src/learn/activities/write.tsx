/**
 * write — spell or arrange: fill the blank in a sentence, put tiles in order, or type a word.
 * After a wrong answer the right one is shown, as before.
 */
import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { Emoji } from '../../school/activities';
import { TapText as T } from '../../school/TapWords';
import type { ActivityProps } from '../shell/types';
import { StepCard as Card } from './card';

function FillBlank({ step, onAnswered, onDone }: ActivityProps) {
  const [selected, setSelected] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const correct = selected === step.answer;
  const raw = step.sentence ?? '';
  // Unselected: show the sentence exactly as authored (blank intact). Selected: fill the whole blank run.
  const sentence = selected ? raw.replace(/_+/, `[${selected}]`) : raw;
  return (
    <Card step={step}>
      <p style={{ fontSize: 17 }}><T text={sentence} /></p>
      {step.translationEn && <p className="sc-note" lang="en">{step.translationEn}</p>}
      <div className="sc-options">
        {(step.choices ?? []).map(o => (
          <button key={o} type="button" aria-pressed={selected === o} className={`sc-chip ${selected === o ? 'selected' : ''} ${checked && o === step.answer ? 'correct' : ''} ${checked && selected === o && o !== step.answer ? 'wrong' : ''}`}
            onClick={() => { if (!checked) setSelected(o); }}>{o}</button>
        ))}
      </div>
      {!checked
        ? <button type="button" className="sc-btn small" disabled={!selected} onClick={() => { setChecked(true); onAnswered({ correct, skill: step.skill }); if (correct) onDone(); }}>Hubi</button>
        : <div>
            {!correct && <p className="sc-note">Jawaabta saxda ah: <strong>{String(step.answer)}</strong></p>}
            <button type="button" className="sc-btn secondary small" onClick={() => { setChecked(false); setSelected(null); }}><RotateCcw size={14} aria-hidden="true" /> Mar kale</button>
          </div>}
    </Card>
  );
}

function OrderWords({ step, onAnswered, onDone }: ActivityProps) {
  const answer = Array.isArray(step.answer) ? step.answer : [String(step.answer)];
  const tokens = step.tokens ?? answer;
  const [placed, setPlaced] = useState<string[]>([]);
  const [checked, setChecked] = useState(false);
  const pool = tokens.filter(t => !placed.includes(t) || placed.filter(x => x === t).length < tokens.filter(x => x === t).length);
  const correct = placed.length === answer.length && placed.every((t, i) => t === answer[i]);
  return (
    <Card step={step}>
      <p><T text={step.prompt || 'U kala dhig erayada si sax ah.'} /></p>
      <div className="sc-sentence-slot">{placed.join(' ') || '…'}</div>
      <div className="sc-tile-row">
        {pool.map((t, i) => (
          <button key={`${t}-${i}`} type="button" className="sc-chip" onClick={() => { if (!checked) setPlaced([...placed, t]); }}>{t}</button>
        ))}
      </div>
      <div className="sc-audio-row">
        <button type="button" className="sc-btn secondary small" onClick={() => setPlaced([])} disabled={checked}>Tirtir</button>
        {!checked
          ? <button type="button" className="sc-btn small" disabled={placed.length !== answer.length} onClick={() => { setChecked(true); onAnswered({ correct, skill: step.skill }); if (correct) onDone(); }}>Hubi</button>
          : <button type="button" className="sc-btn secondary small" onClick={() => { setChecked(false); setPlaced([]); }}><RotateCcw size={14} aria-hidden="true" /> Mar kale</button>}
      </div>
      {checked && !correct && <p className="sc-note">Jawaabta saxda ah: <strong>{answer.join(' ')}</strong></p>}
      {step.translationEn && checked && <p className="sc-note" lang="en">{step.translationEn}</p>}
    </Card>
  );
}

function Spelling({ step, onAnswered, onDone }: ActivityProps) {
  const [value, setValue] = useState('');
  const [checked, setChecked] = useState(false);
  const target = step.word ?? String(step.answer);
  const correct = value.trim().toLowerCase() === target.toLowerCase();
  return (
    <Card step={step}>
      {step.emoji && <div className="sc-big-emoji"><Emoji symbol={step.emoji} /></div>}
      <p><T text={step.prompt || 'Qor erayga si sax ah.'} /></p>
      {step.hint && <p className="sc-note">Talo: <T text={step.hint} /></p>}
      <input className="sc-input" aria-label="Qoraalka erayga" value={value} onChange={e => setValue(e.target.value)} disabled={checked} placeholder="Halkan ku qor…"
        onKeyDown={e => { if (e.key === 'Enter' && value.trim() && !checked) { setChecked(true); onAnswered({ correct, skill: step.skill }); if (correct) onDone(); } }} />
      <div className="sc-audio-row">
        {!checked
          ? <button type="button" className="sc-btn small" disabled={!value.trim()} onClick={() => { setChecked(true); onAnswered({ correct, skill: step.skill }); if (correct) onDone(); }}>Hubi</button>
          : <button type="button" className="sc-btn secondary small" onClick={() => { setChecked(false); setValue(''); }}><RotateCcw size={14} aria-hidden="true" /> Mar kale</button>}
      </div>
      {checked && !correct && <p className="sc-note">Qoraalka saxda ah: <strong>{target}</strong></p>}
    </Card>
  );
}

export default function WriteActivity(props: ActivityProps) {
  if (props.step.sentence !== undefined) return <FillBlank {...props} />;
  if (props.step.tokens || Array.isArray(props.step.answer)) return <OrderWords {...props} />;
  return <Spelling {...props} />;
}
