/**
 * read — one step of the reading ladder, or one page of a passage.
 *
 * Ladder steps 1–4 show the word’s sound tiles with only that step’s controls; step 5 shows the
 * plain word first so the child tries alone, then reveals the sounds. Practice only: the child’s
 * own “I read it / not yet” is saved as a practice note, never as a score.
 */
import { useState } from 'react';
import { Eye } from 'lucide-react';
import BlendWord from '../../BlendWord';
import { letters } from '../../curriculum';
import { Emoji } from '../../school/activities';
import { TapText as T } from '../../school/TapWords';
import { passageById } from '../content/index';
import { StepAudio } from '../shell/audio';
import type { ActivityProps } from '../shell/types';

const meaningOf = (word: string) => letters.find(l => l.word === word)?.meaning;

function Ladder({ step, onAnswered, onDone }: ActivityProps) {
  const level = step.level ?? 4;
  const word = step.word ?? '';
  const emoji = step.emoji ?? letters.find(l => l.word === word)?.emoji;
  const [revealed, setRevealed] = useState(false);
  const [self, setSelf] = useState<boolean | null>(null);
  const answer = (ok: boolean) => { setSelf(ok); onAnswered({ correct: ok, skill: step.skill }); onDone(); };
  return (
    <div className="sc-kid-card sc-read-card">
      <span className="sc-pill">Tallaabo {level} / 5</span>
      <p className="sc-kid-ask">{step.prompt}</p>
      {level < 5 && (
        <>
          {emoji && <div className="sc-kid-picture"><Emoji symbol={emoji} size={64} /></div>}
          <BlendWord word={word} level={level as 1 | 2 | 3 | 4} />
        </>
      )}
      {level === 5 && !revealed && (
        <>
          <p className="sc-read-word" lang="so">{word}</p>
          <button type="button" className="sc-btn" onClick={() => setRevealed(true)}><Eye size={18} aria-hidden="true" /> Eeg oo dhagayso</button>
        </>
      )}
      {level === 5 && revealed && (
        <>
          {emoji && <div className="sc-kid-picture"><Emoji symbol={emoji} size={64} /></div>}
          <BlendWord word={word} compact />
          {self === null ? (
            <div className="sc-read-self">
              <p>Ma si sax ah ayaad u akhriday?</p>
              <button type="button" className="sc-btn" onClick={() => answer(true)}>Haa</button>
              <button type="button" className="sc-btn secondary" onClick={() => answer(false)}>Weli</button>
            </div>
          ) : (
            <p className="sc-kid-feedback right" role="status">
              {self ? <><Emoji symbol="🌟" size={22} /> Waa fiican tahay!</> : <><Emoji symbol="💪" size={22} /> Waa caadi. Mar kale dhawaaq dhawaaq u akhri.</>}
            </p>
          )}
        </>
      )}
      {meaningOf(word) && (level < 5 || revealed) && <p className="sc-kid-meaning" lang="en">{meaningOf(word)}</p>}
    </div>
  );
}

/** One page of a passage; the word help goes with the last page. */
function PassagePage({ step }: ActivityProps) {
  const p = step.passageId ? passageById(step.passageId) : undefined;
  if (!p) return <p className="sc-note">Qoraal lama helin.</p>;
  const { index, count } = step.page ?? { index: 0, count: 1 };
  return (
    <div className="sc-card">
      <h2 className="sc-h3"><T text={p.titleSo} /> <small className="sc-note">({p.titleEn}{count > 1 ? ` · ${index + 1}/${count}` : ''})</small></h2>
      {index === 0 && <p className="sc-note">Ujeeddo: <T text={p.purposeSo} /></p>}
      <div className="sc-passage"><T text={step.prompt} /></div>
      {index === count - 1 && p.glossary.length > 0 && <div className="sc-glossary">{p.glossary.map(g => <span key={g.word} className="sc-pill">{g.word} — {g.meaning}</span>)}</div>}
      {step.audioKey && <StepAudio audioKey={step.audioKey} label="Dhagayso qoraalka" />}
    </div>
  );
}

export default function ReadActivity(props: ActivityProps) {
  return props.step.passageId ? <PassagePage {...props} /> : <Ladder {...props} />;
}
