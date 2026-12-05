# Final QA report: Somali sound-out engine (PR #10)

**Branch:** `arena/37b72799-somalireading` · **Engine commit tested:** `664f975` · **Date:** 2026-12-02
**Status: NOT merged. Waiting for the owner's approval.** One blocking audio issue (the "a" recording) and several teacher decisions remain.

No original recording, Hadraawi, the 3D lamp, saved progress, unrelated lessons or the site design was changed in this QA phase. This phase only **adds** review documents and listening clips under `teacher-review/`.

---

## Summary

| # | QA item | Result |
|---|---|---|
| 1 | Vercel preview from `664f975` | ✅ Built and **READY**, clean build log. ⚠️ Protected by Vercel login, so I couldn't open it. The same code was tested locally (see 9 and 10). |
| 2 | Physical Android phone, Chrome | ⏳ **Needs a person.** No physical device is available to me. Headless Chromium at Android size passed. Script: `android-device-test.md`. |
| 3 | Somali teacher review, 31 recordings | ⏳ **Pack ready:** `listening/listening-sheet.csv` plus 76 clips. 31/31 technically load; **0/31 approved for teaching yet**. |
| 4 | Short "a" and long "aa" | ❌ **"a" is faulty: no vowel in the recording.** Re-record (needs approval). "aa" is clean. |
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

## 4. Short "a" and long "aa": blocking issue

* **Finding:** `public/audio/sounds/a.mp3` **and the master `audio-masters/A.m4a`** contain no voiced vowel. There are only short broadband bursts (breath or clicks) at about 0.22, 0.33, 0.42 and 0.78 s, with no harmonics. The pitch tracker finds 0 voiced frames. The automatic analysis had already flagged it (`vowelLikeMs` 50).
* **Why it matters:** short "a" is the most common vowel. **507 of the 744 readable words** contain it, including the unit 6 words *dhar* and *caano*. Wherever "a" appears, Sound out and Blend play a noise instead of a vowel. The recorded whole words (the "Erayga" button) are fine, because each has its own recording.
* **"aa" is good:** a clean, steady vowel of about 470–550 ms (F1 ≈ 600 Hz, F2 ≈ 2250 Hz).
* **Recommended correction (needs owner approval):** re-record "a". Instructions are in `listening/README.md`: same speaker and set-up, a voiced "a" of about 0.25–0.35 s, keep the old file, then re-run the two scripts.
* The comparison clip `listening/audio/candidates/a-cut-from-word-af.mp3` is a short "a" cut from the recorded word *af*. It is **not used** and isn't a recommended replacement. It only shows what a voiced "a" from this speaker sounds like.
* **Interim options for the owner:** (a) merge as is and accept the faulty "a" until it is re-recorded; or (b) re-record first, then merge. **I recommend (b).** I haven't marked "a" unapproved in code: you approved it, and changing that would block 507 words.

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
* At **level 1 *dhar*** and **level 2 *caano***, the "a" tile and the "caa" chunk carry the faulty "a" (see 4). The child hears a noise where the vowel should be. This is the most visible effect of the issue.
* The "Erayga" button works for capitalised words too: the file name is lowercased.

## 10. Regression checks (after removing all temporary QA files)

| Check | Result |
|---|---|
| `npm test` (vitest) | **210 / 210 passed** (20 files) |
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
1. Approve re-recording **"a"** (recommended before merge), or accept merging with the faulty "a" for now.
2. Run, or ask someone to run, the **Android phone test** on the PR preview.
3. Approve the merge of PR #10 once you're satisfied. **I won't merge until you say so.**

**From a Somali teacher:**
1. Listen to all 31 sounds and fill in `approved_for_teaching`. Priority: **a, u, dh, c, q**.
2. dh, c, q in Blend: keep the current cut, or use the "proposed" later cut?
3. Short **u**: a good Somali short u, or re-record?
4. Long/short pairs: can a child clearly hear bar/baar, bur/buur, bog/boog, dhig/dhiig?

**From a Somali language reviewer:**
1. The 7 glottal-stop words: answer the questions in `glottal-stop-review.csv`, choose ’ or ', and decide whether hamza gets its own sound card and recording.

## Files added in this QA phase
* `teacher-review/QA_FINAL_REPORT.md`: this report
* `teacher-review/android-device-test.md`: physical phone checklist
* `teacher-review/glottal-stop-review.csv`: glottal-stop reviewer sheet
* `teacher-review/listening/README.md`: how to listen, plus "a" re-recording instructions
* `teacher-review/listening/listening-sheet.csv`: 31-sound teacher sheet
* `teacher-review/listening/audio/`: 76 MP3 listening clips (1.1 MB), rendered from the approved recordings. Review material only, not used by the app.
