/**
 * School shell — home, pathways, diagnostic, stages, lessons and dashboard.
 * Hash routing (see `src/learn/routes.ts`); the preserved Stage 1 phonics app lives at `#/xaraf`.
 * Lessons of migrated stages (Stage 1 today) play in the lesson shell; the rest in LessonView.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Award, Check, BookOpen, Feather, GraduationCap, Home, LogIn, LogOut, Menu, Sparkles, X } from 'lucide-react';
import { schoolTotals, stages, lessonById } from '../curriculum/index';
import { pathways, diagnosticItems, scoreDiagnostic, type PathId } from '../curriculum/pathways';
import {
  addTimeSpent, awardCertificate, emptySchoolProgress, loadSchoolProgress, recordExerciseResult,
  recordSpeakingEvidence, recordVocabularyReview, saveSchoolProgress, SCHOOL_PROGRESS_KEY,
  type SchoolProgress,
} from '../curriculum/progress';
import type { Lesson } from '../curriculum/types';
import { Dashboard } from './Dashboard';
import { LessonView } from './LessonView';
import { StageView } from './StageView';
import { Emoji, primeActivityCache } from './activities';
import { books as libraryBooks, bookById } from '../books/index';
import type { StoryBook } from '../books/types';
import { loadBooksProgress, saveBooksProgress, type BooksProgress } from '../books/progress';
import { useAuth } from '../auth/AuthContext';
import { Bookshelf } from '../books/Bookshelf';
import { BookReader } from '../books/BookReader';
import { BookImage } from '../books/BookImage';
import { parseRoute, routeToPath, type Route } from '../learn/routes';
import { stageIdOf, stageKey } from '../learn/stages';
import { isMigratedStage, learnLessonById } from '../learn/content/index';
import { LessonShell } from '../learn/shell/LessonShell';
import './school.css';
import '../books/books.css';

export function SchoolApp() {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash));
  const [progress, setProgress] = useState<SchoolProgress>(loadSchoolProgress);
  const [bookProgress, setBookProgress] = useState<BooksProgress>(loadBooksProgress);
  const [navOpen, setNavOpen] = useState(false);
  const { user, loading: authLoading, signOut } = useAuth();

  useEffect(() => {
    const handler = () => setRoute(parseRoute(window.location.hash));
    window.addEventListener('hashchange', handler);
    return () => window.removeEventListener('hashchange', handler);
  }, []);
  useEffect(() => {
    // Persist without setState — saveSchoolProgress stamps a new updatedAt.
    saveSchoolProgress(progress);
  }, [progress]);
  useEffect(() => {
    saveBooksProgress(bookProgress);
  }, [bookProgress]);
  useEffect(() => {
    primeActivityCache(stages.flatMap(st => st.modules.flatMap(m => m.lessons)));
    // Development only: print curriculum problems (errors also fail the test suite).
    if (import.meta.env.DEV) void import('../learn/validate').then(m => m.reportCurriculumIssues());
  }, []);

  const navigate = useCallback((r: Route) => {
    const hash = routeToPath(r);
    if (window.location.hash !== hash) window.location.hash = hash;
    else setRoute(r);
    setNavOpen(false);
    window.scrollTo(0, 0);
  }, []);

  const openLegacy = useCallback((route: string) => {
    window.location.hash = route.startsWith('#') ? route : `#${route}`;
  }, []);

  const openStage = useCallback((id: string) => {
    const stage = stageIdOf(id);
    navigate(stage === undefined ? { name: 'home' } : { name: 'stage', stage });
  }, [navigate]);

  const update = useCallback((p: SchoolProgress) => setProgress(p), []);
  const lesson = route.name === 'lesson' ? lessonById(route.lessonId) : undefined;
  const shellLesson = route.name === 'lesson' && isMigratedStage(route.stage) ? learnLessonById(route.lessonId) : undefined;
  const stage = route.name === 'stage' ? stages.find(s => s.id === stageKey(route.stage)) : undefined;
  const totals = useMemo(() => schoolTotals(), []);

  const onGrade = useCallback((exerciseId: string, correct: boolean) => {
    setProgress(p => {
      const lessonId = (route as { lessonId?: string }).lessonId;
      if (!lessonId) return p;
      return recordExerciseResult(p, lessonId, exerciseId, correct);
    });
  }, [route]);

  const onVocab = useCallback((vocabId: string, correct: boolean) => {
    setProgress(p => recordVocabularyReview(p, vocabId, correct));
  }, []);

  const onSpeak = useCallback((taskId: string, kind: 'self-review' | 'recording' | 'educator', note: string) => {
    setProgress(p => {
      const lessonId = (route as { lessonId?: string }).lessonId;
      if (!lessonId) return p;
      return recordSpeakingEvidence(p, lessonId, taskId, kind, note);
    });
  }, [route]);

  const openLesson = useCallback((l: Lesson) => {
    const stage = stageIdOf(l.stageId);
    if (stage !== undefined) navigate({ name: 'lesson', stage, lessonId: l.id });
  }, [navigate]);
  const activeBook = route.name === 'book' ? bookById(route.bookId) : undefined;

  // The book reader is distraction-free: it renders full-screen without the school chrome.
  if (route.name === 'book' && activeBook) {
    return (
      <BookReader
        book={activeBook}
        progress={bookProgress}
        onBack={() => navigate({ name: 'books' })}
        onProgress={setBookProgress}
        onOpenBooks={() => navigate({ name: 'books' })}
      />
    );
  }

  return (
    <div className={route.name === 'lesson' ? 'sc-app in-lesson' : 'sc-app'}>
      <div className="sc-shell">
        <aside className={`sc-side ${navOpen ? 'open' : ''}`}>
          <div className="sc-brand">
            <GraduationCap size={26} />
            <span>baro<span style={{ color: '#f28c28' }}>.</span><small>BARO AF-SOOMAALI · DUGSIGA</small></span>
            <button type="button" className="sc-nav-toggle" onClick={() => setNavOpen(o => !o)} aria-label={navOpen ? 'Xir liiska' : 'Fur liiska'} aria-expanded={navOpen}>
              {navOpen ? <X size={18} /> : <Menu size={18} />} Liiska
            </button>
          </div>
          <nav className="sc-nav" aria-label="Liiska bogagga">
            <button className={route.name === 'home' ? 'active' : ''} onClick={() => navigate({ name: 'home' })}><Home size={18} /> Bogga hore</button>
            <button className={route.name === 'paths' || route.name === 'diagnostic' ? 'active' : ''} onClick={() => navigate({ name: 'paths' })}><Sparkles size={18} /> Jidka waxbarashada</button>
            <button className={route.name === 'stage' ? 'active' : ''} onClick={() => navigate({ name: 'home' })}><BookOpen size={18} /> Heerarka <span className="sc-count">7</span></button>
            <button className={route.name === 'dashboard' ? 'active' : ''} onClick={() => navigate({ name: 'dashboard' })}><Award size={18} /> Horumarkayga</button>
            <button className={route.name === 'books' ? 'active' : ''} onClick={() => navigate({ name: 'books' })}><BookOpen size={18} /> Buugaagta <span className="sc-count">10</span></button>
            <button onClick={() => openLegacy('#/xaraf')}><Feather size={18} /> Xarfaha (Heerka 1)</button>
            <button onClick={() => openLegacy('#/xaraf?view=culture')}><Feather size={18} /> Dhaqan iyo Suugaan</button>
          </nav>
          {!authLoading && (
            <div className="sc-auth">
              {user ? (
                <>
                  <span className="sc-auth-mail" title={user.email ?? ''}>{user.email}</span>
                  <button type="button" className="sc-auth-btn" onClick={() => { void signOut(); }}><LogOut size={15} /> Ka bax · Sign out</button>
                </>
              ) : (
                <>
                  <span className="sc-auth-hint">Horumarkaaga akoon ku kaydi.</span>
                  <a className="sc-auth-btn" href={`#/signin?next=${encodeURIComponent(window.location.hash || '#/dugsi')}`}><LogIn size={15} /> Soo gal · Sign in</a>
                </>
              )}
            </div>
          )}
          <div style={{ marginTop: 'auto' }} className="sc-note">
            {progress.path ? `Jidkaaga: ${progress.path}` : 'Jid weli lama dooran'}
            <br />Wax yar maalin kasta!
          </div>
        </aside>
        <main className="sc-main">
          {route.name === 'home' && (
            <HomePage
              progress={progress}
              totals={totals}
              books={libraryBooks}
              onOpenStage={openStage}
              onOpenPaths={() => navigate({ name: 'paths' })}
              onOpenDashboard={() => navigate({ name: 'dashboard' })}
              onOpenBooks={() => navigate({ name: 'books' })}
              onOpenBook={id => navigate({ name: 'book', bookId: id })}
              onOpenLegacy={openLegacy}
            />
          )}
          {route.name === 'books' && (
            <Bookshelf
              books={libraryBooks}
              progress={bookProgress}
              onOpenBook={id => navigate({ name: 'book', bookId: id })}
              onOpenSchool={() => navigate({ name: 'home' })}
            />
          )}
          {route.name === 'paths' && (
            <PathsPage progress={progress} onProgress={update} onOpenDiagnostic={() => navigate({ name: 'diagnostic' })} onOpenStage={openStage} />
          )}
          {route.name === 'diagnostic' && (
            <DiagnosticPage progress={progress} onProgress={update} onOpenStage={openStage} />
          )}
          {route.name === 'stage' && stage && (
            <StageView stage={stage} progress={progress} onBack={() => navigate({ name: 'home' })} onOpenLesson={openLesson} onProgress={update} />
          )}
          {route.name === 'lesson' && shellLesson && (
            <LessonShell
              lesson={shellLesson}
              onExit={() => navigate({ name: 'stage', stage: route.stage })}
              onGrade={onGrade}
              onVocab={onVocab}
              onLegacyOpen={openLegacy}
            />
          )}
          {route.name === 'lesson' && lesson && !shellLesson && (
            <LessonView
              lesson={lesson}
              onBack={() => openStage(lesson.stageId)}
              onGrade={onGrade}
              onVocab={onVocab}
              onSpeak={onSpeak}
              onLegacyOpen={openLegacy}
            />
          )}
          {route.name === 'dashboard' && (
            <Dashboard progress={progress} onOpenStage={openStage} />
          )}
          <footer className="sc-footer-note">
            Baro Af-Soomaali — Dhagaysi, Hadal, Akhris iyo Qoris · wax kasta waa dib-u-eegis macallin u baahan · horumarku wuxuu ku kaydsan yahay biraawsarkan ({SCHOOL_PROGRESS_KEY}).
          </footer>
        </main>
      </div>
    </div>
  );
}

function HomePage({ progress, totals, books, onOpenStage, onOpenPaths, onOpenDashboard, onOpenBooks, onOpenBook, onOpenLegacy }: {
  progress: SchoolProgress;
  totals: ReturnType<typeof schoolTotals>;
  books: StoryBook[];
  onOpenStage: (id: string) => void;
  onOpenPaths: () => void;
  onOpenDashboard: () => void;
  onOpenBooks: () => void;
  onOpenBook: (id: string) => void;
  onOpenLegacy: (hash: string) => void;
}) {
  return (
    <div>
      <p className="sc-eyebrow">KU SOO DHAWOOW · DUGSIGA AF-SOOMAALIGA</p>
      <h1 className="sc-h1">Baro Af-Soomaali</h1>
      <p className="sc-lead">Dhagaysi, Hadal, Akhris iyo Qoris — ka bilow eraygaaga koowaad oo gaadh akhris, wadahadal iyo suugaan. Dugsigaan wuxuu kugu qaadaa todoba heer oo isku xidhan, laga bilaabo eber ilaa suugaanta.</p>
      <div className="sc-grid" style={{ margin: '18px 0' }}>
        <StatCard value={totals.stages} label="Heerarka waxbarasho" />
        <StatCard value={4} label="Xirfadood (afar)" />
        <StatCard value={totals.modules} label="Module muhiim ah" />
        <StatCard value={totals.lessons} label="Casharro wax ku leh" />
      </div>
      <div className="sc-audio-row">
        <button className="sc-btn" onClick={onOpenPaths}>Dooro jidkaaga <ArrowRight size={16} /></button>
        <button className="sc-btn secondary" onClick={onOpenDashboard}>Horumarkayga <Award size={16} /></button>
        <button className="sc-btn" onClick={onOpenBooks}>Maktabadda sheekooyinka <BookOpen size={16} /></button>
        <button className="sc-btn secondary" onClick={() => onOpenLegacy('#/xaraf')}>Fur casharradii xarfaha (Heerka 1)</button>
      </div>
      <p className="sc-note">Horumar degdeg ah: {Object.keys(progress.lessons).length} cashar ayaad taabatay · {Object.keys(progress.vocabulary).length} eray ayaan dib u eegnay · {Object.keys(progress.certificates).length} shahaado.</p>

      <section className="sc-lib" aria-label="Maktabadda sheekooyinka">
        <div className="sc-lib-head">
          <div>
            <p className="sc-eyebrow">MAKTABADDA SHEEKEOOYINKA</p>
            <h2 className="sc-h2" style={{ margin: '2px 0 4px' }}>10 buug oo halftone ah — dooro oo bilow</h2>
            <p className="sc-note">Guji daboolka si aad u gasho buugga, ama fur maktabadda oo dhan.</p>
          </div>
          <button className="sc-btn" onClick={onOpenBooks}>Gal maktabadda <ArrowRight size={16} /></button>
        </div>
        <div className="sc-lib-strip">
          {books.map(b => (
            <button key={b.id} className="sc-lib-item" onClick={() => onOpenBook(b.id)} aria-label={`Fur buugga ${b.titleSo}`}>
              <span className="sc-lib-cover"><BookImage src={b.cover} alt={b.coverAltSo} /></span>
              <span className="sc-lib-title">{b.titleSo}</span>
              <span className="sc-lib-meta">Heer {b.level}</span>
            </button>
          ))}
        </div>
      </section>

      <h2 className="sc-h2">Todobada heer</h2>
      <div className="sc-grid-wide">
        {stages.map(st => (
          <button key={st.id} className="sc-stage-card" onClick={() => onOpenStage(st.id)}>
            <span className="sc-stage-emoji">{st.emoji}</span>
            <strong>Heerka {st.index} — {st.titleSo}</strong>
            <span className="sc-note">{st.levelSo} · {st.modules.length} module</span>
            <span className="sc-note">{st.descriptionSo.slice(0, 90)}…</span>
          </button>
        ))}
      </div>

      <div className="sc-card" style={{ marginTop: 20 }}>
        <p className="sc-eyebrow">TAYADA WAXBARASHADA</p>
        <p className="sc-note">Dhammaan waxyaabaha waxbarasho (erayo, qoraallo, naxwe, maahmaahyo) waa <strong>PENDING_REVIEW</strong> — waxay u baahan yihiin dib-u-eegis macallin Soomaali ah. Codadka waxaa la isticmaalaa marka duubista, oggolaanshaha iyo dib-u-eegista dhawaaqa la dhammeeyo; <strong>ma jiro cod-sameeye Ingiriisi oo lagu beddelo Af-Soomaali</strong>, waana la qiyaasin saxnaanta dhawaaqa biraawsarka.</p>
      </div>
    </div>
  );
}

function StatCard({ value, label }: { value: number; label: string }) {
  return (
    <div className="sc-skill-card">
      <strong style={{ fontSize: 30 }}>{value}+</strong>
      <span className="sc-note">{label}</span>
    </div>
  );
}

function PathsPage({ progress, onProgress, onOpenDiagnostic, onOpenStage }: {
  progress: SchoolProgress;
  onProgress: (p: SchoolProgress) => void;
  onOpenDiagnostic: () => void;
  onOpenStage: (id: string) => void;
}) {
  const start = (id: PathId, stageId: string) => {
    onProgress({ ...progress, path: id });
    onOpenStage(stageId);
  };
  return (
    <div className="sc-paths">
      <div className="sc-paths-hero">
        <Emoji symbol="🧭" size={64} />
        <h1 className="sc-kid-title">Xaggee ka bilaabaysaa?</h1>
        <p className="sc-kid-meaning">Dooro midka kugu habboon. Waxaad beddeli kartaa mar kasta.</p>
      </div>
      <div className="sc-path-list">
        {pathways.map((p, i) => {
          const chosen = progress.path === p.id;
          return (
            <button key={p.id} type="button" className={`sc-path-card c${i} ${chosen ? 'chosen' : ''}`} onClick={() => start(p.id, p.startStage)}>
              <span className="sc-path-pic"><Emoji symbol={p.emoji} size={52} /></span>
              <span className="sc-path-text">
                <strong>{p.titleSo}</strong>
                <span>{p.kidSo}</span>
                <span className="sc-path-en" lang="en">{p.titleEn}</span>
              </span>
              <span className="sc-path-go" aria-hidden="true">{chosen ? <Check size={24} /> : <ArrowRight size={24} />}</span>
              {chosen && <span className="sc-path-chosen">Jidkaaga</span>}
            </button>
          );
        })}
      </div>
      <button type="button" className="sc-path-quiz" onClick={onOpenDiagnostic}>
        <Emoji symbol="🤔" size={40} />
        <span>
          <strong>Ma hubtid?</strong>
          <span>Ka jawaab 10 su’aalood oo yar, annagaa kuu sheegaynaa meesha aad ka bilaabayso.</span>
          {progress.diagnostic && <span className="sc-path-en">Natiijadaada: {progress.diagnostic.score}/{progress.diagnostic.total} → {progress.diagnostic.recommendedStage.replace('stage-', 'Heerka ')}</span>}
        </span>
        <ArrowRight size={22} aria-hidden="true" />
      </button>
    </div>
  );
}

function DiagnosticPage({ progress, onProgress, onOpenStage }: {
  progress: SchoolProgress;
  onProgress: (p: SchoolProgress) => void;
  onOpenStage: (id: string) => void;
}) {
  const [index, setIndex] = useState(0);
  const [correctIds, setCorrectIds] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const item = diagnosticItems[index];
  const result = done ? scoreDiagnostic(correctIds) : null;
  return (
    <div>
      <p className="sc-eyebrow">TIJAABADA BILOWGA</p>
      <h1 className="sc-h1">Xaggee ayaad ka joogtaa?</h1>
      {result ? (
        <div className="sc-card">
          <h3 className="sc-h3">{result.reasonSo}</h3>
          <p className="sc-note">Tijaabadani ma xaddido safarkaaga — heer kasta wuu furan yahay weligiis.</p>
          <button className="sc-btn" onClick={() => onOpenStage(result.recommendedStage)}>Ka bilow heerka <ArrowRight size={15} /></button>
        </div>
      ) : (
        <div className="sc-card">
          <p className="sc-eyebrow">SU’ASHA {index + 1} / {diagnosticItems.length} · {item.areaSo}</p>
          <p style={{ fontSize: 17 }}>{item.promptSo}</p>
          <div className="sc-options">
            {item.options.map(o => (
              <button key={o} className={`sc-chip ${selected === o ? 'selected' : ''}`} onClick={() => setSelected(o)}>{o}</button>
            ))}
          </div>
          <button className="sc-btn" disabled={!selected} onClick={() => {
            const next = selected === item.answer ? [...correctIds, item.id] : correctIds;
            setCorrectIds(next);
            setSelected(null);
            if (index + 1 < diagnosticItems.length) setIndex(index + 1);
            else {
              const r = scoreDiagnostic(next);
              onProgress({ ...progress, diagnostic: { score: r.score, total: r.total, recommendedStage: r.recommendedStage, takenAt: new Date().toISOString() } });
              setDone(true);
            }
          }}>{index + 1 < diagnosticItems.length ? 'Su’aasha xigta' : 'Dhammaystir'} <ArrowRight size={15} /></button>
        </div>
      )}
    </div>
  );
}

export { emptySchoolProgress, awardCertificate, addTimeSpent };
export default SchoolApp;
