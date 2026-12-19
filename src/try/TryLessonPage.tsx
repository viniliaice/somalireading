/**
 * One sample lesson, full screen, open to everyone (no account) — `#/isku-day/<n>`.
 *
 * It plays the sample in the same lesson shell as Stage 1. Answers are practice only and are
 * never written to the learner’s saved progress. Leaving returns to the homepage section the
 * lesson was opened from; the finish page offers the next sample lesson.
 */
import { useEffect } from 'react';
import { LessonShell } from '../learn/shell/LessonShell';
import { sampleLessons } from './lessons';
import { rememberReturnSection, sampleIndexFromHash, samplePath, TRY_SECTION_ID } from './meta';
import '../school/school.css';

const noop = () => {};

function backHome() {
  rememberReturnSection(TRY_SECTION_ID);
  window.location.hash = '#/';
}

export function TryLessonPage({ hash }: { hash: string }) {
  const index = sampleIndexFromHash(hash);
  const lesson = index === undefined ? undefined : sampleLessons[index];
  const nextIndex = index === undefined ? undefined : index + 1;
  const hasNext = nextIndex !== undefined && nextIndex < sampleLessons.length;

  useEffect(() => {
    if (!lesson) backHome();
    else window.scrollTo(0, 0);
  }, [lesson]);

  if (!lesson) return null;
  return (
    <div className="sc-app in-lesson">
      <div className="sc-shell">
        <main className="sc-main">
          <LessonShell
            key={lesson.id}
            lesson={lesson}
            onExit={backHome}
            onGrade={noop}
            onVocab={noop}
            exit={{ label: 'Dib ugu noqo casharrada', ariaLabel: 'Ka bax casharka, dib ugu noqo casharrada bogga hore' }}
            next={hasNext ? { label: 'Casharka xiga', onNext: () => { window.location.hash = samplePath(nextIndex! + 1); } } : undefined}
          />
        </main>
      </div>
    </div>
  );
}

export default TryLessonPage;
