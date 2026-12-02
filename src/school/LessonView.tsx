/**
 * Lesson view — the shared learning cycle, one small page at a time:
 * Dhegayso → Baro → Ku hadal → Akhri → Faham → Isticmaal → Dib u eeg.
 *
 * Every dialogue, word group, grammar note, speaking task, passage and exercise
 * gets its own page, with a progress bar on top and big Back / Next buttons at the
 * bottom. The page scrolls normally (no inner scroll box), which suits phones and
 * young learners. Steps with no content are omitted. Stage 1 phonics lessons show
 * a letter card for each letter, followed by its games.
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Check, Ear, MessageCircle, PenLine, Repeat, RotateCcw, Sparkles, X } from 'lucide-react';
import { stageById } from '../curriculum/index';
import { units } from '../curriculum';
import type { Exercise, Lesson } from '../curriculum/types';
import { Emoji, ExerciseCard, SchoolAudioButton, SpeakingTaskCard, registerLesson, type GradeFn, type SpeakFn, type VocabFn } from './activities';
import { LetterCard, PairCard, PhonicsGame, isPhonicsExercise } from './phonics';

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

  lesson.dialogues.forEach(d => pages.push({
    key: `dlg-${d.id}`, step: 'dhagayso',
    body: (
      <div className="sc-card">
        <h2 className="sc-h3">{d.titleSo} <small className="sc-note">({d.titleEn})</small></h2>
        <p className="sc-note">{d.contextSo}</p>
        {d.lines.map((l, i) => (
          <div className="sc-dialogue-line" key={i}>
            <span className="who">{l.speaker}:</span>
            <span><span className="so">{l.so}</span><br /><span className="en" lang="en">{l.en}</span></span>
          </div>
        ))}
        <SchoolAudioButton audioId={`dialogue:${d.id}`} label="Dhagayso wadahadalka oo dhan" />
      </div>
    ),
  }));
  pages.push(...exIn('dhagayso'));

  // New words: four big picture cards per page.
  for (let i = 0; i < lesson.vocab.length; i += 4) {
    const chunk = lesson.vocab.slice(i, i + 4);
    pages.push({
      key: `vocab-${i}`, step: 'baro',
      body: (
        <div className="sc-card">
          <h2 className="sc-h3">Erayada cusub</h2>
          <div className="sc-word-grid">
            {chunk.map(v => (
              <div key={v.id} className="sc-word-card">
                {v.emoji && <Emoji symbol={v.emoji} size={56} />}
                <strong>{v.so}</strong>
                <span className="sc-word-en" lang="en">{v.en}</span>
                {v.exampleSo && <span className="sc-note">{v.exampleSo}</span>}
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
        <h2 className="sc-h3">{g.titleSo} <small className="sc-note">({g.titleEn})</small></h2>
        <p>{g.explanationSo}</p>
        <p className="sc-note" lang="en">{g.explanationEn}</p>
        <ul>{g.examples.map((ex, i) => <li key={i}><strong>{ex.so}</strong> — <span className="sc-note" lang="en">{ex.en}</span></li>)}</ul>
        {g.commonErrors && <div className="sc-pending">Khaladaadka caadka ah: {g.commonErrors.map(e => `${e.wrong} → ${e.right} (${e.noteSo})`).join(' · ')}</div>}
        {g.dialectNoteSo && <p className="sc-note">Ogeysiis deegaan: {g.dialectNoteSo}</p>}
      </div>
    ),
  }));
  pages.push(...exIn('baro'));

  lesson.speaking.forEach(t => pages.push({ key: `speak-${t.id}`, step: 'ku-hadal', body: <SpeakingTaskCard task={t} onSpeak={c.onSpeak} /> }));
  pages.push(...exIn('ku-hadal'));

  lesson.passages.forEach(p => pages.push({
    key: `read-${p.id}`, step: 'akhri',
    body: (
      <div className="sc-card">
        <h2 className="sc-h3">{p.titleSo} <small className="sc-note">({p.titleEn} · heerka {p.level})</small></h2>
        <p className="sc-note">Ujeeddo: {p.purposeSo}</p>
        <div className="sc-passage">{p.so}</div>
        <div className="sc-glossary">{p.glossary.map(g => <span key={g.word} className="sc-pill">{g.word} — {g.meaning}</span>)}</div>
        <SchoolAudioButton audioId={`passage:${p.id}`} label="Dhagayso qoraalka" />
      </div>
    ),
  }));
  pages.push(...exIn('faham'), ...exIn('isticmaal'));
  return pages;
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
          <ul className="sc-goals">{lesson.objectivesSo.map((o, i) => <li key={i}><Emoji symbol="⭐" size={20} /> {o}</li>)}</ul>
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

  const go = (i: number) => {
    setIndex(Math.max(0, Math.min(i, pages.length)));
    window.scrollTo({ top: 0 });
  };
  const jumpTo = (s: LessonStepId) => go(s === 'dib-u-eeg' && !pages.some(p => p.step === s) ? pages.length : pages.findIndex(p => p.step === s));
  const pct = Math.round(((index + 1) / total) * 100);
  const currentStepIdx = step === 'intro' ? -1 : steps.indexOf(step);

  return (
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

      <div className="sc-page" key={page?.key ?? 'done'}>
        {page?.body}
        {isDone && (
          <div className="sc-kid-card sc-done">
            <div className="sc-done-pic" aria-hidden="true"><Emoji symbol="🏆" size={92} /></div>
            <h2 className="sc-kid-title">Hambalyo! Waad dhammaysay casharka.</h2>
            <p className="sc-kid-ask">Waxa aad baratay:</p>
            <ul className="sc-goals">{lesson.reviewSo.map((r, i) => <li key={i}><Emoji symbol="✅" size={20} /> {r}</li>)}</ul>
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
    </div>
  );
}
