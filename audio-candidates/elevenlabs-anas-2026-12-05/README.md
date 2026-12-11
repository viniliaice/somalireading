# ElevenLabs recording, split into separate clips (candidates, not used by the app)

**Source:** `ElevenLabs_2026-12-05T15_26_13_Anas - Calm, Attractive and Clear_pvc_s50_sim75_v4.mp3` (repo root, untouched). Uploaded by the owner on 2026-12-05. 83.5 s, mono, 44.1 kHz.
**Made by:** `python3 scripts/split-elevenlabs-recording.py`. Re-running it rebuilds the clips and `manifest.csv` exactly, and keeps this README.

## Status

* This is an **AI-generated voice** (ElevenLabs professional voice clone "Anas"). It is not a person reading. Its speaker, licence and consent are therefore different from the 65 approved recordings in `public/audio/` (the owner's voice, Somaliland Somali, approved 2026-12-02).
* **Update 2026-12-07: most of these clips are now in the app.** The owner listened to all 107 on `review/letters.html`. The owner kept their own recordings for **c** ("Ca" sounds like "qaa"; c is ع /ʕ/) and **dh** ("Dha", "dhaqan" and "dhul" sound like English "tha"), and rejected the glottal-stop words la'aan and ma'ahan (heard as "lacaan"; it should be "maa han"). Everything else was OK'd, so the app's sounds b d f g h j k kh l m n r s sh t w x y q, the long vowels aa ee ii oo uu (second take) and the words hooyo, yaxaas, qalin, eray and orod now come from this file (`SOURCE_OVERRIDES` in `scripts/process-phonics-audio.py`, audit record `anasRecording` in `src/audio.ts`). The owner's replaced files are in `../replaced/`.
* **Processing:** cut at the pauses only, with a 10 ms fade in and 30 ms fade out. No noise reduction, no level change, no speed change.

## What is here (107 clips, `manifest.csv` has the exact start and end of each in the source)

| Folder | Clips |
|---|---|
| `b c d dh f g h j k l m n r s sh t w x y q` | the syllable (e.g. `ba.mp3`) plus two words for each letter (e.g. `buug.mp3`, `beer.mp3`) |
| `kh` | `kha.mp3`, `khariidad.mp3` (only one word was recorded) |
| `hamza` | `a-a.mp3` (A'a), `la-aan.mp3`, `ma-ahan.mp3`: the glottal stop ’ |
| `aa ee ii oo uu` | the long vowel twice (`aa.mp3`, `aa-2.mp3`) plus a short/long example pair (`dal`/`daal`, `eray`/`geed`, `il`/`miis`, `orod`/`roob`, `ul`/`buug`) |
| `long-vowel-drill` | aa ee ii oo uu, three times each (`aa.mp3`, `aa-2.mp3`, `aa-3.mp3`…) |
| `double-consonants` | walaal, sannad, ballan, haddii, kalluun, soddon |
| `sentence` | `suuqu-wuu-furmaa.mp3`: "Suuqu wuu furmaa ka hor inta aan macaamiishu imaanin." |

Words that appear twice in the recording (buug, roob, miis, dal, soddon) are saved in both folders.

## How the split was checked

* The script requires exactly 107 items in the order of the script, and stops with an error otherwise.
* Three pairs were said with almost no pause (shan|shimbir, wiil|webi, la'aan|ma'ahan). Each was split at its quietest point, and the cut was checked on a spectrogram.
* Word-final stops are released after a short silence: the **g** of tog, lug, lacag; the **b** of cusub, hilib, koob, roob, buug; the **d** of orod, jid. These releases are kept with their word.
* After every clip, no sound louder than 45 dB below the loudest speech is left out.

## Notes for using these in the app

* **There is no isolated short vowel** (a, e, i, o, u on their own). So this recording didn't fix the faulty short "a" found in QA. That was fixed separately on 2026-12-05 with the owner's "Salma" upload (see `../elevenlabs-salma-2026-12-05/`).
* The consonants are said as **syllables with "a"** (Ba, Ca, Dha…). The app's current consonant sounds also carry a small helper vowel, so these could be compared one-to-one by a teacher.
* `hamza/` gives real audio for the glottal stop, which the QA glottal-stop proposal needs. The Somali reviewer should still answer `teacher-review/glottal-stop-review.csv` first.
* `double-consonants/` is useful for teaching that a doubled letter (nn, ll, dd) is held longer, and is never merged into one.
* The app already has its own approved recordings of hooyo, yaxaas, qalin, eray and orod. The others are new words.
