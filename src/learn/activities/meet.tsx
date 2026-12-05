/**
 * meet — something new to look at and hear: a letter card, a short/long vowel pair,
 * word cards, a grammar note, or (when graded) the remember / don’t-remember flashcards.
 */
import { useState } from 'react';
import BlendWord from '../../BlendWord';
import { byG, pairs, tokenize } from '../../curriculum';
import type { VocabularyItem } from '../../curriculum/types';
import { Emoji } from '../../school/activities';
import { TapText as T } from '../../school/TapWords';
import { grammarById, vocabById } from '../content/index';
import { AudioMessage, StepAudio, useStepAudio } from '../shell/audio';
import type { ActivityProps } from '../shell/types';
import { StepCard } from './card';

/** One letter: the big letter (tap for its sound), its picture word, and the word blended. */
function LetterCard({ grapheme, prompt }: { grapheme: string; prompt: string }) {
  const l = byG(grapheme);
  const { play, message } = useStepAudio(grapheme);
  return (
    <div className="sc-kid-card sc-letter-card">
      <p className="sc-kid-ask">{prompt}</p>
      <button type="button" className="sc-big-letter" onClick={() => play(`sound:${grapheme}`)} aria-label={`Xarafka ${grapheme}, dhagayso dhawaaqiisa`}>
        <span>{l.upper}</span><span className="lower">{l.lower}</span>
      </button>
      <div className="sc-letter-word">
        <button type="button" className="sc-picture" onClick={() => play(`word:${l.word}`)} aria-label={`Dhagayso ${l.word}`}>
          <Emoji symbol={l.emoji} size={72} />
        </button>
        <div>
          <p className="sc-kid-word"><strong>{l.word.slice(0, grapheme.length)}</strong>{l.word.slice(grapheme.length)}</p>
          <p className="sc-kid-meaning" lang="en">{l.meaning}</p>
        </div>
      </div>
      <AudioMessage message={message} />
      <BlendWord word={l.word} compact />
    </div>
  );
}

/** A short/long vowel pair, e.g. bur (flour) and buur (mountain). */
function PairCard({ long, prompt }: { long: string; prompt: string }) {
  const p = pairs.find(x => x.long === long)!;
  const longVowel = tokenize(p.long).find(t => t.length === 2 && t[0] === t[1])!;
  const { play, message } = useStepAudio(long);
  return (
    <div className="sc-kid-card">
      <p className="sc-kid-ask">{prompt}</p>
      <div className="sc-vowel-pair">
        <button type="button" className="sc-vowel" onClick={() => play(`sound:${p.vowel}`)} aria-label={`Dhawaaqa ${p.vowel}`}>{p.vowel}</button>
        <span aria-hidden="true">→</span>
        <button type="button" className="sc-vowel long" onClick={() => play(`sound:${longVowel}`)} aria-label={`Dhawaaqa ${longVowel}`}>{longVowel}</button>
      </div>
      <AudioMessage message={message} />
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

function WordCards({ items, prompt }: { items: VocabularyItem[]; prompt: string }) {
  return (
    <div className="sc-card">
      <h2 className="sc-h3">{prompt}</h2>
      <div className="sc-word-grid">
        {items.map(v => (
          <div key={v.id} className="sc-word-card">
            {v.emoji && <Emoji symbol={v.emoji} size={76} />}
            <strong><T text={v.so} /></strong>
            <span className="sc-word-en" lang="en">{v.en}</span>
            {v.exampleSo && <span className="sc-note"><T text={v.exampleSo} /></span>}
            {v.audioId && <StepAudio audioKey={v.audioId} label="Dhagayso" small />}
          </div>
        ))}
      </div>
    </div>
  );
}

function GrammarNote({ noteId }: { noteId: string }) {
  const g = grammarById(noteId);
  if (!g) return <p className="sc-note">Qoraal lama helin.</p>;
  return (
    <div className="sc-card">
      <h2 className="sc-h3"><T text={g.titleSo} /> <small className="sc-note">({g.titleEn})</small></h2>
      <p><T text={g.explanationSo} /></p>
      <p className="sc-note" lang="en">{g.explanationEn}</p>
      <ul>{g.examples.map((ex, i) => <li key={i}><strong><T text={ex.so} /></strong> — <span className="sc-note" lang="en">{ex.en}</span></li>)}</ul>
      {g.commonErrors && <div className="sc-pending">Khaladaadka caadka ah: {g.commonErrors.map(e => `${e.wrong} → ${e.right} (${e.noteSo})`).join(' · ')}</div>}
      {g.dialectNoteSo && <p className="sc-note">Ogeysiis deegaan: <T text={g.dialectNoteSo} /></p>}
    </div>
  );
}

/** Flashcards: tap to see the meaning, then say whether you remembered it. 80 % remembered passes. */
function Flashcards({ step, items, onAnswered, onDone }: ActivityProps & { items: VocabularyItem[] }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [remembered, setRemembered] = useState<Record<string, boolean>>({});
  const [done, setDone] = useState(false);
  const item = items[index];
  if (!item) return <p className="sc-note">Erayo lama helin.</p>;
  const mark = (ok: boolean) => {
    const next = { ...remembered, [item.id]: ok };
    setRemembered(next);
    onAnswered({ correct: ok, skill: step.skill, vocabId: item.id });
    setFlipped(false);
    if (index + 1 < items.length) setIndex(index + 1);
    else {
      const good = Object.values(next).filter(Boolean).length;
      onAnswered({ correct: good / items.length >= 0.8, skill: step.skill });
      setDone(true);
      onDone();
    }
  };
  return (
    <StepCard step={step}>
      <p className="sc-note">Kaararka: taabo si aad u aragto macnaha. <strong>{index + 1} / {items.length}</strong></p>
      <button type="button" className="sc-flashcard" style={{ width: '100%', maxWidth: 360 }} onClick={() => setFlipped(!flipped)} aria-label={`Kaar ${item.so}`} aria-expanded={flipped}>
        {item.emoji && <span className="sc-flash-emoji"><Emoji symbol={item.emoji} /></span>}
        <strong>{item.so}</strong>
        {flipped && <div className="sc-flash-back">{item.en}{item.exampleSo && <div style={{ marginTop: 6 }}>{item.exampleSo}</div>}</div>}
      </button>
      {!done ? (
        <div className="sc-audio-row">
          <button type="button" className="sc-btn small" onClick={() => mark(true)}>Waan xasuustay</button>
          <button type="button" className="sc-btn secondary small" onClick={() => mark(false)}>Ma xusuusan</button>
        </div>
      ) : <p className="sc-note">Waad dhammaysay kaararka! ({Object.values(remembered).filter(Boolean).length}/{items.length} xasuus)</p>}
    </StepCard>
  );
}

export default function MeetActivity(props: ActivityProps) {
  const { step } = props;
  if (step.grapheme) return <LetterCard grapheme={step.grapheme} prompt={step.prompt} />;
  if (step.pair) return <PairCard long={step.pair} prompt={step.prompt} />;
  if (step.noteId) return <GrammarNote noteId={step.noteId} />;
  const items = (step.vocabIds ?? []).map(vocabById).filter((v): v is VocabularyItem => Boolean(v));
  return step.graded ? <Flashcards {...props} items={items} /> : <WordCards items={items} prompt={step.prompt} />;
}
