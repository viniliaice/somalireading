# Inventory before the lesson-model rebuild (2026-12-05)

This is what can be played today. It was taken from the code at `72a0e75` (branch `arena/37b72799-somalireading`, PR #10) by loading `src/curriculum`, `src/books` and `src/modules/hadraawi.ts` in a throwaway vitest script. No code was changed to produce it.

## Totals

- **7 stages** (stage-0 … stage-6), **54 modules**, **72 lessons**, **272 exercises**
- 371 vocabulary entries, 24 dialogues, 39 reading passages, 29 grammar notes, 47 speaking tasks, 45 stage-assessment items
- Every lesson has review status `PENDING_REVIEW`. None is teacher-approved.
- **10 illustrated books**: 50 pages, 72 taught words and 100 quiz questions in total
- **Hadraawi** (cultural module): 4 lessons, 10 questions, 6 writing topics, 13 literary terms, an 8-item biography, a 6-item timeline, 4 works, 8 values and 4 name words
- **The older Stage 1 app** at `#/xaraf`: 8 letter units. Each unit has learn letter, blend, build word, trace, match word and long/short vowels. There is also a listening activity and the 3D "world" scenes, and Hadraawi lives at `#/xaraf?view=culture`.
- **Pathways** (`src/curriculum/pathways.ts`): A/B/C learner profiles across stages, plus a 10-item reading diagnostic (`diagnosticItems`, `scoreDiagnostic`)

## Stages

| Stage | Name (So / En) | Modules | Lessons | Exercises | Vocab | Dialogues | Passages | Grammar | Speaking | Assessment |
|---|---|---|---|---|---|---|---|---|---|---|
| stage-0 | Maqal iyo Hadal / Listening and speaking first | 8 | 12 | 47 | 82 | 11 | 4 | 5 | 15 | 8 |
| stage-1 | Xarfaha iyo Dhawaaqyada / Letters and sounds | 2 | 9 | 76 | 8 | 0 | 1 | 1 | 0 | 6 |
| stage-2 | Erayo iyo Weedho / Words and sentences | 8 | 11 | 34 | 50 | 2 | 8 | 3 | 6 | 6 |
| stage-3 | Wadahadalka Maalinlaha ah / Everyday conversation | 10 | 13 | 43 | 98 | 9 | 7 | 4 | 11 | 7 |
| stage-4 | Naxwe iyo Fahamka Akhriska / Grammar and reading comprehension | 10 | 11 | 33 | 64 | 0 | 4 | 10 | 3 | 7 |
| stage-5 | Sheeko, Hadal iyo Qoraal / Story, speech and writing | 8 | 8 | 22 | 37 | 2 | 7 | 2 | 7 | 5 |
| stage-6 | Suugaan iyo Af-Ingaad / Literature and eloquence | 8 | 8 | 17 | 32 | 0 | 8 | 4 | 5 | 6 |

In Stage 1, **8 of the 9 lessons are phonics lessons** (`phonics` spec, rendered as letter cards and games inside the school). Each one also links to the older unit at `#/xaraf?unit=N`.

## Activity kinds (exercise `type`) and where they are used

| Kind | Count | Stages |
|---|---|---|
| `fill-blank` | 40 | 0, 1, 2, 3, 4, 5, 6 |
| `match-qa` | 39 | 0, 2, 3, 4, 5, 6 |
| `read-answer` | 38 | 0, 1, 2, 3, 4, 5, 6 |
| `order-words` | 27 | 0, 1, 2, 3, 4, 5 |
| `flashcards` | 24 | 0, 1, 2, 3, 4, 6 |
| `phonics-first-letter` | 24 | 1 |
| `match-word-picture` | 15 | 0, 1, 2, 3, 4 |
| `phonics-build` | 15 | 1 |
| `phonics-picture-word` | 13 | 1 |
| `roleplay` | 12 | 0, 2, 3, 5 |
| `phonics-quiz` | 8 | 1 |
| `spelling` | 6 | 0, 1, 2 |
| `phonics-read` | 6 | 1 |
| `phonics-length` | 4 | 1 |
| `repeat-record` | 1 | 0 |

Some things are content inside a lesson, not exercises: dialogues, vocab cards, grammar notes, passages and speaking tasks. Each is shown as its own page in `LessonView` (`cyclePages`).

## Books

| id | Title | Pages | Words | Quiz |
|---|---|---|---|---|
| b01 | Salaan, saaxiib! | 5 | 7 | 10 |
| b02 | Qoyskeyga | 5 | 7 | 10 |
| b03 | Gurigayga | 5 | 7 | 10 |
| b04 | Dugsigayga | 5 | 7 | 10 |
| b05 | Suuqa | 5 | 7 | 10 |
| b06 | Xayawaanka | 5 | 7 | 10 |
| b07 | Maalin roobaad | 5 | 7 | 10 |
| b08 | Socodka magaalada | 5 | 7 | 10 |
| b09 | Maalin aan la illaabi karin | 5 | 7 | 10 |
| b10 | Nabad iyo wadajir | 5 | 9 | 10 |

## Addresses today

- `#/` is the marketing homepage. `#/privacy`, `#/terms` and `#/help` are info pages. `#/signin`, `#/signup` and `#/account` are auth.
- `#/xaraf…` is the older Stage 1 app (behind AccessGate), including `?unit=N` and `?view=culture` (Hadraawi).
- Everything else goes to `SchoolApp`:
  - `#/dugsi`
  - `#/stage/<stageId>`
  - `#/lesson/<lessonId>`
  - `#/book/<bookId>`
  - `#/dashboard`
  - `#/paths`
  - `#/diagnostic`
  - `#/books`
- Lessons already have an address (`#/lesson/<id>`), but it isn't under `#/dugsi`, carries no stage, and isn't a typed, round-trip-tested module.

## Progress keys today (all device-local)

- `baro-school-v1`: school lessons (`src/curriculum/progress.ts`)
- `baro-books-v1`: books (`src/books/progress.ts`)
- `baro-progress-v2`: older Stage 1 app and Hadraawi (`src/progress.ts`). It migrates `baro-progress-v1` on read.
- `baro-soundout-pace`: a sound-out preference
- `sr-pending-registration`: access/auth, not learning progress
- There are no device profiles (one learner per device).

## Tests today

- `npm test`: 220 vitest tests, including a check that every word on the site can be sounded out
- `npm run test:e2e`: 12 Playwright tests (`e2e/access.spec.ts` 5, `e2e/parents.spec.ts` 7)

## Lessons by stage

<details><summary>stage-0: 12 lessons</summary>

- s0-m1-l1 | Dhagayso dunida
- s0-m1-l2 | Dheer iyo gaaban
- s0-m2-l1 | Salaanta
- s0-m2-l2 | Isbarashada
- s0-m3-l1 | Haa iyo Maya
- s0-m4-l1 | Dhagayso oo samee
- s0-m5-l1 | Qoyskayga
- s0-m5-l2 | Sharax qoyskaaga
- s0-m6-l1 | Waxaan rabaa…
- s0-m7-l1 | Su’aalaha aasaasiga ah
- s0-m8-l1 | Xaaladaha wadahadalka
- s0-m8-l2 | Tijaabada afka

</details>

<details><summary>stage-1: 9 lessons</summary>

- s1-legacy-1 | Shaqallada
- s1-legacy-2 | Shibbanayaasha
- s1-legacy-3 | Dhawaaqyada gaarka ah
- s1-legacy-4 | Laba xaraf, hal dhawaaq
- s1-legacy-5 | Shaqal gaaban & dheer
- s1-legacy-6 | Aan isku akhrino
- s1-legacy-7 | Aan ku celcelinno
- s1-legacy-8 | Tijaabada heerka 1
- s1-m2-l1 | Laba qoraal oo xaraf ah

</details>

<details><summary>stage-2: 11 lessons</summary>

- s2-m1-l1 | Unugyada isku gee
- s2-m1-l2 | Xuduudaha erayada
- s2-m2-l1 | Guriga iyo dugsiga
- s2-m2-l2 | Biyo, cunto, dhar, kabo
- s2-m3-l1 | Sawirka iyo erayga
- s2-m4-l1 | Kani waa…
- s2-m5-l1 | Yaa, maxay sameeyaa?
- s2-m6-l1 | Dugsiga
- s2-m7-l1 | Bisadda iyo qoyskeyga
- s2-m7-l2 | Dugsiga iyo maalinteenna
- s2-m8-l1 | Yaa? Maxay? Xaggee?

</details>

<details><summary>stage-3: 13 lessons</summary>

- s3-m1-l1 | Naftayda ayaan sheegayaa
- s3-m1-l2 | Nolol maalmeedkayga
- s3-m2-l1 | Qoyskayga iyo astaamahooda
- s3-m3-l1 | Maadooyinka iyo fasalka
- s3-m4-l1 | Cunto dalbashada
- s3-m4-l2 | Quraacda iyo casharka
- s3-m5-l1 | Qolalka iyo alaabta
- s3-m6-l1 | Tirada iyo saacadaha
- s3-m6-l2 | Taariikhda
- s3-m7-l1 | Goobaha iyo jihada
- s3-m8-l1 | Jirkayga iyo caafimaadkayga
- s3-m9-l1 | Cimilada maanta
- s3-m10-l1 | Suuqa

</details>

<details><summary>stage-4: 11 lessons</summary>

- s4-m1-l1 | Lab iyo dheddig
- s4-m2-l1 | Aniga iyo kuwa kale
- s4-m3-l1 | Kan ma leh?
- s4-m4-l1 | Wakhtiyada
- s4-m4-l2 | Ficilada maalinlaha ah
- s4-m5-l1 | Waa, baa, ayaa
- s4-m6-l1 | Haa iyo maya — si faahfaahsan
- s4-m7-l1 | Kan iyo kaas
- s4-m8-l1 | Fikradaha isku xidh
- s4-m9-l1 | Warqad iyo taariikh-nololeed
- s4-m10-l1 | Sida loo fahmo qoraal

</details>

<details><summary>stage-5: 8 lessons</summary>

- s5-m1-l1 | Maalin xusuus leh
- s5-m2-l1 | Sida loo sameeyo…
- s5-m3-l1 | Aragtaydu waa…
- s5-m4-l1 | Doodda kooxda
- s5-m5-l1 | Geedkii iyo ninkii
- s5-m6-l1 | Warbixin maalinle ah
- s5-m7-l1 | Laba qoraal, hal fikrad
- s5-m8-l1 | Hadal yar oo qoran

</details>

<details><summary>stage-6: 8 lessons</summary>

- s6-m1-l1 | Noocyada suugaanta
- s6-m2-l1 | Abwaan Hadraawi iyo dhaxalkiisa
- s6-m3-l1 | Xikmad kooban
- s6-m4-l1 | Qaybaha gabayga
- s6-m5-l1 | Doodda bulshada
- s6-m6-l1 | Sheeko dhaqameed
- s6-m7-l1 | Maqaal iyo warqad rasmi ah
- s6-m8-l1 | Mashruucayga dhamaadka

</details>
