/**
 * Stage 1 phonics pages for the school lesson wizard: a letter card, a short/long
 * vowel pair card, and the phonics games (first letter, picture–word, build the
 * word, long or short, Stage 1 check). Every sound and word comes from the approved
 * recordings in `public/audio` via the blend engine; nothing is synthesised.
 */
import { useEffect, useMemo, useState } from 'react';
import { Eye, RotateCcw, Volume2 } from 'lucide-react';
import { byG, letters, pairs, tokenize } from '../curriculum';
import { playClip, soundPath, wordPath } from '../blend';
import { stopAudio } from '../audio';
import BlendWord from '../BlendWord';
import type { Exercise } from '../curriculum/types';
import { Emoji, type GradeFn } from './activities';

const say = (path: string) => { stopAudio(); void playClip(path); };
const meaningOf = (word: string) => letters.find(l => l.word === word)?.meaning;

function HearButton({ path, label }: { path: string; label: string }) {
  return (
    <button type="button" className="sc-hear" onClick={() => say(path)} aria-label={label}>
      <Volume2 size={22} /> <span>{label}</span>
    </button>
  );
}

/** One letter: the big letter (tap for its sound), its picture word, and the word blended. */
export function LetterCard({ grapheme }: { grapheme: string }) {
  const l = byG(grapheme);
  return (
    <div className="sc-kid-card sc-letter-card">
      <p className="sc-kid-ask">Taabo xarafka oo dhagayso dhawaaqiisa</p>
      <button type="button" className="sc-big-letter" onClick={() => say(soundPath(grapheme))} aria-label={`Xarafka ${grapheme}, dhagayso dhawaaqiisa`}>
        <span>{l.upper}</span><span className="lower">{l.lower}</span>
      </button>
      <div className="sc-letter-word">
        <button type="button" className="sc-picture" onClick={() => say(wordPath(l.word))} aria-label={`Dhagayso ${l.word}`}>
          <Emoji symbol={l.emoji} size={72} />
        </button>
        <div>
          <p className="sc-kid-word"><strong>{l.word.slice(0, grapheme.length)}</strong>{l.word.slice(grapheme.length)}</p>
          <p className="sc-kid-meaning" lang="en">{l.meaning}</p>
        </div>
      </div>
      <BlendWord word={l.word} compact />
    </div>
  );
}

/** A short/long vowel pair, e.g. bur (flour) and buur (mountain). */
export function PairCard({ long }: { long: string }) {
  const p = pairs.find(x => x.long === long)!;
  const longVowel = tokenize(p.long).find(t => t.length === 2 && t[0] === t[1])!;
  return (
    <div className="sc-kid-card">
      <p className="sc-kid-ask">Shaqal gaaban iyo shaqal dheer</p>
      <div className="sc-vowel-pair">
        <button type="button" className="sc-vowel" onClick={() => say(soundPath(p.vowel))} aria-label={`Dhawaaqa ${p.vowel}`}>{p.vowel}</button>
        <span aria-hidden="true">→</span>
        <button type="button" className="sc-vowel long" onClick={() => say(soundPath(longVowel))} aria-label={`Dhawaaqa ${longVowel}`}>{longVowel}</button>
      </div>
      <div className="sc-pair-words">
        <div className="sc-pair-word">
          <span className="sc-pill">gaaban</span>
          <BlendWord word={p.short} compact />
          <span className="sc-kid-meaning" lang="en">{p.shortMeaning}</span>
        </div>
        <div className="sc-pair-word">
          <span className="sc-pill green">dheer</span>
          <BlendWord word={p.long} compact />
          <span className="sc-kid-meaning" lang="en">{p.longMeaning}</span>
        </div>
      </div>
    </div>
  );
}

function Feedback({ state }: { state: 'idle' | 'right' | 'wrong' }) {
  if (state === 'idle') return <p className="sc-kid-feedback" aria-live="polite" />;
  return (
    <p className={`sc-kid-feedback ${state}`} role="status">
      {state === 'right' ? <><Emoji symbol="🎉" size={24} /> Waa sax! Aad baad u fiican tahay.</> : <><Emoji symbol="💪" size={24} /> Isku day mar kale!</>}
    </p>
  );
}

/** Tap-to-answer choice game used by the first-letter, picture–word, long/short and check pages. */
function ChoiceGame({ exercise, onGrade }: { exercise: Exercise; onGrade: GradeFn }) {
  const [picked, setPicked] = useState<string | null>(null);
  const [wrong, setWrong] = useState<string[]>([]);
  useEffect(() => { setPicked(null); setWrong([]); }, [exercise.id]);
  const right = picked === exercise.answer;
  const isLength = exercise.type === 'phonics-length';
  const choose = (o: string) => {
    if (right) return;
    const ok = o === exercise.answer;
    setPicked(o);
    if (!ok) setWrong(w => [...w, o]);
    onGrade(exercise.id, ok);
    if (ok) {
      if (exercise.word) say(wordPath(exercise.word));
      else if (isLength) say(wordPath(o));
    }
  };
  const optionLabel = (o: string) => (exercise.type === 'phonics-first-letter' ? (o.length === 2 ? o[0].toUpperCase() + o[1] : o.toUpperCase()) + ' ' + o : o);
  return (
    <div className="sc-kid-card">
      <p className="sc-kid-ask">{exercise.promptSo}</p>
      {exercise.emoji && (
        <div className="sc-kid-picture">
          {exercise.type === 'phonics-first-letter' && exercise.word
            ? <button type="button" className="sc-picture" onClick={() => say(wordPath(exercise.word!))} aria-label={`Dhagayso ${exercise.word}`}><Emoji symbol={exercise.emoji} size={96} /></button>
            : <Emoji symbol={exercise.emoji} size={96} />}
          {exercise.type === 'phonics-first-letter' && exercise.word && <HearButton path={wordPath(exercise.word)} label="Dhagayso erayga" />}
        </div>
      )}
      <div className={`sc-kid-options ${exercise.type === 'phonics-first-letter' ? 'letters' : ''}`}>
        {(exercise.options ?? []).map(o => (
          <div key={o} className="sc-kid-option-wrap">
            <button type="button"
              className={`sc-kid-option ${right && o === exercise.answer ? 'right' : ''} ${wrong.includes(o) ? 'wrong' : ''}`}
              disabled={wrong.includes(o) || (right && o !== exercise.answer)}
              onClick={() => choose(o)}>
              {optionLabel(o)}
            </button>
            {isLength && <button type="button" className="sc-hear small" onClick={() => say(wordPath(o))} aria-label={`Dhagayso ${o}`}><Volume2 size={18} /></button>}
          </div>
        ))}
      </div>
      <Feedback state={picked === null ? 'idle' : right ? 'right' : 'wrong'} />
      {right && isLength && <p className="sc-kid-meaning">{exercise.answer} = <span lang="en">{pairs.find(p => p.long === exercise.answer)?.longMeaning}</span></p>}
      {right && exercise.type === 'phonics-picture-word' && exercise.word && <p className="sc-kid-meaning" lang="en">{meaningOf(exercise.word)}</p>}
    </div>
  );
}

/** Build the word by tapping its sound tiles in order; each tile says its sound. */
function BuildGame({ exercise, onGrade }: { exercise: Exercise; onGrade: GradeFn }) {
  const word = exercise.word ?? '';
  const target = useMemo(() => tokenize(word), [word]);
  // A stable shuffle: reverse, then rotate, so the tiles never start in order.
  const bank = useMemo(() => {
    const r = target.map((tile, id) => ({ tile, id })).reverse();
    const k = Math.min(1, r.length - 1);
    return [...r.slice(k), ...r.slice(0, k)];
  }, [target]);
  const [placed, setPlaced] = useState<number[]>([]);
  const [result, setResult] = useState<'idle' | 'right' | 'wrong'>('idle');
  useEffect(() => { setPlaced([]); setResult('idle'); }, [exercise.id]);
  const add = (id: number) => {
    if (result === 'right' || placed.includes(id)) return;
    const tile = bank.find(b => b.id === id)!.tile;
    say(soundPath(tile));
    const next = [...placed, id];
    setPlaced(next);
    if (next.length === target.length) {
      const ok = next.map(i => bank.find(b => b.id === i)!.tile).join('') === target.join('');
      setResult(ok ? 'right' : 'wrong');
      onGrade(exercise.id, ok);
      if (ok) window.setTimeout(() => say(wordPath(word)), 450);
    }
  };
  const remove = (id: number) => { if (result !== 'right') { setPlaced(p => p.filter(x => x !== id)); setResult('idle'); } };
  return (
    <div className="sc-kid-card">
      <p className="sc-kid-ask">{exercise.promptSo}</p>
      {exercise.emoji && <div className="sc-kid-picture"><Emoji symbol={exercise.emoji} size={88} /><HearButton path={wordPath(word)} label="Dhagayso erayga" /></div>}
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
      <Feedback state={result} />
      {result === 'wrong' && <button type="button" className="sc-btn secondary small" onClick={() => { setPlaced([]); setResult('idle'); }}><RotateCcw size={14} /> Bilow mar kale</button>}
      {result === 'right' && <BlendWord word={word} compact />}
    </div>
  );
}

/**
 * One step of the reading ladder. Steps 1–4 show the word's sound tiles with only that step's
 * controls; step 5 shows the plain word first so the child tries alone, then reveals the sounds.
 * Practice only: the child's own "I read it / not yet" is saved as a practice note, not a score.
 */
function ReadGame({ exercise, onGrade }: { exercise: Exercise; onGrade: GradeFn }) {
  const level = exercise.level ?? 4;
  const word = exercise.word ?? '';
  const [revealed, setRevealed] = useState(false);
  const [self, setSelf] = useState<boolean | null>(null);
  useEffect(() => { setRevealed(false); setSelf(null); }, [exercise.id]);
  const answer = (ok: boolean) => { setSelf(ok); onGrade(exercise.id, ok); };
  return (
    <div className="sc-kid-card sc-read-card">
      <span className="sc-pill">Tallaabo {level} / 5</span>
      <p className="sc-kid-ask">{exercise.promptSo}</p>
      {level < 5 && (
        <>
          {exercise.emoji && <div className="sc-kid-picture"><Emoji symbol={exercise.emoji} size={64} /></div>}
          <BlendWord word={word} level={level as 1 | 2 | 3 | 4} />
        </>
      )}
      {level === 5 && !revealed && (
        <>
          <p className="sc-read-word" lang="so">{word}</p>
          <button type="button" className="sc-btn" onClick={() => setRevealed(true)}><Eye size={18} /> Eeg oo dhagayso</button>
        </>
      )}
      {level === 5 && revealed && (
        <>
          {exercise.emoji && <div className="sc-kid-picture"><Emoji symbol={exercise.emoji} size={64} /></div>}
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

export function PhonicsGame({ exercise, onGrade }: { exercise: Exercise; onGrade: GradeFn }) {
  if (exercise.type === 'phonics-read') return <ReadGame exercise={exercise} onGrade={onGrade} />;
  return exercise.type === 'phonics-build' ? <BuildGame exercise={exercise} onGrade={onGrade} /> : <ChoiceGame exercise={exercise} onGrade={onGrade} />;
}

export const isPhonicsExercise = (e: Exercise) => e.type.startsWith('phonics-');
