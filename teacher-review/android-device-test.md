# Physical Android phone test: sound-out engine (PR #10)

The headless Chromium test ran at an Android phone size (360×740, touch, autoplay only after a tap) and passed all 5 levels. That isn't the same as a real phone, and real phones differ in speakers, Bluetooth delay, battery saving and the silent switch. **A person needs to run this script once on a real Android phone in Chrome before merging.** It takes about 15 minutes.

## Before you start

* Use an Android phone with an up-to-date **Chrome**. Note the model, Android version and Chrome version below.
* Turn the media volume up. Test once with the **phone speaker** and once with **earphones** (Bluetooth if possible).
* Open the **Vercel preview for PR #10** (link in the PR, under "Vercel"). It is protected by Vercel login: sign in with an account on the project, or ask the owner to share a preview link. If that isn't possible, wait for the merge and test production, but then this test happens *after* merge.
* Sign in to the app with a **test account**, not a child's real account, so practice results don't change real progress.
* Open: Dugsi → Heerka 1 → unit 6 **"Aan isku akhrino"** (lesson `#/lesson/s1-legacy-6`). Swipe or tap "Next" to page 14 of 20, "Tallaabo 1".

Mark each row ✅ / ❌ and write what happened.

| # | Step | Expected | Speaker | Earphones |
|---|---|---|---|---|
| 1 | Whole lesson: move through all 20 pages | **No page scrolls** up or down; nothing is cut off; buttons are big enough for a child's finger | | |
| 2 | **Tallaabo 1 · dhar**: tap dh, then a, then r | Each tile plays its own sound and lights up. **Write down whether the "a" sounds like a vowel** (QA expects it doesn't) | | |
| 3 | Tap the tiles quickly, many times | Only one sound at a time; no echo or pile-up; no crash | | |
| 4 | **Tallaabo 2 · caano**: tap "caa", then "no" | "caa" lights c + aa; "no" lights n + o | | |
| 5 | **Tallaabo 3 · bisad**: press "Dhawaaq kasta" at each of the 3 paces | b-i-s-a-d one at a time, each tile lights as it plays; the slow pace is clearly slower | | |
| 6 | **Tallaabo 4 · moos**: press "Isku dar" | The sounds join smoothly; tiles light along with them; no click or gap at the joins | | |
| 7 | During step 6, press stop | Sound stops **immediately**; highlight clears | | |
| 8 | Press "Erayga" | The recorded word *moos* plays | | |
| 9 | **Tallaabo 5 · libaax / shukumaan**: before revealing | The word only, no tiles | | |
| 10 | Press "Eeg oo dhagayso", then "Isku dar" | Tiles l·i·b·aa·x / sh·u·k·u·m·aa·n appear and play | | |
| 11 | Press "Haa" on one word and "Weli" on the other | "Waa fiican tahay!" / "Waa caadi. Mar kale…". The lesson continues either way | | |
| 12 | Lock the screen during Blend, then unlock and press Blend again | Audio works again after unlocking (Chrome may pause audio when locked) | | |
| 13 | Switch to another app and come back, then press "Dhawaaq kasta" | Audio still plays | | |
| 14 | Turn on airplane mode after the lesson has loaded, then press the buttons | Already-heard sounds still play. If a sound fails, a **Somali message** appears, never silence with no explanation | | |
| 15 | Bluetooth earphones only: Blend *shukumaan* | Note any delay between the sound and the tile lighting up (a short delay is normal on Bluetooth) | | |
| 16 | Rotate the phone to landscape, then back | Layout still fits without scrolling | | |
| 17 | Other areas, a quick look: home page, Hadraawi, the 3D lamp, one quiz in another unit, progress page | Everything works as before and progress is still there | | |

**Device:** ____________ **Android:** ______ **Chrome:** ______ **Tester:** ____________ **Date:** ________

Please send the filled table, plus a screen recording if anything fails.
