/**
 * “Experience a Real Lesson” — four limited sample activities on the public
 * homepage, played by the very same activity components the lesson shell uses
 * (`src/learn/activities/*`). No account, no payment, no progress writes:
 * answers and progress are local to this component, and only a handful of
 * exercises are exposed — the full curriculum stays behind the access gate.
 */
import '../school/school.css';
import '../learn/learn.css';
import { useMemo, useState } from 'react';
import { BookOpen, Check, Eye, Feather, Headphones, RotateCcw } from 'lucide-react';
import { allLessons } from '../curriculum/index';
import type { Exercise } from '../curriculum/types';
import { stepFromExercise } from '../learn/content/stage-1';
import PictureActivity from '../learn/activities/picture';
import ReadActivity from '../learn/activities/read';
import WriteActivity from '../learn/activities/write';
import type { LessonStep } from '../learn/types';
import type { Answer } from '../learn/shell/types';

type TabId = 'phonics' | 'vocab' | 'read' | 'grammar';

const TABS: { id: TabId; label: string; en: string; icon: typeof Headphones }[] = [
  { id: 'phonics', label: 'Xaraf-saaris', en: 'Phonics', icon: Headphones },
  { id: 'vocab', label: 'Erayo', en: 'Vocabulary', icon: BookOpen },
  { id: 'read', label: 'Akhris', en: 'Reading', icon: Eye },
  { id: 'grammar', label: 'Naxwe', en: 'Grammar', icon: Feather },
];

function findExercise(what: string, pred: (e: Exercise) => boolean): Exercise {
  const e = allLessons().flatMap(l => l.exercises).find(pred);
  if (!e) throw new Error(`Lesson preview: exercise not found (${what})`);
  return e;
}

/** The four sample steps, converted from real curriculum exercises (same ids/text as the app). */
export function buildPreviewSteps(): Record<TabId, LessonStep> {
  return {
    phonics: stepFromExercise(findExercise(
      'first-letter',
      e => e.type === 'phonics-first-letter' && String(e.answer) === 'b',
    )),
    vocab: stepFromExercise(findExercise(
      'picture-word',
      e => e.type === 'phonics-picture-word' && String(e.answer) === 'bisad',
    )),
    read: stepFromExercise(findExercise(
      'read-ladder-5',
      e => e.type === 'phonics-read' && e.level === 5 && e.word === 'libaax',
    )),
    grammar: stepFromExercise(findExercise(
      'focus-fill-blank',
      e => e.id === 's4-m5-l1-e2',
    )),
  };
}

export default function LessonPreview() {
  const steps = useMemo(buildPreviewSteps, []);
  const [tab, setTab] = useState<TabId>('phonics');
  const [done, setDone] = useState<Record<TabId, boolean>>({ phonics: false, vocab: false, read: false, grammar: false });
  const [attempt, setAttempt] = useState(0);
  const [tally, setTally] = useState({ right: 0, wrong: 0 });

  const step = steps[tab];
  const doneCount = Object.values(done).filter(Boolean).length;
  const [feedback, setFeedback] = useState<{ correct: boolean; n: number } | null>(null);

  const onAnswered = (a: Answer) => {
    setTally(t => ({ ...t, right: t.right + (a.correct ? 1 : 0), wrong: t.wrong + (a.correct ? 0 : 1) }));
    setFeedback(f => ({ correct: a.correct, n: (f?.n ?? 0) + 1 }));
  };
  const onDone = () => setDone(d => (d[tab] ? d : { ...d, [tab]: true }));
  const switchTab = (t: TabId) => { setTab(t); setFeedback(null); };
  const reset = () => {
    setDone({ phonics: false, vocab: false, read: false, grammar: false });
    setTally({ right: 0, wrong: 0 });
    setFeedback(null);
    setAttempt(a => a + 1);
  };

  const activityProps = { step, onAnswered, onDone };

  return (
    <section className="ph-section ph-demo-section" id="cashar">
      <p className="ph-eyebrow center rv">TUSAALAH CASHARKA · LESSON PREVIEW</p>
      <h2 className="rv">Experience a Real Lesson</h2>
      <p className="ph-sub center rv">Explore a small sample without an account — phonics, vocabulary, reading and grammar, exactly as they play in the app.</p>
      <p className="ph-sub center rv" lang="so">Akhoon la’aan tusaale kooban ku soo hormar — xaraf-saaris, erayo, akhris iyo naxwe.</p>

      <div className="ph-preview rv">
        <div className="ph-preview-top">
          <div className="ph-preview-progress" role="progressbar" aria-valuenow={doneCount} aria-valuemin={0} aria-valuemax={TABS.length} aria-label="Horumar tusaalaha">
            {TABS.map(t => <span key={t.id} className={done[t.id] ? 'on' : ''} />)}
          </div>
          <span className="ph-preview-count">{doneCount} / {TABS.length}</span>
          <button type="button" className="ph-preview-reset" onClick={reset} aria-label="Dubbo tusaalaha">
            <RotateCcw size={15} aria-hidden="true" /> Dubbo
          </button>
        </div>

        <div className="ph-preview-tabs" role="tablist" aria-label="Noocyada casharka">
          {TABS.map(t => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                className={tab === t.id ? 'on' : ''}
                onClick={() => switchTab(t.id)}
              >
                <Icon size={16} aria-hidden="true" /> {t.label}
                {done[t.id] && <Check className="ph-preview-check" size={15} aria-hidden="true" />}
              </button>
            );
          })}
        </div>

        <div className="ph-preview-stage" role="tabpanel" key={`${tab}-${attempt}`}>
          {tab === 'read' && <ReadActivity {...activityProps} />}
          {tab === 'grammar' && <WriteActivity {...activityProps} />}
          {(tab === 'phonics' || tab === 'vocab') && <PictureActivity {...activityProps} />}
          {feedback && (
            <p className={`ph-preview-feedback ${feedback.correct ? 'right' : 'wrong'}`} role="status">
              {feedback.correct ? '✅ Waa sax! · Correct' : '💪 Mar kale · Try again'}
            </p>
          )}
        </div>

        <div className="ph-preview-foot">
          <p className="ph-preview-stats" aria-live="polite">
            Jawaabo: <strong>{tally.right} sax</strong> · <strong>{tally.wrong} khaldan</strong>
            <span lang="en"> — answers here are practice only and are not saved.</span>
          </p>
          <p className="ph-preview-note">
            Tusaale kooban — dhammaan casharrada waxaa ku jira qorshaha.{' '}
            <button
              type="button"
              className="ph-link as-btn"
              onClick={() => document.getElementById('qiimaha')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            >Eeg qorshayaasha</button>
          </p>
        </div>
      </div>
    </section>
  );
}
