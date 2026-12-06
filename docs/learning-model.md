# The learning model (one page)

Code: `src/learn/`. Status: **steps 1–4 of the rebuild are done**: the stages, routes, validator, Stage 1 migration and the lesson shell. Stages 0 and 2–6 still play through `src/school/LessonView.tsx` until they are migrated.

## Shapes

```ts
type StageId = 0 | 1 | 2 | 3 | 4 | 5 | 6;
interface LearningStage { id: StageId; name: string; tagline: string;
  status: 'available' | 'in-development' | 'coming-soon'; path: string }   // src/learn/stages.ts

type ActivityKind = 'meet' | 'blend' | 'read' | 'picture' | 'listen' | 'write' | 'comprehend';
interface LessonStep { id; kind; prompt; answer: string | string[]; choices?; audioKey?; word?; bookId?;
  skill; graded: boolean; /* + a few kind-specific optional fields, see src/learn/types.ts */ }
interface Lesson { id; stage: StageId; title; steps: LessonStep[]; teaches: string[]; assumes: string[];
  opensAfter?: string; goals; recap; minutes; emoji; legacyRoute? }
interface Trail { id; pathway; title; lessonIds: string[] }            // used from step 5

interface ActivityProps { step: LessonStep; onAnswered(a: { correct: boolean; skill: Skill }): void;
  onDone(): void; reviewing?: boolean }
const ACTIVITIES: Record<ActivityKind, Component<ActivityProps>>       // src/learn/shell/registry.ts
```

- **Step ids are progress keys.** A step that was an exercise before keeps that exercise's id, so the saved progress in `baro-school-v1` still matches. No storage key changed in steps 1–4.
- **Stage 1 content is converted, not re-typed.** `src/learn/content/stage-1.ts` builds each step from the existing data, keeping the same page order. A test compares every page's text with a snapshot taken from the old screens (`tests/fixtures/stage1-before.json`).

## Kinds → activities (`src/learn/activities/`, each loaded on demand)

| kind | plays | Stage 1 examples |
|---|---|---|
| meet | letter card, vowel-pair card, word cards, grammar note, flashcards (when graded) | “A a · af”, “bur / buur” |
| picture | pick the first letter, pick the word for the picture, match pairs | “Erayga ‘af’ xarafkee…” |
| listen | hear two words and choose | “Kee leh shaqal dheer?” |
| blend | build the word from its sound tiles | bisad, dhar |
| read | reading ladder 1–5 (practice only), or a passage page | dhar … shukumaan |
| write | fill the blank, order tiles, spell | haddii |
| comprehend | check questions, passage questions | Stage 1 check |

## The shell (`src/learn/shell/LessonShell.tsx`) owns

- the progress bar and the exit to the stage map ("Ka bax");
- the audio button and its failure message (`shell/audio.tsx`);
- the feedback line (`aria-live="polite"`), the finish screen and stars (`shell/stars.ts`).

Interaction and accessibility:
- ← and → turn pages.
- Buttons are at least 44 px and show an icon with words.
- `prefers-reduced-motion` turns animation off.
- Pages never scroll: a tall page is shrunk to fit.

## Routes (`src/learn/routes.ts`)

- `#/dugsi`
- `#/dugsi/<stage>`
- `#/dugsi/<stage>/<lessonId>` (`lessonPath(stage, id)`)
- `#/paths`, `#/diagnostic`, `#/dashboard`, `#/books`, `#/book/<id>`

Old links (`#/stage/stage-N`, `#/lesson/<id>`) still parse. Unknown places fall back to the nearest page that exists. The tests round-trip every route.

## Validator (`src/learn/validate.ts`)

`validateCurriculum(): CurriculumIssue[]` is pure. It runs in the tests, where errors fail, and in dev, where everything is printed. It is not in the production bundle.

Codes: `unknown-lesson`, `duplicate-id`, `unreachable-prerequisite`, `unseen-grapheme`, `missing-audio`, `missing-book`, `empty-stage`, `empty-trail`.

The real data today has **0 errors and 5 warnings**:
- moos (Unit 2), caano (Unit 3), shukumaan and khudaar (Unit 4) use long vowels that only Unit 5 teaches.
- The doubled-consonant passage has no approved recording yet.

## Not done yet (steps 5–8)

- Pathway, trail data, chooser and placement.
- `ProgressStore` with `useSyncExternalStore`, the selectors, and the parent report.
- Migrating stages 0 and 2–6.
- Dashboard and navigation from the new sources.
