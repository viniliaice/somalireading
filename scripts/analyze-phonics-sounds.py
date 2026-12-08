#!/usr/bin/env python3
"""
Measure the 31 recorded phonics sounds in public/audio/sounds and write
src/phonics/sound-analysis.json, which the sound-out engine uses for:

  * loudness matching: a per-sound gain so quiet and loud recordings blend evenly
    (the gain is capped at +/-6 dB and never pushes the peak above -1 dBFS), and
  * a report of silence, clipping and a possible added vowel ("b" said as "ba"),
    so a teacher knows which sounds may need re-recording.

The recordings themselves are NOT modified. Analysis only.

Requires ffmpeg (imageio-ffmpeg) and numpy:
    python3 -m venv /tmp/venv && /tmp/venv/bin/pip install imageio-ffmpeg numpy
    /tmp/venv/bin/python scripts/analyze-phonics-sounds.py
"""
import json
import subprocess
from pathlib import Path

import imageio_ffmpeg
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SOUNDS = ROOT / "public" / "audio" / "sounds"
OUT = ROOT / "src" / "phonics" / "sound-analysis.json"
RATE = 22050
FRAME = 0.01  # 10 ms analysis frames

VOWELS = ["a", "e", "i", "o", "u"]
LONG_VOWELS = ["aa", "ee", "ii", "oo", "uu"]
CONSONANTS = ["b", "t", "j", "x", "kh", "d", "r", "s", "sh", "dh", "c", "g", "f", "q", "k", "l", "m", "n", "w", "h", "y"]
# Sounds that cannot be held: if the recording has a long vowel-like stretch after the
# burst, the speaker probably added a vowel ("b" -> "ba").
STOPS = {"b", "t", "d", "dh", "g", "k", "q", "j", "c"}
FRICATIVES = {"s", "sh", "f", "h", "x", "kh"}
# Voiced consonants (m, n, l, r, w, y) are as periodic as a vowel, so the zero-crossing test cannot
# see where an added vowel starts. There the vowel onset is where most of the energy moves into the
# 500-2500 Hz band (the open vowel's formants) and stays there.
SONORANTS = {"m", "n", "l", "r", "w", "y"}

TARGET_RMS_DB = -20.0
MAX_GAIN_DB = 6.0
PEAK_CEILING_DB = -1.0


def decode(path: Path) -> np.ndarray:
    cmd = [imageio_ffmpeg.get_ffmpeg_exe(), "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"]
    raw = subprocess.run(cmd, check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


def db(x: float) -> float:
    return float(20 * np.log10(max(x, 1e-9)))


def analyse(g: str) -> dict:
    x = decode(SOUNDS / f"{g}.mp3")
    n = int(RATE * FRAME)
    frames = x[: len(x) // n * n].reshape(-1, n)
    rms = np.sqrt((frames ** 2).mean(axis=1) + 1e-12)
    zcr = (np.abs(np.diff(np.sign(frames), axis=1)) > 0).mean(axis=1)
    peak = float(np.abs(x).max())
    loud = rms.max()
    active = rms > loud * 10 ** (-40 / 20)  # within 40 dB of the loudest frame
    idx = np.flatnonzero(active)
    first, last = (int(idx[0]), int(idx[-1])) if len(idx) else (0, len(rms) - 1)
    act = frames[first : last + 1].ravel()
    act_rms = float(np.sqrt((act ** 2).mean())) if len(act) else 0.0
    # Vowel-like frames: loud (within 15 dB of max) and low zero-crossing rate (voiced, periodic).
    vowel_like = (rms > loud * 10 ** (-15 / 20)) & (zcr < 0.12)
    longest = run = 0
    vowel_start = None  # first frame of the longest vowel-like stretch
    for i, v in enumerate(vowel_like[first : last + 1]):
        run = run + 1 if v else 0
        if run > longest:
            longest = run
            vowel_start = first + i - run + 1
    gain = TARGET_RMS_DB - db(act_rms)
    gain = max(-MAX_GAIN_DB, min(MAX_GAIN_DB, gain))
    gain = min(gain, PEAK_CEILING_DB - db(peak))
    notes = []
    clipped = int((np.abs(x) >= 0.999).sum())
    if clipped:
        notes.append(f"{clipped} clipped samples")
    vowel_ms = longest * FRAME * 1000
    # Blend mode only: where to stop a consonant that carries an added vowel, so "b + a + d"
    # does not become "ba-a-da". Keeps the consonant and the start of its transition
    # (60 ms for stops, 30 ms for held sounds); never leaves less than 80 ms.
    blend_end = None
    if g in SONORANTS:
        spec = np.abs(np.fft.rfft(frames * np.hanning(n), axis=1)) ** 2
        freqs = np.fft.rfftfreq(n, 1 / RATE)
        share = spec[:, (freqs > 500) & (freqs < 2500)].sum(axis=1) / (spec.sum(axis=1) + 1e-12)
        vocalic = (share > 10 ** (-6 / 10)) & (rms > loud * 10 ** (-15 / 20))
        onset = next((i for i in range(first, last - 1) if vocalic[i:i + 3].all()), None)
        if onset is not None and (last - onset + 1) * FRAME >= 0.1:
            end = onset * FRAME + 0.03
            if end - first * FRAME >= 0.08 and end < (last + 1) * FRAME - 0.04:
                blend_end = round(end * 1000)
                notes.append(f"added vowel from ~{onset * FRAME * 1000:.0f} ms (voiced consonant); blend stops at {blend_end} ms")
    if (g in STOPS or g in FRICATIVES) and vowel_ms >= 100 and vowel_start is not None:
        keep = 0.06 if g in STOPS else 0.03
        end = vowel_start * FRAME + keep
        if end - first * FRAME >= 0.08 and end < (last + 1) * FRAME - 0.04:
            blend_end = round(end * 1000)
            notes.append(f"possible added vowel (~{vowel_ms:.0f} ms vowel-like sound after the consonant); blend stops at {blend_end} ms")
    if g in VOWELS and vowel_ms < 100:
        notes.append("hardly any clear vowel sound detected — please listen and consider re-recording")
    if g in FRICATIVES and (last - first + 1) * FRAME < 0.12:
        notes.append("very short for a held sound")
    return {
        "grapheme": g,
        "kind": "vowel" if g in VOWELS else "long-vowel" if g in LONG_VOWELS else "consonant",
        "durationMs": round(len(x) / RATE * 1000),
        "leadSilenceMs": round(first * FRAME * 1000),
        "tailSilenceMs": round((len(rms) - 1 - last) * FRAME * 1000),
        "activeMs": round((last - first + 1) * FRAME * 1000),
        "peakDb": round(db(peak), 1),
        "rmsDb": round(db(act_rms), 1),
        "clippedSamples": clipped,
        "vowelLikeMs": round(vowel_ms),
        "gainDb": round(gain, 1),
        "vowelStartMs": None if vowel_start is None else round(vowel_start * FRAME * 1000),
        "blendEndMs": blend_end,
        "notes": notes,
    }


def main() -> None:
    inventory = VOWELS + CONSONANTS + LONG_VOWELS
    missing = [g for g in inventory if not (SOUNDS / f"{g}.mp3").exists()]
    if missing:
        raise SystemExit(f"Missing sound files: {missing}")
    rows = [analyse(g) for g in inventory]
    # Long vowels should be clearly longer than their short vowel.
    by = {r["grapheme"]: r for r in rows}
    for short in VOWELS:
        lr, sr = by[short * 2], by[short]
        if lr["activeMs"] < sr["activeMs"] * 1.2:
            lr["notes"].append(f"not clearly longer than '{short}' ({lr['activeMs']} ms vs {sr['activeMs']} ms)")
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({"generatedBy": "scripts/analyze-phonics-sounds.py", "targetRmsDb": TARGET_RMS_DB, "sounds": rows}, indent=1, ensure_ascii=False) + "\n")
    w = max(len(r["grapheme"]) for r in rows)
    for r in rows:
        print(f"{r['grapheme']:<{w}} {r['durationMs']:>5}ms active {r['activeMs']:>4}ms lead {r['leadSilenceMs']:>3} tail {r['tailSilenceMs']:>3} "
              f"peak {r['peakDb']:>5} rms {r['rmsDb']:>6} vowel {r['vowelLikeMs']:>4}ms gain {r['gainDb']:>+5} blendEnd {r['blendEndMs']}  {'; '.join(r['notes'])}")
    print(f"Wrote {OUT.relative_to(ROOT)} ({len(rows)} sounds)")


if __name__ == "__main__":
    main()
