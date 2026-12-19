/**
 * Homepage phonics demo — “Tap. Listen. Learn to Read.”
 *
 * Every sound and word played here goes through the existing phonics engine
 * (`src/phonics/engine.ts`) and the approved recordings in `src/audio.ts` — the
 * same engine the lesson shell uses. Nothing is synthesised: no browser speech
 * synthesis, no TTS stand-ins, no fake audio.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, Volume2 } from 'lucide-react';
import { byG, letters } from '../curriculum';
import { audioByPath, isApproved, stopAudio } from '../audio';
import { playClip, wordPath } from '../blend';
import { Emoji } from '../school/activities';
import { parseSomaliWord } from '../phonics/parser';
import { isRecordedSound, type SomaliSound } from '../phonics/inventory';
import { playSomaliSound, preloadWord, readSomaliWord, readSounds } from '../phonics/engine';

const MSG = {
  unapproved: 'Cod la ansixiyey weli lama hayo — duubis iyo dib-u-eegis macallin ayaa la sugayaa.',
  error: 'Codka ma shaqayn. Mar kale isku day.',
} as const;

type Segment = 'xaraf' | 'isku' | 'eray';

/** Words with approved recordings (`public/audio/words/`). */
const DEMO_WORDS = ['hooyo', 'qalin', 'yaxaas', 'faras', 'bar', 'baar'] as const;
/** Spec’s combination examples: a letter sound, a blend, a long-vowel blend. */
const COMBOS = ['a', 'ba', 'baa'] as const;

/* ── one sequence: sound out with per-tile highlight, then the whole word ── */

function SequencePanel({ items, follow }: { items: readonly string[]; follow: 'blend' | 'word' }) {
  const [sel, setSel] = useState<string | null>(null);
  const [lit, setLit] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const run = useRef(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; run.current += 1; stopAudio(); };
  }, []);

  const parsed = useMemo(() => (sel ? parseSomaliWord(sel) : null), [sel]);

  const runSequence = async (text: string) => {
    const id = ++run.current;
    const p = parseSomaliWord(text);
    preloadWord(p);
    stopAudio();
    setBusy(true);
    setMessage('');
    const hi = (i: number | null) => { if (mounted.current && run.current === id) setLit(i === null ? [] : [i]); };
    const settle = () => { if (mounted.current && run.current === id) { setBusy(false); setLit([]); } };

    const r = await readSomaliWord(p, 'sound-out', { onHighlight: hi });
    if (!mounted.current || run.current !== id) return;
    if (r.status === 'stopped') return settle();
    if (r.status !== 'played') { setMessage(r.message); return settle(); }
    if (r.sounds.length === 1) return settle(); // one sound: the sound itself was the demo

    const wp = wordPath(p.text.trim());
    if (follow === 'word' && isApproved(audioByPath(wp))) {
      const w = await playClip(wp);
      if (!mounted.current || run.current !== id) return;
      if (w !== 'played' && w !== 'stopped') setMessage(w === 'unapproved' ? MSG.unapproved : MSG.error);
      return settle();
    }
    const b = await readSounds(r.sounds, 'blend', { onHighlight: hi });
    if (!mounted.current || run.current !== id) return;
    if (b.status !== 'played' && b.status !== 'stopped') setMessage(b.message || MSG.error);
    settle();
  };

  const pick = (w: string) => { setSel(w); void runSequence(w); };

  const tapTile = async (i: number) => {
    if (!parsed) return;
    const sound = parsed.sounds[i].sound;
    run.current += 1; // supersede a running sequence
    setBusy(false);
    setMessage('');
    if (!isRecordedSound(sound)) {
      // the glottal stop: nothing plays, explain instead
      setLit([i]);
      setMessage('Calaamaddan ’ waa hakad (hamsa): codku halkan wuu istaagaa.');
      window.setTimeout(() => { if (mounted.current) setLit([]); }, 900);
      return;
    }
    setLit([i]);
    const r = await playSomaliSound(sound as SomaliSound);
    if (mounted.current) {
      setLit([]);
      if (r.status !== 'played' && r.status !== 'stopped') setMessage(r.message);
    }
  };

  return (
    <div className="ph-seq">
      <div className="ph-chip-row" role="group" aria-label="Dooro eray">
        {items.map(w => (
          <button
            key={w}
            type="button"
            className={`ph-demo-chip ${sel === w ? 'on' : ''}`}
            aria-pressed={sel === w}
            onClick={() => pick(w)}
          >{w}</button>
        ))}
      </div>
      {sel && parsed ? (
        <div className="ph-seq-stage">
          <div className="ph-seq-tiles">
            {parsed.sounds.map((s, i) => (
              <button
                key={`${s.sound}-${i}`}
                type="button"
                className={`ph-seq-tile ${lit.includes(i) ? 'on' : ''}`}
                aria-label={`Dhagayso dhawaaqa ${s.sound}`}
                onClick={() => { void tapTile(i); }}
              >{s.sound}</button>
            ))}
          </div>
          <div className="ph-seq-actions">
            <button type="button" className="ph-btn blue sm" disabled={busy} onClick={() => { void runSequence(sel); }}>
              <RefreshCw size={15} aria-hidden="true" /> {busy ? 'Dhagayso…' : 'Mar dhagayso'}
            </button>
            <span className="ph-seq-hint" lang="en">Sound each part out, then hear the whole {follow === 'word' ? 'word' : 'combination'}.</span>
          </div>
          {message && <p className="ph-demo-msg" role="status">{message}</p>}
        </div>
      ) : (
        <p className="ph-demo-hint">Mid ka mid ah riix si aad u dhagaysato. <span lang="en">Tap one to hear it.</span></p>
      )}
    </div>
  );
}

/* ── letters segment ── */

function LettersPanel() {
  const [sel, setSel] = useState<string>('b');
  const [message, setMessage] = useState('');
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; stopAudio(); }; }, []);
  const letter = byG(sel);

  const tapLetter = async (g: string) => {
    setSel(g);
    setMessage('');
    if (!isRecordedSound(g)) return;
    const r = await playSomaliSound(g as SomaliSound);
    if (alive.current && r.status !== 'played' && r.status !== 'stopped') setMessage(r.message);
  };

  const playExampleWord = async () => {
    stopAudio();
    setMessage('');
    const r = await playClip(wordPath(letter.word));
    if (alive.current && r !== 'played' && r !== 'stopped') setMessage(r === 'unapproved' ? MSG.unapproved : MSG.error);
  };

  return (
    <div className="ph-letters">
      <div className="ph-letter-grid" role="group" aria-label="Xarfaha Af-Soomaaliga">
        {letters.map(l => (
          <button
            key={l.grapheme}
            type="button"
            className={`ph-letter-chip ${sel === l.grapheme ? 'on' : ''}`}
            aria-pressed={sel === l.grapheme}
            aria-label={`Xarafka ${l.grapheme}, dhagayso dhawaaqiisa`}
            onClick={() => { void tapLetter(l.grapheme); }}
          >{l.upper}</button>
        ))}
      </div>
      <div className="ph-letter-detail" aria-live="polite">
        <div className="ph-letter-big" aria-hidden="true">
          <span>{letter.upper}</span><span className="lower">{letter.lower}</span>
        </div>
        <div className="ph-letter-meta">
          <p className="ph-letter-ipa">{letter.ipa} <span className="ph-pill tiny">{letter.kind === 'vowel' ? 'shaqal' : 'shibban'}</span></p>
          <p className="ph-sub">{letter.guidance}</p>
          <div className="ph-letter-word">
            <Emoji symbol={letter.emoji} size={54} />
            <div>
              <p className="ph-letter-word-so"><strong>{letter.word}</strong></p>
              <p className="ph-sub" lang="en">{letter.meaning}</p>
            </div>
            <button type="button" className="ph-btn ghost sm" onClick={() => { void playExampleWord(); }}>
              <Volume2 size={16} aria-hidden="true" /> Dhagayso
            </button>
          </div>
          {message && <p className="ph-demo-msg" role="status">{message}</p>}
        </div>
      </div>
    </div>
  );
}

/* ── the section ── */

export default function PhonicsDemo() {
  const [seg, setSeg] = useState<Segment>('xaraf');
  const stopOnLeave = (s: Segment) => { stopAudio(); setSeg(s); };
  return (
    <section className="ph-section ph-demo-section" id="dhawaaq">
      <p className="ph-eyebrow center rv">XARAF-SAARIS · SOMALI PHONICS</p>
      <h2 className="rv">Tap. Listen. Learn to Read.</h2>
      <p className="ph-sub center rv">Children don’t just memorize letters. They learn how sounds come together to form words.</p>
      <p className="ph-sub center rv" lang="so">Carruurta ma xusuusan xaraf keliya — waxay bartaan sida dhawaaqyadu isugu xirmaan erayo.</p>

      <div className="ph-demo-card rv">
        <div className="ph-demo-tabs" role="tablist" aria-label="Xulashada tusaalaha">
          <button role="tab" type="button" aria-selected={seg === 'xaraf'} className={seg === 'xaraf' ? 'on' : ''} onClick={() => stopOnLeave('xaraf')}>Xarfaha</button>
          <button role="tab" type="button" aria-selected={seg === 'isku'} className={seg === 'isku' ? 'on' : ''} onClick={() => stopOnLeave('isku')}>Isku-darka</button>
          <button role="tab" type="button" aria-selected={seg === 'eray'} className={seg === 'eray' ? 'on' : ''} onClick={() => stopOnLeave('eray')}>Erayada</button>
        </div>
        <div className="ph-demo-body" role="tabpanel">
          {seg === 'xaraf' && <LettersPanel />}
          {seg === 'isku' && <SequencePanel items={COMBOS} follow="blend" />}
          {seg === 'eray' && <SequencePanel items={DEMO_WORDS} follow="word" />}
        </div>
        <p className="ph-demo-foot">
          <strong>Perfect for young learners who are just beginning their reading journey.</strong>
          <span lang="so">Carruurta bilowga barashada akhriska ku jira — dhawaaqyada dhab ah, duuban.</span>
        </p>
      </div>
    </section>
  );
}
