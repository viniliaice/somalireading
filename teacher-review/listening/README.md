# Listening pack for the Somali teacher review

This folder lets a Somali teacher check every sound **exactly as the app plays it**, without signing in or using a phone.

Two things are kept separate everywhere:

* **Technically loads**: the file exists, decodes, isn't clipped and is wired into the app. All **31 of 31** pass.
* **Approved for teaching**: a Somali teacher has listened and agrees a child can learn from it. **0 of 31 so far.** The teacher fills in the `approved_for_teaching` column in `listening-sheet.csv`.

The project owner approved all 65 recordings on 2026-12-02. This review is a second, independent check by a teacher.

## What to open

| File | What it is |
|---|---|
| `listening-sheet.csv` | One row per sound (31). QA status, what was found, which clip to play, and blank columns for the teacher. |
| `../glottal-stop-review.csv` | The 7 words with ’ (glottal stop) that the app cannot read yet. Questions for a Somali language reviewer. |
| `audio/words/<word>-sound-out.mp3` | The word read **one sound at a time**, as the app plays it ("Dhawaaq kasta"). |
| `audio/words/<word>-blend.mp3` | The same word **blended**, as the app plays it ("Isku dar"). Blended sounds are not natural speech, but each sound must still be recognisable. |
| `audio/consonants/<x>-blend-now.mp3` | Each of the 12 consonants that Blend shortens, played twice: the full recording, then the shortened Blend version. |
| `audio/consonants/{b,t,dh,c}-blend-proposed.mp3` | Alternative cut points, **for comparison only**. They aren't used in the app. |
| `audio/vowels/<v>-then-<vv>.mp3` | Short vowel, a pause, then the long vowel. The pair must sound clearly different in length. |
| `audio/vowels/long-vowels-{sound-out,blend}.mp3` | aa ee ii oo uu in a row, in each mode. |
| `audio/glottal-proposal/*.mp3` | **Proposal only, not in the app.** How su’aal, go’aan and da’ could sound with a hard stop at the ’. |
| `audio/candidates/a-cut-from-word-af.mp3` | A short "a" cut from the recorded word *af*, **for comparison only**. It isn't used in the app and doesn't replace a proper recording. |

The clips were rendered offline with the same timing, fades and overlap as the app's Web Audio engine (`src/blend.ts`, `src/phonics/engine.ts`) at the default pace. Words included: caano khudaar shukumaan dhar doon hooyo yaxaas tufaax libaax moos rooti bisad eray ilig ubax, plus the length pairs bar/baar, bur/buur, bog/boog, dhig/dhiig.

## Priority listening (about 10 minutes)

1. **a**: `vowels/a-then-aa.mp3`, `words/dhar-sound-out.mp3`, `words/bar-sound-out.mp3`. QA found **no vowel** in this recording. Do you hear an "a"?
2. **u**: `vowels/u-then-uu.mp3`, `words/bur-sound-out.mp3`. Is it a good Somali short u?
3. **dh, c, q** in Blend: `consonants/dh-blend-now.mp3`, `c-blend-now.mp3`, `q-blend-now.mp3`, `words/dhar-blend.mp3`, `words/caano-blend.mp3`. Is the consonant still clear after shortening?
4. **Length pairs**: `words/bar-* / baar-*`, `bur-* / buur-*`, `bog-* / boog-*`, `dhig-* / dhiig-*`. Can a child hear short versus long?
5. **Glottal stop**: `glottal-proposal/*` together with `../glottal-stop-review.csv`.

## How to re-record "a" (needs the owner's approval)

The current `audio-masters/A.m4a` contains no voiced vowel, only breath and clicks. If the teacher agrees:

1. Use the **same speaker, room, phone and distance** as the other 64 recordings.
2. Say a **short, clear, voiced Somali "a"** (as in *dhar*, *bar*), held for about **0.25–0.35 seconds**. Don't whisper it. Avoid "ah-h" breath at the end and any added consonant.
3. Record three takes with a one-second silence between them, and save the best take as `audio-masters/A.m4a`. **Keep the old file**: rename it `A-old.m4a` and leave it out of the app.
4. Run `python scripts/process-phonics-audio.py`, then `python scripts/analyze-phonics-sounds.py`. Check that `sound-analysis.json` shows `vowelLikeMs` for "a" well above 100 (it is 50 now).
5. Listen in the app (unit 6, *dhar* and *caano*), then mark it approved in the sheet.

Until this is done, **507 of the 744 readable words** contain short "a" and will play the faulty recording in that slot.
