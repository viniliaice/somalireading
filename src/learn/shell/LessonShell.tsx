/**
 * The lesson shell: one runner for every lesson in the typed model.
 *
 * It owns everything around an activity — the progress bar, the way back to the stage map,
 * the feedback line, the finish screen and stars — and picks the activity for each step from
 * `ACTIVITIES` by its kind. One step per page; the page always fits the screen (no scrolling).
 *
 * Accessibility: every button is at least 44 px and shows an icon with words; ← and → move
 * between pages from the keyboard; feedback is announced politely; motion respects
 * `prefers-reduced-motion` (see learn.css).
 */
import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Check, PenLine, RotateCcw, Sparkles, X } from 'lucide-react';
import BlendWord from '../../BlendWord';
import { Emoji } from '../../school/activities';
import { useFitToArea } from '../../school/fit';
import { TapText as T, WordTapContext, type WordTap } from '../../school/TapWords';
import type { Lesson, LessonStep } from '../types';
import { ACTIVITIES } from './registry';
import { starsFor } from './stars';
import type { Answer } from './types';
import '../learn.css';

type Phase = 'baro' | 'akhri' | 'faham' | 'isticmaal' | 'dib-u-eeg';
const phaseLabels: Record<Phase, string> = { baro: 'Baro', akhri: 'Akhri', faham: 'Faham', isticmaal: 'Isticmaal', 'dib-u-eeg': 'Dib u eeg' };
const phaseIcons: Record<Phase, ReactNode> = {
  baro: <BookOpen size={18} />, akhri: <BookOpen size={18} />, faham: <Sparkles size={18} />, isticmaal: <PenLine size={18} />, 'dib-u-eeg': <RotateCcw size={18} />,
};

/** Which part of the learning cycle a step belongs to (the dots under the title). */
export function phaseOf(s: LessonStep): Exclude<Phase, 'dib-u-eeg'> {
  if (s.kind === 'meet') return 'baro';
  if (s.kind === 'read' && s.passageId) return 'akhri';
  if (s.kind === 'comprehend' && s.passageId) return 'faham';
  return 'isticmaal';
}

export interface LessonShellProps {
  lesson: Lesson;
  /** Back to the stage map. */
  onExit: () => void;
  /** Every answer, graded or practice, as before: (step id, correct). */
  onGrade: (stepId: string, correct: boolean) => void;
  /** One flashcard word marked remembered or not. */
  onVocab: (vocabId: string, correct: boolean) => void;
  onLegacyOpen?: (route: string) => void;
  /**
   * Optional: the lesson that comes next. When set, the finish page’s main button opens it
   * (“Casharka xiga”) and leaving goes through a smaller button. Without it nothing changes.
   */
  next?: { label: string; onNext: () => void };
  /** Optional wording for leaving the lesson (defaults: back to the stage map). */
  exit?: { label: string; ariaLabel: string };
}

export function LessonShell({ lesson, onExit, onGrade, onVocab, onLegacyOpen, next: nextLesson, exit }: LessonShellProps) {
  const exitLabel = exit?.label ?? 'Dib u noqo heerka';
  const steps = lesson.steps;
  // Page 0 is the intro, pages 1..n are the steps, page n+1 is the finish screen.
  const total = steps.length + 2;
  const [index, setIndex] = useState(0);
  const [feedback, setFeedback] = useState<'idle' | 'right' | 'wrong'>('idle');
  const [firstTry, setFirstTry] = useState<Record<string, boolean>>({});
  const [done, setDone] = useState<Record<string, true>>({});
  useEffect(() => { setIndex(0); setFirstTry({}); setDone({}); }, [lesson.id]);
  useEffect(() => { setFeedback('idle'); }, [index]);

  const step = index >= 1 && index <= steps.length ? steps[index - 1] : undefined;
  const isFinish = index === steps.length + 1;
  const go = useCallback((i: number) => setIndex(Math.max(0, Math.min(i, steps.length + 1))), [steps.length]);
  const back = useCallback(() => (index === 0 ? onExit() : go(index - 1)), [index, onExit, go]);
  const next = useCallback(() => (isFinish ? (nextLesson ? nextLesson.onNext() : onExit()) : go(index + 1)), [isFinish, nextLesson, onExit, go, index]);

  // Keyboard: ← / → turn pages, unless the learner is typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.altKey || e.ctrlKey || e.metaKey || (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable))) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); back(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, back]);

  const answered = useCallback((s: LessonStep) => (a: Answer) => {
    if (a.vocabId) { onVocab(a.vocabId, a.correct); return; }
    onGrade(s.id, a.correct);
    if (!s.graded) return;
    setFeedback(a.correct ? 'right' : 'wrong');
    setFirstTry(f => (s.id in f ? f : { ...f, [s.id]: a.correct }));
  }, [onGrade, onVocab]);
  const finished = useCallback((s: LessonStep) => () => setDone(d => (d[s.id] ? d : { ...d, [s.id]: true })), []);

  const phases = useMemo(() => {
    const out: Phase[] = [];
    for (const s of steps) { const p = phaseOf(s); if (!out.includes(p)) out.push(p); }
    out.push('dib-u-eeg');
    return out;
  }, [steps]);
  const phase: Phase | undefined = isFinish ? 'dib-u-eeg' : step ? phaseOf(step) : undefined;
  const phaseIdx = phase ? phases.indexOf(phase) : -1;
  const jumpTo = (p: Phase) => go(p === 'dib-u-eeg' ? steps.length + 1 : steps.findIndex(s => phaseOf(s) === p) + 1);

  const graded = steps.filter(s => s.graded);
  const stars = starsFor(graded.filter(s => firstTry[s.id]).length, graded.length);

  const areaRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const pageKey = step?.id ?? (isFinish ? 'finish' : 'intro');
  useFitToArea(areaRef, contentRef, pageKey);

  // Tap any Somali word to sound it out: one card at a time, closed when the page changes.
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => { setPicked(null); }, [index, lesson.id]);
  const wordTap = useMemo<WordTap>(() => ({ pick: w => setPicked(cur => (cur === w ? null : w)), active: picked }), [picked]);

  const Activity = step ? ACTIVITIES[step.kind] : null;
  const pct = Math.round(((index + 1) / total) * 100);

  return (
    <WordTapContext.Provider value={wordTap}>
    <div className="sc-lesson sc-wizard ln-shell" data-lesson={lesson.id}>
      <div className="sc-wizard-top">
        <button type="button" className="ln-exit" onClick={onExit} aria-label={exit?.ariaLabel ?? 'Ka bax casharka, dib ugu noqo khariidadda heerka'}>
          <X size={20} aria-hidden="true" /> <span>Ka bax</span>
        </button>
        <div className="sc-wizard-bar" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={index + 1} aria-label="Horumarka casharka">
          <div style={{ width: `${pct}%` }} />
        </div>
        <span className="sc-wizard-count">{index + 1}/{total}</span>
      </div>

      <h1 className="sc-wizard-title">{lesson.title}</h1>

      <nav className="sc-stepmap" aria-label="Tallaabooyinka casharka">
        {phases.map((p, i) => (
          <button key={p} type="button" aria-label={phaseLabels[p]} title={phaseLabels[p]} aria-current={p === phase ? 'step' : undefined}
            className={`${p === phase ? 'active' : ''} ${phaseIdx > i ? 'done' : ''}`} onClick={() => jumpTo(p)}>
            {phaseIdx > i ? <Check size={16} /> : phaseIcons[p]}
            {p === phase && <span>{phaseLabels[p]}</span>}
          </button>
        ))}
      </nav>

      <div className="sc-page-area" ref={areaRef}>
        <div className="sc-page" key={pageKey} ref={contentRef} data-step={step?.id} data-kind={step?.kind}>
          {index === 0 && (
            <div className="sc-kid-card sc-intro">
              <div className="sc-intro-pic"><Emoji symbol={lesson.emoji} size={88} /></div>
              <p className="sc-kid-ask">Maanta waxaad baran doontaa:</p>
              <ul className="sc-goals">{lesson.goals.map((o, i) => <li key={i}><Emoji symbol="⭐" size={20} /> <T text={o} /></li>)}</ul>
              <p className="sc-note"><Emoji symbol="⏱️" size={18} /> qiyaastii {lesson.minutes} daqiiqo · {steps.length} bog</p>
            </div>
          )}

          {step && Activity && (
            <Suspense fallback={<p className="sc-note" aria-busy="true">Waa la soo rarayaa…</p>}>
              <Activity key={step.id} step={step} onAnswered={answered(step)} onDone={finished(step)} reviewing={step.id in firstTry || Boolean(done[step.id])} />
            </Suspense>
          )}
          {step?.graded && (
            <p className={`sc-kid-feedback ln-feedback ${feedback}`} aria-live="polite" role={feedback === 'idle' ? undefined : 'status'}>
              {feedback === 'right' && <><Emoji symbol="🎉" size={24} /> Waa sax! Aad baad u fiican tahay.</>}
              {feedback === 'wrong' && <><Emoji symbol="💪" size={24} /> Isku day mar kale!</>}
            </p>
          )}

          {isFinish && (
            <div className="sc-kid-card sc-done">
              <div className="sc-done-pic" aria-hidden="true"><Emoji symbol="🏆" size={92} /></div>
              <h2 className="sc-kid-title">Hambalyo! Waad dhammaysay casharka.</h2>
              {stars > 0 && (
                <p className="ln-stars" role="img" aria-label={`${stars} xiddigood oo 3 ka mid ah`}>
                  {[1, 2, 3].map(n => <span key={n} className={n <= stars ? 'on' : 'off'} aria-hidden="true">★</span>)}
                  <span className="ln-stars-words">{graded.filter(s => firstTry[s.id]).length} / {graded.length} markii ugu horreysay</span>
                </p>
              )}
              <p className="sc-kid-ask">Waxa aad baratay:</p>
              <ul className="sc-goals">{lesson.recap.map((r, i) => <li key={i}><Emoji symbol="✅" size={20} /> <T text={r} /></li>)}</ul>
              <div className="sc-done-actions">
                <button type="button" className="sc-btn secondary" onClick={() => { setFirstTry({}); setDone({}); go(0); }}><RotateCcw size={16} aria-hidden="true" /> Mar kale</button>
                {nextLesson && (
                  <button type="button" className="sc-btn ghost" onClick={onExit}>{exitLabel}</button>
                )}
                {lesson.legacyRoute && (
                  <button type="button" className="sc-btn ghost" onClick={() => onLegacyOpen?.(lesson.legacyRoute!)}>Qor oo sahami xarfaha <ArrowRight size={15} aria-hidden="true" /></button>
                )}
              </div>
              <p className="sc-footer-note">Wax kasta oo boggu qoro waa dib-u-eegis macallin u baahan (PENDING_REVIEW).</p>
            </div>
          )}
        </div>
      </div>

      <div className="sc-wizard-nav">
        <button type="button" className="sc-nav-back ln-back" onClick={back} aria-label={index === 0 ? exitLabel : 'Bogga hore'}>
          <ArrowLeft size={22} aria-hidden="true" /> <span>Dib</span>
        </button>
        <button type="button" className="sc-nav-next" onClick={next}>
          {index === 0 ? <>Aan bilowno <ArrowRight size={22} aria-hidden="true" /></>
            : isFinish && nextLesson ? <>{nextLesson.label} <ArrowRight size={22} aria-hidden="true" /></>
            : isFinish ? <>{exitLabel} <Check size={20} aria-hidden="true" /></>
            : index === steps.length ? <>Dhammee <Emoji symbol="🎉" size={26} /></>
            : <>Xiga <ArrowRight size={22} aria-hidden="true" /></>}
        </button>
      </div>

      {picked && (
        <div className="bk-popover sc-word-pop" role="dialog" aria-label="Dhawaaq erayga">
          <h4>{picked}</h4>
          <div className="bk-graphemes" aria-label="Qaybaha dhawaaqa">
            <BlendWord key={picked} word={picked} compact />
          </div>
          <div className="bk-popover-row">
            <button type="button" className="sc-btn secondary" onClick={() => setPicked(null)}><X size={16} aria-hidden="true" /> Xidh</button>
          </div>
        </div>
      )}
    </div>
    </WordTapContext.Provider>
  );
}

export default LessonShell;
