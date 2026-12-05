#!/usr/bin/env python3
"""Convert Stage 1 phonics recordings into the MP3 files the app expects.

Input:  audio-masters/*.m4a  (original phone recordings, kept untouched), except the sounds listed
        in SOURCE_OVERRIDES (short "a" comes from an ElevenLabs file supplied on 2026-12-05)
Output: public/audio/sounds/<grapheme>.mp3  and  public/audio/words/<word>.mp3

Processing per clip (no noise reduction or other effects):
  * keep only the spoken part: find the loudest stretch of speech, then extend it outwards
    while the signal stays contiguous (so quiet fricative onsets like f, sh, h, kh survive),
    dropping stray clicks, breaths and room noise that are separated from the speech.
    Tight edges matter because sound clips are chained together when blending words.
  * 80 Hz high-pass to remove microphone pops and rumble (below the speaking voice)
  * 10 ms fade in / 40 ms fade out to avoid clicks at the cut points
  * peak-normalise to -1.5 dBFS so every clip plays at a similar level
  * encode mono 44.1 kHz MP3 (LAME VBR quality 2)

Requires ffmpeg. Set FFMPEG=/path/to/ffmpeg if it is not on PATH
(e.g. `pip install imageio-ffmpeg` provides a static binary).

Usage: python3 scripts/process-phonics-audio.py
"""
from __future__ import annotations

import array
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MASTERS = ROOT / "audio-masters"
SOUNDS_OUT = ROOT / "public" / "audio" / "sounds"
WORDS_OUT = ROOT / "public" / "audio" / "words"

# Must match src/curriculum.ts (letters + comparison pairs) and src/audio.ts (long vowels).
SOUNDS = ["a", "e", "i", "o", "u", "b", "t", "j", "x", "kh", "d", "r", "s", "sh", "dh",
          "c", "g", "f", "q", "k", "l", "m", "n", "w", "h", "y", "aa", "ee", "ii", "oo", "uu"]
WORDS = ["af", "eray", "ilig", "orod", "ubax", "bisad", "tufaax", "jalaato", "xanjo", "khudaar",
         "doon", "rooti", "subag", "shukumaan", "dhar", "caano", "geri", "faras", "qalin", "kabo",
         "libaax", "moos", "nal", "warqad", "hooyo", "yaxaas",
         "bur", "buur", "bar", "baar", "bog", "boog", "dhig", "dhiig"]

# Sounds whose source is not audio-masters/<NAME>.m4a: (file in the repo root, start s, end s).
# Short "a": the owner's A.m4a contains no voiced vowel (breath and clicks only, see
# teacher-review/QA_FINAL_REPORT.md). On 2026-12-05 the owner supplied an ElevenLabs recording and
# chose the 4th lone "a" in it (11.61-12.02 s). A.m4a itself is kept untouched.
SOURCE_OVERRIDES = {
    "a": ("ElevenLabs_2026-12-05T15_38_51_Salma - Calm_pvc_s50_sim75_v4.mp3", 11.61, 12.02),
}

TARGET_PEAK_DB = -1.5
FRAME_S = 0.01            # analysis frame (10 ms)
CORE_BELOW_PEAK_DB = 30   # frames within 30 dB of the clip peak count as speech
MERGE_GAP_S = {"sound": 0.15, "word": 0.20}  # stop closures inside words are shorter than this
LEAD_BELOW_PEAK_DB, LEAD_MAX_S = 45, 0.25     # extend start through quiet but contiguous onsets
TRAIL_BELOW_PEAK_DB, TRAIL_MAX_S = 40, 0.15   # extend end through the natural decay
PAD_LEAD_S, PAD_TRAIL_S = 0.02, 0.04


def ffmpeg_bin() -> str:
    exe = os.environ.get("FFMPEG") or shutil.which("ffmpeg")
    if not exe:
        try:
            import imageio_ffmpeg  # type: ignore
            exe = imageio_ffmpeg.get_ffmpeg_exe()
        except ImportError:
            sys.exit("ffmpeg not found. Install ffmpeg or `pip install imageio-ffmpeg`, or set FFMPEG.")
    return exe


FF = ffmpeg_bin()

def max_volume(src: Path, pre_filter: str) -> float:
    out = subprocess.run([FF, "-hide_banner", "-nostats", "-i", str(src), "-af", f"{pre_filter},volumedetect",
                          "-f", "null", "-"], capture_output=True, text=True).stderr
    m = re.search(r"max_volume: (-?[\d.]+) dB", out)
    if not m:
        raise RuntimeError(f"could not measure {src.name}:\n{out[-500:]}")
    return float(m.group(1))


def duration(path: Path) -> float:
    out = subprocess.run([FF, "-hide_banner", "-i", str(path)], capture_output=True, text=True).stderr
    h, mnt, s = re.search(r"Duration: (\d+):(\d+):([\d.]+)", out).groups()
    return int(h) * 3600 + int(mnt) * 60 + float(s)


def frame_levels(src: Path) -> list[float]:
    """RMS level (dBFS) of each 10 ms frame, analysed at 16 kHz mono.

    Rumble below 120 Hz is filtered out first so microphone pops (breath or handling thumps)
    are never mistaken for the loudest part of the speech."""
    raw = subprocess.run([FF, "-v", "error", "-i", str(src), "-af", "highpass=f=120,highpass=f=120",
                          "-ac", "1", "-ar", "16000", "-f", "s16le", "-"],
                         capture_output=True, check=True).stdout
    samples = array.array("h", raw)
    if sys.byteorder == "big":
        samples.byteswap()
    n = int(16000 * FRAME_S)
    levels = []
    for i in range(0, len(samples) - n + 1, n):
        rms = math.sqrt(sum(x * x for x in samples[i:i + n]) / n)
        levels.append(20 * math.log10(max(rms, 1) / 32768))
    return levels


def speech_bounds(levels: list[float], kind: str) -> tuple[float, float]:
    """Start/end (seconds) of the main spoken part of a clip."""
    peak = max(levels)
    peak_i = levels.index(peak)
    core = [lv > peak - CORE_BELOW_PEAK_DB for lv in levels]
    gap = round(MERGE_GAP_S[kind] / FRAME_S)
    start = end = peak_i
    # grow the core cluster around the peak, bridging short gaps
    while True:
        prev = next((i for i in range(start - 1, max(-1, start - 1 - gap), -1) if core[i]), None)
        if prev is None:
            break
        start = prev
    while True:
        nxt = next((i for i in range(end + 1, min(len(core), end + 1 + gap)) if core[i]), None)
        if nxt is None:
            break
        end = nxt
    lead_limit = max(0, start - round(LEAD_MAX_S / FRAME_S))
    while start > lead_limit and levels[start - 1] > peak - LEAD_BELOW_PEAK_DB:
        start -= 1
    trail_limit = min(len(levels) - 1, end + round(TRAIL_MAX_S / FRAME_S))
    while end < trail_limit and levels[end + 1] > peak - TRAIL_BELOW_PEAK_DB:
        end += 1
    t0 = max(0.0, start * FRAME_S - PAD_LEAD_S)
    t1 = min(len(levels) * FRAME_S, (end + 1) * FRAME_S + PAD_TRAIL_S)
    return t0, t1


def process(src: Path, dest: Path, kind: str, window: tuple[float, float] | None = None) -> tuple[float, float, float]:
    with tempfile.TemporaryDirectory() as tmp:
        if window:  # cut the chosen stretch out of a longer source first
            part = Path(tmp) / "window.wav"
            subprocess.run([FF, "-hide_banner", "-loglevel", "error", "-y", "-i", str(src), "-af",
                            f"atrim=start={window[0]:.3f}:end={window[1]:.3f},asetpts=PTS-STARTPTS",
                            "-ac", "1", "-c:a", "pcm_s16le", str(part)], check=True)
            src = part
        t0, t1 = speech_bounds(frame_levels(src), kind)
        before = duration(src)
        trimmed = Path(tmp) / "trimmed.wav"
        subprocess.run([FF, "-hide_banner", "-loglevel", "error", "-y", "-i", str(src),
                        "-af", f"atrim=start={t0:.3f}:end={t1:.3f},asetpts=PTS-STARTPTS,highpass=f=80",
                        "-ac", "1", "-c:a", "pcm_s16le", str(trimmed)], check=True)
        length = duration(trimmed)
        gain = TARGET_PEAK_DB - max_volume(trimmed, "anull")
        chain = (f"afade=t=in:d=0.01,afade=t=out:st={max(0.0, length - 0.04):.3f}:d=0.04,"
                 f"volume={gain:.2f}dB,aresample=44100")
        dest.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run([FF, "-hide_banner", "-loglevel", "error", "-y", "-i", str(trimmed), "-af", chain,
                        "-ac", "1", "-c:a", "libmp3lame", "-q:a", "2", "-map_metadata", "-1", str(dest)],
                       check=True)
    return before, duration(dest), gain


def main() -> None:
    masters = {p.stem.lower(): p for p in MASTERS.glob("*.m4a")}
    windows: dict[str, tuple[float, float]] = {}
    for name, (file, start, end) in SOURCE_OVERRIDES.items():
        if not (ROOT / file).exists():
            sys.exit(f"Missing source for {name}: {file}")
        masters[name], windows[name] = ROOT / file, (start, end)
    missing = [n for n in SOUNDS + WORDS if n not in masters]
    if missing:
        sys.exit(f"Missing master recordings: {', '.join(missing)}")
    extra = sorted(set(masters) - set(SOUNDS) - set(WORDS))
    if extra:
        print(f"Warning: ignoring unrecognised masters: {', '.join(extra)}")
    for name in SOUNDS + WORDS:
        kind = "sound" if name in SOUNDS else "word"
        dest = (SOUNDS_OUT if kind == "sound" else WORDS_OUT) / f"{name}.mp3"
        before, after, gain = process(masters[name], dest, kind, windows.get(name))
        print(f"{dest.relative_to(ROOT)!s:36} {before:5.2f}s -> {after:5.2f}s  gain {gain:+5.1f} dB")
    print(f"Done: {len(SOUNDS)} sounds, {len(WORDS)} words.")


if __name__ == "__main__":
    main()
