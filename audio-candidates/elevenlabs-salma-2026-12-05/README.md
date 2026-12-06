# Short "a" candidates from the ElevenLabs "Salma" recording (2026-12-05)

**Source:** `ElevenLabs_2026-12-05T15_38_51_Salma - Calm_pvc_s50_sim75_v4.mp3` (repo root, untouched). Uploaded by the owner on 2026-12-05 as "short a". 20.9 s, mono.

The file is an AI voice reading a small table aloud: "Letter | Sound (IPA) | Plain description | Example | a | a | as English a | Aff (book) | a | aa | a as in "father"; short is closer to "cat" — af (mouth) / maalin". Only the **7 lone "a"s** are useful as a Somali sound. The rest is English table text, so it wasn't split.

## `short-a/a-1.mp3` … `a-7.mp3`

The 7 lone "a"s, at 5.79, 6.60, 8.21, **11.64**, 12.36, 17.19 and 19.64 s. Each is trimmed, high-passed and set to the same level. All 7 measure the same open vowel (F1 ≈ 640–690 Hz, F2 ≈ 1270–1320 Hz): about 100 ms of clear voice, then a natural creaky fade.

**`a-4` (11.64 s) is the one in the app.** It has the cleanest start and a short tail. On 2026-12-05 the owner chose "Use it now". `scripts/process-phonics-audio.py` builds `public/audio/sounds/a.mp3` from this stretch of the source (`SOURCE_OVERRIDES`).

## `compare/`

Quick previews made **before** the switch: `af`, `bar`, `dhar` and `faras` in Sound out and Blend, with the **old** "a" (no vowel) and the **new** "a". For the exact app timing, use `teacher-review/listening/audio/`, which was re-rendered with the new "a".

## Things to know

* This is a **synthetic voice**, and a different one from the owner's 30 other sounds. It is about 150 Hz against about 100 Hz (roughly 7 semitones higher), so blended words change voice at the "a". The owner accepted this for now.
* A Somali teacher should still listen. See `teacher-review/listening/listening-sheet.csv`, row "a".
* The old `a.mp3` is kept in `../replaced/a-2026-12-02-owner-recording.mp3`.
