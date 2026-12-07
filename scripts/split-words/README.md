# Splitting the one-file ElevenLabs word recording

How `ElevenLabs_2026-12-05T22_12_03__s50_sim75_v4 (2).mp3` (repo root, 21 min) was cut into the 356 word clips. Results: `recording-script/elevenlabs/cuts.csv`. Listening page: `review/words.html`.

**What the AI voice did.** It read the whole of `words-to-record.md`: the English instructions, the group headings, and the list numbers in Somali ("kow iyo labaatan …"). It paused only after the number ("21." ends a sentence), not after the word. So almost every stretch of speech is *word + next number* ("Maya lix iyo labaatan"). It ignored the pause instructions. Headings 1–3 included "(5 seconds of quiet after this group)"; later headings did not.

**Pipeline** (Python 3, `pip install numpy scipy soundfile imageio-ffmpeg pocketsphinx`; run each step inside a work folder):

1. Decode the mp3 to `full.raw` (16 kHz mono s16le) and `full44.wav` (44.1 kHz) with the imageio-ffmpeg binary. `energy.py` → `db.npy`; `pieces.py` splits on ≥0.2 s of silence → `pieces.npy` (518 pieces).
2. `units.py` turns the script into the expected spoken sequence: number, word (split at `, ? … /`), heading. `dp.py` matches pieces to that sequence by dynamic programming. It uses the expected length of each piece (phone count ÷ speaking rate) and where pauses are likely. Run `classify.py 0 2` and `classify.py 1 2` (pocketsphinx picks the best of the nearby candidate texts for each piece) and then `dp.py` again with those votes.
3. `step_a.py`: forced alignment of every piece with its text. Somali spelling is mapped to US-English phones in `som.py`, which is crude but enough to place boundaries.
4. `step_b.py`: an independent check. Each aligned number is recognised among the 7 numbers around it. 345 of 356 matched; the 11 misses are all round numbers (30, 50, 100…) confused with the next one (31, 51, 101…). Each word is recognised among its 7 neighbours: 337 of 354 matched. The rest are similar-sounding words, flagged "similar word" on the review page.
5. `cut.py`: cuts each word. Where a word runs into the next number, the cut is placed at the closure of a stop (k, t, b…), at the start of a fricative (s, sh…), or at an energy dip. Each clip gets a 6 ms fade-in and a 25 ms fade-out and is peak-normalised to −1.5 dBFS (as for the phonics clips). It is exported as 112 kb/s mono mp3. For the three "X / Y" items, the spoken English "slash" was removed and the two words joined with a 0.18 s pause.

The clips are AI voice and stay `AWAITING_REVIEW` in `src/recordings/tts-words.ts` until the owner approves them.
