# Final QA report: Somali sound-out engine (PR #10)

**Branch:** `arena/37b72799-somalireading` · **Engine commit tested:** `664f975` · **Date:** 2026-12-02
**Status: NOT merged. Waiting for the owner's approval.** Several teacher decisions remain.

> **Update 2026-12-05:** The blocking "a" issue is fixed. The owner supplied a new "a" (ElevenLabs AI voice "Salma") and chose to use it now. See section 4. The ElevenLabs recording from the same day, voice "Anas", was split into 107 review clips in `audio-candidates/`; the app doesn't use them.

No original recording, Hadraawi, the 3D lamp, saved progress, unrelated lessons or the site design was changed in this QA phase. This phase only **adds** review documents and listening clips under `teacher-review/`.

---

## Summary

| # | QA item | Result |
|---|---|---|
| 1 | Vercel preview from `664f975` | ✅ Built and **READY**, clean build log. ⚠️ Protected by Vercel login, so I couldn't open it. The same code was tested locally (see 9 and 10). |
| 2 | Physical Android phone, Chrome | ⏳ **Needs a person.** No physical device is available to me. Headless Chromium at Android size passed. Script: `android-device-test.md`. |
| 3 | Somali teacher review, 31 recordings | ⏳ **Pack ready:** `listening/listening-sheet.csv` plus 76 clips. 31/31 technically load; **0/31 approved for teaching yet**. |
| 4 | Short "a" and long "aa" | ✅ **Fixed 2026-12-05.** The old "a" had no vowel; it is replaced by a clean "a" the owner chose. ⚠️ It is a different, higher AI voice, so a teacher should listen. "aa" is clean. |
| 5 | 12 Blend-shortened consonants | ✅ No consonant is cut off. ⚠️ Teacher should confirm **dh, c, q** (the least vowel is kept after these). |
| 6 | 7 glottal-stop words, Somali reviewer | ⏳ **Sheet ready:** `glottal-stop-review.csv`, with proposal clips. |
| 7 | Glottal-stop support proposal | ✅ Proposed below. Nothing is built until a teacher approves. Today the app **reports** it and never drops it silently. |
| 8 | 5 long vowels distinct in both modes | ✅ Yes, in Sound out and Blend, alone and in real words. ⚠️ Short "u" quality needs a listen. |
| 9 | 5 learning levels, child's view | ✅ All 5 pass at phone size: no scroll, no errors, correct highlights. Notes below. |
| 10 | Regression: tests, tsc, lint, build | ✅ 210/210 tests, tsc 0 errors, eslint clean, production build OK. |

---

## 1. Vercel preview

* The deployment for `664f975` (`somalireading-grtypzypo-viniliaices-projects.vercel.app`) is **READY**. Its build log has no errors.
* Every URL redirects to the Vercel login ("Protected Deployment"), so I couldn't open it from here.
* **Owner action:** open the preview link in PR #10 while signed in to Vercel, or turn on a shareable preview link, and run `android-device-test.md` there.

## 2. Physical Android phone

The automated walkthrough used Chromium at 360×740 with touch, an Android user agent, and audio that starts only after a tap (Android's rule). That catches layout, logic and timing problems. It **cannot** catch real speaker quality, Bluetooth delay, screen-lock or battery-saver behaviour, or the silent switch. `android-device-test.md` is a 17-step checklist, run with the speaker and with earphones, to be filled in on a real phone.

## 3. Teacher listening review (31 recordings)

`listening/listening-sheet.csv` has one row per sound with separate columns:

* `technically_loads`: **yes for all 31.** Each file exists, decodes, has 0 clipped samples, peaks around −1.5 dBFS and is wired into the inventory.
* `owner_approved`: yes, from the owner on 2026-12-02.
* `approved_for_teaching`: **blank, for the teacher to fill in.** Until a teacher signs off, the recordings are "technically working", not "approved for teaching".

QA status per sound: **FAIL:** a · **CHECK:** u, dh, c, q · **OK:** the other 26.
All clips are in `listening/audio/` (1.1 MB of MP3, rendered with the app's own timing). `listening/README.md` gives a 10-minute priority order.

## 4. Short "a" and long "aa": fixed on 2026-12-05 (teacher check still advised)

* **Finding (2026-12-02):** the old `public/audio/sounds/a.mp3` **and the master `audio-masters/A.m4a`** contain no voiced vowel. There are only short broadband bursts (breath or clicks) at about 0.22, 0.33, 0.42 and 0.78 s, with no harmonics. The pitch tracker finds 0 voiced frames. The automatic analysis had already flagged it (`vowelLikeMs` 50).
* **Why it matters:** short "a" is the most common vowel. **507 of the 744 readable words** contain it, including the unit 6 words *dhar* and *bisad*. (*caano* has "aa", so it was never affected.) Wherever "a" appeared, Sound out and Blend played a noise instead of a vowel. The recorded whole words (the "Erayga" button) are fine, because each has its own recording.
* **"aa" is good:** a clean, steady vowel of about 470–550 ms (F1 ≈ 600 Hz, F2 ≈ 2250 Hz).
* **What was done (2026-12-05, owner's choice "Use it now"):**
  * New source: the 4th lone "a" (11.61–12.02 s) in the owner's upload `ElevenLabs_2026-12-05T15_38_51_Salma - Calm_pvc_s50_sim75_v4.mp3`. The rest of that file is the voice reading a table aloud ("Letter", "Sound (IPA)", "as English a", "maalin"…), which isn't needed.
  * `scripts/process-phonics-audio.py` now takes "a" from that file (`SOURCE_OVERRIDES`), with the same trim, high-pass, fades and level as every other sound. Re-running it changes **only** `a.mp3`; the other 64 files come out byte-for-byte identical.
  * `audio-masters/A.m4a` is untouched. The old `a.mp3` is kept in `audio-candidates/replaced/a-2026-12-02-owner-recording.mp3`.
  * `src/audio.ts`: "a" (and the letter names A/a, which use the same file) now has **its own audit record**, which honestly says it's an ElevenLabs synthetic voice chosen by the owner on 2026-12-05. The other 64 recordings keep the owner's record.
  * `sound-analysis.json` re-measured: "a" is 320 ms with 170 ms of clear vowel (it was 50), and has no warnings. The old warning "aa not clearly longer than a" is gone.
  * A new test checks all of this. The tests now total **211**.
* **New "a" measured:** open vowel F1 ≈ 680 Hz, F2 ≈ 1290 Hz; about 100 ms of clear voice, then a natural creaky fade. In the re-rendered listening clips, "a" lasts about 250 ms and "aa" about 550 ms, so *bar* / *baar* are clearly different again.
* **Known trade-offs (owner accepted them; teacher to judge):**
  1. **A different voice.** Your recordings are about 100 Hz (a male voice); "Salma" is about 150 Hz, roughly 7 semitones higher. In Blend, words like *dhar* switch voice at the "a". The clean long-term fix is "a" recorded by the same speaker as the other 30 sounds.
  2. **A dip in Blend.** The creaky end of "a" makes a slight dip before the next sound (e.g. before the "r" in *dhar*).
* The 13 listening clips that contain "a" were re-rendered with the new file: `vowels/a-then-aa`, and *dhar*, *bar*, *yaxaas*, *bisad*, *eray*, *ubax* in both modes. The renderer matches the app's scheduling with 0.99+ similarity. Old/new comparisons are in `audio-candidates/elevenlabs-salma-2026-12-05/compare/`.

## 5. The 12 consonants that Blend shortens

* **What Blend does:** these consonants were recorded with a small helper vowel ("ja", "sa"…). In Blend the engine stops each one inside that helper vowel, so the next sound can join. The shortened consonants are j x d s sh dh c g f q k h. b, t and kh have no helper vowel and are played whole.
* **Method:** I checked a spectrogram of every consonant, marked where Blend stops it, and rendered the full and shortened versions back-to-back (`listening/audio/consonants/<x>-blend-now.mp3`).
* **Result:** every stop point is **after** the consonant's own sound. Nothing distinctive is cut.
* The quiet hissing sounds **s, sh, f, h, x keep all their friction**, as required.

| Consonant | Blend stops at | Helper vowel kept | Verdict |
|---|---|---|---|
| j | 150 ms | yes | OK |
| x | 250 ms | yes, all friction kept | OK |
| d | 170 ms | yes | OK |
| s | 210 ms | yes, all friction kept | OK |
| sh | 240 ms | yes, all friction kept | OK |
| **dh** | 150 ms | **≈20 ms** | **Teacher: still clearly dh?** |
| **c** | 140 ms | **≈60 ms** | **Teacher: still clearly c (ع)?** Its colour lives partly in the vowel. |
| g | 260 ms | yes | OK |
| f | 120 ms | yes, all friction kept | OK |
| **q** | 120 ms | **≈60 ms** | **Teacher: still clearly q?** |
| k | 160 ms | yes | OK |
| h | 250 ms | yes, all friction kept | OK |

**If the teacher says dh or c is unclear,** a later stop point is ready to compare (`dh-blend-proposed.mp3`, `c-blend-proposed.mp3`). It is a one-number change in `src/phonics/sound-analysis.json` and touches no recording. I haven't applied it without a teacher's decision.

## 6. Glottal-stop words: for a Somali language reviewer

7 words cannot be read by the engine. All contain ’ / ': **Su’aal, su’aalaha, da’, su’aal weydii, su’aal xigta, go'aansadeen, da'ay.** The other 744 of 751 vocabulary words are readable.

In the app these words show their letters plus a Somali notice that ’ isn't supported yet. No audio plays, and nothing is skipped silently.

`glottal-stop-review.csv` lists where each word appears and asks the reviewer four questions:
1. Is the stop pronounced here?
2. Which spelling should the app standardise on, ’ or '? The content uses both.
3. How should a child hear it when the word is sounded out?
4. Should it be taught as its own sound card?

## 7. Proposed glottal-stop support (not built; needs teacher approval)

1. **A real recording, not silence:** record a dedicated hamza sound, `audio-masters/HAMSA.m4a` → `/audio/sounds/hamsa.mp3`, by the same speaker, for example the catch in *su’aal*. Add it to the inventory as a 32nd sound only after the teacher approves.
2. **Parser:** map both ’ and ' between letters to the sound `’` (it already recognises both and never treats them as a word break). Until the recording exists and is approved, it **keeps reporting** "glottal-stop, unsupported". It must never drop the mark or play silence in its place.
3. **Sound out:** play ’ as its own tile with its own recording and highlight, e.g. s · u · **’** · aa · l.
4. **Blend:** no overlap into or out of the ’. The previous vowel fades out quickly (~15 ms), there is a short, deliberate stop, then the next vowel starts cleanly. The stop is part of the sound, not a missing sound. Listen: `listening/audio/glottal-proposal/{su-aal,go-aan,da}-{sound-out,blend}.mp3`. These use a hard stop with a fast fade, because no hamza recording exists yet.
5. **Tests to add with it:** all 7 words become readable, with the ’ tile present in both modes; the ’ is never a pause or break; the status stays "unsupported" while the recording is unapproved.

## 7a. Glottal stop: built as a "hard stop" on 2026-12-05 (teacher check needed)

The owner chose the hard stop **with no new recording** (option 4 above, without the hamza clip from option 1). What the app does now:

- **Parser:** ’ or ' written right after a letter becomes its own step, e.g. su’aal → s · u · **’** · aa · l, and da’ → d · a · **’**. An apostrophe that does not follow a letter is treated as a quote mark.
- **Tile:** the ’ has its own tile with a square mark and no dot. Tapping it plays nothing and shows: *"Calaamaddan ’ waa hakad (hamsa): codku halkan wuu istaagaa…"*
- **Blend:** the sound before ’ ends with a sharp 12 ms fade. The voice then stops for 90 ms, nothing overlaps, and the next sound starts fresh.
- **Sound out:** the ’ tile lights for a 0.3 s silent beat between the other sounds.
- Every glottal-stop word on the site can now be read, e.g. Su’aal, su’aalaha, da’, go’aansadeen, la’aan, lo’.

**Teacher:** listen to a few of these words in Blend (su’aal, go’aan, da’). Does the stop sound right for a child? Should it be longer or shorter? The two timings are `GLOTTAL_STOP_BLEND` and `GLOTTAL_STOP_SOUND_OUT` in `src/phonics/engine.ts`. Changing them is a one-number edit that touches no recording. A real hamza recording can still be added later.

## 7b. Words that still can't be sounded out (2026-12-05)

Every Somali word in the lessons and books can now be tapped and sounded out. The exceptions:

- **Numbers** (1943, 12-kii, 3–5, …): tapping one shows *"Tani waa tiro"* and no letter tiles.
- **English words written inside Somali text:** *people* (Stage 1 grammar example), *Prince* (Prince Claus, Hadraawi passage, Stage 6), *Plural / Plural-ku* (Stage 4 grammar). These contain "p", so they show the honest "can't be sounded out, ask the teacher" card. The lesson text has not been changed.
- **English glosses** such as "Haa = yes", "(I go)" or “how much?” are detected and left as plain, untappable text. That way English is never sounded out with Somali letter sounds.
  - Two glosses are not detected, so they stay tappable: the Stage 2 prompt "…erayga u dhisto: **cat**." (the tiles build *bisad*), and the Stage 4 review line "-kayga **my**, -kaaga **your**, -kiisa **his**, -keeda **her**."
  - Suggested content fix for the owner: write the Stage 2 prompt as "…: bisad (cat)".
- Assessments and listening quizzes have no tap-to-sound-out, because it would give away answers. The Hadraawi section is unchanged.

## 8. Long vowels in both modes

Measured on clips rendered exactly as the app plays them. Voiced length in milliseconds; formants F1/F2 in Hz.

| Vowel | Sound out | Blend | F1/F2 | Short partner (alone) |
|---|---|---|---|---|
| aa | 320 + 130* | 440 | 610/2250 | a: **no vowel** (see 4) |
| ee | 570 | 570 | 450/1960 | e: 80 ms |
| ii | 550 | 550 | 295/2010 | i: 80 ms |
| oo | 490 | 490 | 480/913 | o: 70 ms |
| uu | 450 | 450 | 310/700 | u: 110 ms |

\* In Sound out, aa measured as two voiced stretches with a small dip between them; in Blend it measured as one 440 ms stretch. Both are far longer than any short vowel.

**In real words**, the long vowel stays 3–5× longer than the short one in both modes. Short vowel / long vowel, voiced ms in the recorded words: bar 60 / baar 310 · bur 60 / buur 270 · bog 120 / boog 380 · dhig 100 / dhiig 470. In the sound-out and blend renders: buur 450, boog 490, dhiig 550/540 ms, while bur and bar have only ~100 ms of voicing. In bog and dhig the vowel was too short to register at all.

**Result:** all 5 long vowels are clearly distinguishable from the short ones in both modes. Blend never shortens a vowel; it only joins it.

**Teacher check:** short **u** is voiced but measures more open than uu (F1 ≈ 634 Hz vs 315 Hz), closer to an "o/a" colour. This may be a measuring artefact on a 110 ms sound. Listen: `vowels/u-then-uu.mp3`.

## 9. The 5 levels, from the child's view

Tested with the real unit 6 lesson ("Aan isku akhrino") at phone size (360×740), tapping like a child. The ladder is pages 14–19 of 20. The last button reads "Dhammee 🎉".

| Level | Word | What the child sees and hears | Result |
|---|---|---|---|
| 1 · Dhawaaqyada | dhar | Three big tiles. Each tap plays one sound and lights its tile. Fast repeated taps never overlap (max 1 sound at a time). | ✅ |
| 2 · Isku-darka yaryar | caano | Two chunk buttons, "caa" and "no". Each lights its own letters (c+aa, n+o) and plays them joined. | ✅ |
| 3 · Dhawaaq dhawaaq | bisad | "Dhawaaq kasta" plus a pace choice. b-i-s-a-d plays one at a time, each tile lit as it sounds. | ✅ |
| 4 · Isku dar | moos | "Isku dar" joins m-oo-s with the tiles following along. Stop silences at once and clears the highlight. "Erayga" plays the recorded word. Fits the screen (scale 0.97). | ✅ |
| 5 · Keligaa akhri | libaax, shukumaan | Word only, no tiles. "Eeg oo dhagayso" reveals l·i·b·aa·x / sh·u·k·u·m·aa·n and plays them. "Haa" → "Waa fiican tahay!", "Weli" → "Waa caadi. Mar kale dhawaaq dhawaaq u akhri." | ✅ |

No page scrolling, no inner scroll boxes and no console errors on any page.

**Observations for the owner:**
* **"Weli" ("not yet")** is saved as a not-yet attempt. These reading steps are `objective: false`, so **they never count towards mastery** and an honest "not yet" can't lower a child's score. This is working as designed. If you'd rather "Weli" saved nothing at all, that's a small change; just say so.
* At **level 1 *dhar*** the "a" tile carried the faulty "a" (see 4). It now plays the new "a". *caano* (level 2) has "aa" and was never affected; an earlier version of this report wrongly said it was.
* The "Erayga" button works for capitalised words too: the file name is lowercased.

## 10. Regression checks (after removing all temporary QA files)

| Check | Result |
|---|---|
| `npm test` (vitest) | **211 / 211 passed** (20 files; 210 before, plus the new short-"a" test) |
| `tsc -b` | 0 errors |
| `npm run lint` (eslint) | clean |
| `npm run build` | OK. Only the existing "chunk larger than 500 kB" size warning. |
| Protected files vs `main` (`StoryScene.tsx`, `hadraawi.ts`, `progress.ts`, `books/progress.ts`, `audio-masters/`, `supabase/`) | unchanged |
| `src/curriculum/progress.ts` | unchanged in this QA phase and in the engine commit. The only difference from `main` comes from the earlier accepted school commit `a70b455`: unit lessons that now have their own practice use normal mastery. **No stored progress is changed or reset.** |
| Secret scan of `src/` and `dist/` | no service keys or secrets |
| New dependencies or migrations | none |

---

## Decisions needed

**From the owner:**
1. ~~Approve re-recording "a"~~ **Done 2026-12-05:** you chose the ElevenLabs "a". Later, optionally, record "a" in the same voice as the other sounds.
2. Run, or ask someone to run, the **Android phone test** on the PR preview.
3. Approve the merge of PR #10 once you're satisfied. **I won't merge until you say so.**

**From a Somali teacher:**
1. Listen to all 31 sounds and fill in `approved_for_teaching`. Priority: **a** (new AI voice: is it a good Somali "a", and is the voice change in Blend acceptable?), then **u, dh, c, q**.
2. dh, c, q in Blend: keep the current cut, or use the "proposed" later cut?
3. Short **u**: a good Somali short u, or re-record?
4. Long/short pairs: can a child clearly hear bar/baar, bur/buur, bog/boog, dhig/dhiig?

**From a Somali language reviewer:**
1. The glottal-stop words: answer the questions in `glottal-stop-review.csv`, choose ’ or ', and confirm the new hard-stop rendering (section 7a), or ask for a real hamza recording.

## Files added in this QA phase
* `teacher-review/QA_FINAL_REPORT.md`: this report
* `teacher-review/android-device-test.md`: physical phone checklist
* `teacher-review/glottal-stop-review.csv`: glottal-stop reviewer sheet
* `teacher-review/listening/README.md`: how to listen, plus instructions for recording "a" in the same voice later
* `audio-candidates/`: the ElevenLabs "Anas" split (107 clips), the "Salma" short-"a" candidates and comparisons, and the replaced old `a.mp3`
* `teacher-review/listening/listening-sheet.csv`: 31-sound teacher sheet
* `teacher-review/listening/audio/`: 76 MP3 listening clips (1.1 MB), rendered from the approved recordings. Review material only, not used by the app.
