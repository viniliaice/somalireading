/**
 * Lesson view — the shared learning cycle, one small page at a time:
 * Dhegayso → Baro → Ku hadal → Akhri → Faham → Isticmaal → Dib u eeg.
 *
 * Every dialogue, word group, grammar note, speaking task, passage and exercise
 * gets its own page, with a progress bar on top and big Back / Next buttons at the
 * bottom. The lesson fills the screen exactly and nothing scrolls: long content is
 * split into small pages, and a page that is still too tall is shrunk to fit. Steps with no content are omitted. Stage 1 phonics lessons show
 * a letter card for each letter, followed by its games.
 *
 * Every Somali word on a page can be tapped to sound it out (TapText → BlendWord card).
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Check, Ear, MessageCircle, PenLine, Repeat, RotateCcw, Sparkles, X } from 'lucide-react';
import { stageById } from '../curriculum/index';
import { units } from '../curriculum';
import type { Exercise, Lesson } from '../curriculum/types';
import { Emoji, ExerciseCard, SchoolAudioButton, SpeakingTaskCard, registerLesson, type GradeFn, type SpeakFn, type VocabFn } from './activities';
import { LetterCard, PairCard, PhonicsGame, isPhonicsExercise } from './phonics';
import { TapText as T, WordTapContext, type WordTap } from './TapWords';
import BlendWord from '../BlendWord';

export type LessonStepId = 'dhagayso' | 'baro' | 'ku-hadal' | 'akhri' | 'faham' | 'isticmaal' | 'dib-u-eeg';

const stepLabels: Record<LessonStepId, string> = {
  'dhagayso': 'Dhegayso', 'baro': 'Baro', 'ku-hadal': 'Ku hadal', 'akhri': 'Akhri',
  'faham': 'Faham', 'isticmaal': 'Isticmaal', 'dib-u-eeg': 'Dib u eeg',
};

const stepIcons: Record<LessonStepId, ReactNode> = {
  'dhagayso': <Ear size={18} />, 'baro': <BookOpen size={18} />, 'ku-hadal': <MessageCircle size={18} />,
  'akhri': <BookOpen size={18} />, 'faham': <Sparkles size={18} />, 'isticmaal': <PenLine size={18} />, 'dib-u-eeg': <Repeat size={18} />,
};

function bucketOf(ex: Exercise): LessonStepId {
  switch (ex.type) {
    case 'listen-choose': return 'dhagayso';
    case 'flashcards': return 'baro';
    case 'roleplay': case 'repeat-record': case 'describe-picture': case 'open-speaking': return 'ku-hadal';
    case 'read-answer': case 'match-qa': return 'faham';
    default: return 'isticmaal';
  }
}

type Page = { key: string; step: LessonStepId | 'intro'; body: ReactNode };

type PageCtx = { lesson: Lesson; onGrade: GradeFn; onVocab: VocabFn; onSpeak: SpeakFn };

const exercisePage = (ex: Exercise, c: PageCtx): Page => ({
  key: `ex-${ex.id}`,
  step: isPhonicsExercise(ex) ? 'isticmaal' : bucketOf(ex),
  body: isPhonicsExercise(ex)
    ? <PhonicsGame exercise={ex} onGrade={c.onGrade} />
    : <ExerciseCard exercise={ex} lesson={c.lesson} onGrade={c.onGrade} onVocab={c.onVocab} onSpeak={c.onSpeak} />,
});

/** Pages for a Stage 1 phonics lesson: each letter (or vowel pair) card, then its games. */
function phonicsPages(c: PageCtx): Page[] {
  const { lesson } = c;
  const spec = lesson.phonics!;
  const pages: Page[] = [];
  const used = new Set<string>();
  for (const g of spec.groups) {
    pages.push({
      key: `card-${g.key}`, step: 'baro',
      body: g.kind === 'pair' ? <PairCard long={g.key} /> : <LetterCard grapheme={g.key} />,
    });
    for (const ex of lesson.exercises.filter(e => e.group === g.key && !used.has(e.id))) {
      used.add(ex.id);
      pages.push(exercisePage(ex, c));
    }
  }
  for (const ex of lesson.exercises.filter(e => !used.has(e.id))) pages.push(exercisePage(ex, c));
  return pages;
}

/** Pages for every other lesson, in learning-cycle order. */
function cyclePages(c: PageCtx): Page[] {
  const { lesson } = c;
  const pages: Page[] = [];
  const exIn = (s: LessonStepId) => lesson.exercises.filter(e => !isPhonicsExercise(e) && bucketOf(e) === s).map(e => exercisePage(e, c));

  // Dialogues: at most three lines per page so every page fits a phone screen.
  lesson.dialogues.forEach(d => {
    for (let i = 0; i < d.lines.length; i += 3) {
      const lines = d.lines.slice(i, i + 3);
      pages.push({
        key: `dlg-${d.id}-${i}`, step: 'dhagayso',
        body: (
          <div className="sc-card">
            <h2 className="sc-h3"><T text={d.titleSo} /> <small className="sc-note">({d.titleEn})</small></h2>
            {i === 0 && <p className="sc-note"><T text={d.contextSo} /></p>}
            {lines.map((l, j) => (
              <div className="sc-dialogue-line" key={i + j}>
                <span className="who">{l.speaker}:</span>
                <span><span className="so"><T text={l.so} /></span><br /><span className="en" lang="en">{l.en}</span></span>
              </div>
            ))}
            <SchoolAudioButton audioId={`dialogue:${d.id}`} label="Dhagayso wadahadalka" />
          </div>
        ),
      });
    }
  });
  pages.push(...exIn('dhagayso'));

  // New words: two big picture cards per page.
  for (let i = 0; i < lesson.vocab.length; i += 2) {
    const chunk = lesson.vocab.slice(i, i + 2);
    pages.push({
      key: `vocab-${i}`, step: 'baro',
      body: (
        <div className="sc-card">
          <h2 className="sc-h3">Erayada cusub</h2>
          <div className="sc-word-grid">
            {chunk.map(v => (
              <div key={v.id} className="sc-word-card">
                {v.emoji && <Emoji symbol={v.emoji} size={76} />}
                <strong><T text={v.so} /></strong>
                <span className="sc-word-en" lang="en">{v.en}</span>
                {v.exampleSo && <span className="sc-note"><T text={v.exampleSo} /></span>}
                <SchoolAudioButton audioId={v.audioId} label="Dhagayso" />
              </div>
            ))}
          </div>
        </div>
      ),
    });
  }
  lesson.grammar.forEach(g => pages.push({
    key: `gram-${g.id}`, step: 'baro',
    body: (
      <div className="sc-card">
        <h2 className="sc-h3"><T text={g.titleSo} /> <small className="sc-note">({g.titleEn})</small></h2>
        <p><T text={g.explanationSo} /></p>
        <p className="sc-note" lang="en">{g.explanationEn}</p>
        <ul>{g.examples.map((ex, i) => <li key={i}><strong><T text={ex.so} /></strong> — <span className="sc-note" lang="en">{ex.en}</span></li>)}</ul>
        {g.commonErrors && <div className="sc-pending">Khaladaadka caadka ah: {g.commonErrors.map(e => `${e.wrong} → ${e.right} (${e.noteSo})`).join(' · ')}</div>}
        {g.dialectNoteSo && <p className="sc-note">Ogeysiis deegaan: <T text={g.dialectNoteSo} /></p>}
      </div>
    ),
  }));
  pages.push(...exIn('baro'));

  lesson.speaking.forEach(t => pages.push({ key: `speak-${t.id}`, step: 'ku-hadal', body: <SpeakingTaskCard task={t} onSpeak={c.onSpeak} /> }));
  pages.push(...exIn('ku-hadal'));

  // Reading: a paragraph or two per page; the word help goes with the last page.
  lesson.passages.forEach(p => {
    // Group short paragraphs (lists, receipts, verses) so a page holds about 400 characters.
    const paras: string[] = [];
    for (const para of p.so.split(/\n\s*\n/).map(x => x.trim()).filter(Boolean)) {
      const last = paras[paras.length - 1];
      if (last !== undefined && last.length + para.length < 400) paras[paras.length - 1] = `${last}\n\n${para}`;
      else paras.push(para);
    }
    paras.forEach((para, i) => pages.push({
      key: `read-${p.id}-${i}`, step: 'akhri',
      body: (
        <div className="sc-card">
          <h2 className="sc-h3"><T text={p.titleSo} /> <small className="sc-note">({p.titleEn}{paras.length > 1 ? ` · ${i + 1}/${paras.length}` : ''})</small></h2>
          {i === 0 && <p className="sc-note">Ujeeddo: <T text={p.purposeSo} /></p>}
          <div className="sc-passage"><T text={para} /></div>
          {i === paras.length - 1 && p.glossary.length > 0 && <div className="sc-glossary">{p.glossary.map(g => <span key={g.word} className="sc-pill">{g.word} — {g.meaning}</span>)}</div>}
          <SchoolAudioButton audioId={`passage:${p.id}`} label="Dhagayso qoraalka" />
        </div>
      ),
    }));
  });
  pages.push(...exIn('faham'), ...exIn('isticmaal'));
  return pages;
}

/** Smallest zoom used to make a page fit; below this the page may scroll as a last resort. */
const MIN_FIT_ZOOM = 0.6;

/**
 * Keep the current page inside the screen: if its content is taller than the space
 * between the top bar and the Back/Next buttons, shrink it (CSS zoom) just enough to fit.
 * Re-fits when the page changes, its content changes (feedback, flipped cards), pictures
 * load or the window is resized.
 */
function useFitToArea(area: RefObject<HTMLDivElement | null>, content: RefObject<HTMLDivElement | null>, pageKey: string) {
  useLayoutEffect(() => {
    const a = area.current, c = content.current;
    if (!a || !c) return;
    let frame = 0;
    const fit = () => {
      cancelAnimationFrame(frame);
      c.style.zoom = '1';
      a.style.overflowY = 'hidden';
      let z = 1;
      for (let i = 0; i < 12 && a.scrollHeight > a.clientHeight + 1 && z > MIN_FIT_ZOOM; i++) {
        z = Math.max(MIN_FIT_ZOOM, z * Math.min(0.97, Math.max(0.8, a.clientHeight / a.scrollHeight)));
        c.style.zoom = String(z);
      }
      if (a.scrollHeight > a.clientHeight + 1) a.style.overflowY = 'auto';
    };
    const later = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(fit); };
    fit();
    const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(later) : null;
    mo?.observe(c, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'src'] });
    c.addEventListener('load', later, true);
    window.addEventListener('resize', later);
    return () => {
      cancelAnimationFrame(frame);
      mo?.disconnect();
      c.removeEventListener('load', later, true);
      window.removeEventListener('resize', later);
    };
  }, [area, content, pageKey]);
}

function lessonPicture(lesson: Lesson): string {
  if (lesson.phonics) return units.find(u => u.id === lesson.phonics!.unit)?.icon ?? '🔤';
  return stageById(lesson.stageId)?.emoji ?? '📚';
}

export function LessonView({ lesson, onBack, onGrade, onVocab, onSpeak, onLegacyOpen }: {
  lesson: Lesson;
  onBack: () => void;
  onGrade: GradeFn;
  onVocab: VocabFn;
  onSpeak: SpeakFn;
  onLegacyOpen?: (route: string) => void;
}) {
  useEffect(() => { registerLesson(lesson); }, [lesson]);
  const picture = lessonPicture(lesson);

  const pages = useMemo<Page[]>(() => {
    const c: PageCtx = { lesson, onGrade, onVocab, onSpeak };
    const content = lesson.phonics ? phonicsPages(c) : cyclePages(c);
    const intro: Page = {
      key: 'intro', step: 'intro',
      body: (
        <div className="sc-kid-card sc-intro">
          <div className="sc-intro-pic"><Emoji symbol={picture} size={88} /></div>
          <p className="sc-kid-ask">Maanta waxaad baran doontaa:</p>
          <ul className="sc-goals">{lesson.objectivesSo.map((o, i) => <li key={i}><Emoji symbol="⭐" size={20} /> <T text={o} /></li>)}</ul>
          <p className="sc-note"><Emoji symbol="⏱️" size={18} /> qiyaastii {lesson.minutes} daqiiqo · {content.length} bog</p>
        </div>
      ),
    };
    return [intro, ...content];
  }, [lesson, onGrade, onVocab, onSpeak, picture]);

  // Last page: the recap and a celebration.
  const total = pages.length + 1;
  const [index, setIndex] = useState(0);
  useEffect(() => { setIndex(0); }, [lesson.id]);
  const isDone = index >= pages.length;
  const page = isDone ? null : pages[index];
  const step: LessonStepId | 'intro' = isDone ? 'dib-u-eeg' : page!.step;

  const steps = useMemo(() => {
    const out: LessonStepId[] = [];
    for (const p of pages) if (p.step !== 'intro' && !out.includes(p.step)) out.push(p.step);
    out.push('dib-u-eeg');
    return out;
  }, [pages]);

  const go = (i: number) => setIndex(Math.max(0, Math.min(i, pages.length)));
  const areaRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  useFitToArea(areaRef, contentRef, page?.key ?? 'done');
  const jumpTo = (s: LessonStepId) => go(s === 'dib-u-eeg' && !pages.some(p => p.step === s) ? pages.length : pages.findIndex(p => p.step === s));
  const pct = Math.round(((index + 1) / total) * 100);
  // Tap a word to sound it out: one card at a time, closed when the page changes.
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => { setPicked(null); }, [index, lesson.id]);
  const wordTap = useMemo<WordTap>(() => ({ pick: w => setPicked(cur => (cur === w ? null : w)), active: picked }), [picked]);
  const currentStepIdx = step === 'intro' ? -1 : steps.indexOf(step);

  return (
    <WordTapContext.Provider value={wordTap}>
    <div className="sc-lesson sc-wizard">
      <div className="sc-wizard-top">
        <button className="sc-close" onClick={onBack} aria-label="Dib u noqo"><X size={22} /></button>
        <div className="sc-wizard-bar" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={index + 1} aria-label="Horumarka casharka">
          <div style={{ width: `${pct}%` }} />
        </div>
        <span className="sc-wizard-count">{index + 1}/{total}</span>
      </div>

      <h1 className="sc-wizard-title">{lesson.titleSo}</h1>

      <nav className="sc-stepmap" aria-label="Tallaabooyinka casharka">
        {steps.map((s, i) => (
          <button key={s} type="button" aria-label={stepLabels[s]} title={stepLabels[s]}
            className={`${s === step ? 'active' : ''} ${currentStepIdx > i ? 'done' : ''}`}
            onClick={() => jumpTo(s)}>
            {currentStepIdx > i ? <Check size={16} /> : stepIcons[s]}
            {s === step && <span>{stepLabels[s]}</span>}
          </button>
        ))}
      </nav>

      <div className="sc-page-area" ref={areaRef}>
      <div className="sc-page" key={page?.key ?? 'done'} ref={contentRef}>
        {page?.body}
        {isDone && (
          <div className="sc-kid-card sc-done">
            <div className="sc-done-pic" aria-hidden="true"><Emoji symbol="🏆" size={92} /></div>
            <h2 className="sc-kid-title">Hambalyo! Waad dhammaysay casharka.</h2>
            <p className="sc-kid-ask">Waxa aad baratay:</p>
            <ul className="sc-goals">{lesson.reviewSo.map((r, i) => <li key={i}><Emoji symbol="✅" size={20} /> <T text={r} /></li>)}</ul>
            <div className="sc-done-actions">
              <button className="sc-btn secondary" onClick={() => go(0)}><RotateCcw size={16} /> Mar kale</button>
              {lesson.legacyRoute && (
                <button className="sc-btn ghost" onClick={() => onLegacyOpen?.(lesson.legacyRoute!)}>Qor oo sahami xarfaha <ArrowRight size={15} /></button>
              )}
            </div>
            <p className="sc-footer-note">Wax kasta oo boggu qoro waa dib-u-eegis macallin u baahan (PENDING_REVIEW).</p>
          </div>
        )}
      </div>
      </div>

      <div className="sc-wizard-nav">
        <button className="sc-nav-back" onClick={() => (index === 0 ? onBack() : go(index - 1))} aria-label={index === 0 ? 'Dib u noqo heerka' : 'Bogga hore'}>
          <ArrowLeft size={22} />
        </button>
        {!isDone && (
          <button className="sc-nav-next" onClick={() => go(index + 1)}>
            {index === 0 ? <>Aan bilowno <ArrowRight size={22} /></> : index === pages.length - 1 ? <>Dhammee <Emoji symbol="🎉" size={26} /></> : <>Xiga <ArrowRight size={22} /></>}
          </button>
        )}
        {isDone && <button className="sc-nav-next" onClick={onBack}>Dib u noqo heerka <Check size={20} /></button>}
      </div>

      {picked && (
        <div className="bk-popover sc-word-pop" role="dialog" aria-label="Dhawaaq erayga">
          <h4>{picked}</h4>
          <div className="bk-graphemes" aria-label="Qaybaha dhawaaqa">
            <BlendWord key={picked} word={picked} compact />
          </div>
          <div className="bk-popover-row">
            <button type="button" className="sc-btn secondary" onClick={() => setPicked(null)}><X size={16} /> Xidh</button>
          </div>
        </div>
      )}
    </div>
    </WordTapContext.Provider>
  );
}
