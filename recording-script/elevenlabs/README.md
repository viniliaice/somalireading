# ElevenLabs script for the 356 words (try 2)

**Why there's a second try.** The first file (`ElevenLabs_2026-12-05T22_12_03__s50_sim75_v4 (2).mp3`, 21 min) can't be split safely:
- It also reads the instructions aloud, and probably the notes as well.
- ElevenLabs ignored the pauses: every gap is about 0.5 s and the 5-second group gaps are missing.

I didn't use it. Guessing where each word starts could attach the wrong word to a clip.

## What to do

1. Use the same voice and settings as before.
2. Choose a model that supports pause tags, e.g. **Eleven Multilingual v2**. (If you only have v3, tell me first: v3 ignores `<break>` tags.)
3. Paste **one part at a time**, generate, download:

| File to paste | Generate and name it | Words |
|---|---|---|
| `part-1.txt` | `words-part-1.mp3` | 1–90 |
| `part-2.txt` | `words-part-2.mp3` | 91–180 |
| `part-3.txt` | `words-part-3.mp3` | 181–270 |
| `part-4.txt` | `words-part-4.mp3` | 271–356 |

4. Upload the 4 files the same way as before (commit them to the repo).

Each part holds only the Somali words: no numbers, headings or instructions. There's a 1.5 s pause after each word and a 3 s pause after every group of 10.

When the files arrive, I'll check that every group has exactly 10 clips, then split them. Any group that doesn't come out at 10 gets listed for you, never guessed. Numbering matches `../words-to-record.csv`.
