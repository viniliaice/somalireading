#!/usr/bin/env python3
"""Convert Stage 1 phonics recordings into the MP3 files the app expects.

Input:  audio-masters/*.m4a  (original phone recordings, kept untouched)
Output: public/audio/sounds/<grapheme>.mp3  and  public/audio/words/<word>.mp3

Processing per clip (no noise reduction or other effects):
  * trim leading and trailing silence, keeping ~80 ms of natural room tone
  * 15 ms fade in / 40 ms fade out to avoid clicks at the cut points
  * peak-normalise to -1.5 dBFS so every clip plays at a similar level
  * encode mono 44.1 kHz MP3 (LAME VBR quality 2)

Requires ffmpeg. Set FFMPEG=/path/to/ffmpeg if it is not on PATH
(e.g. `pip install imageio-ffmpeg` provides a static binary).

Usage: python3 scripts/process-phonics-audio.py
"""
from __future__ import annotations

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

TARGET_PEAK_DB = -1.5
SILENCE_DB = "-45dB"
KEEP_SILENCE_S = 0.08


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

TRIM = (
    f"silenceremove=start_periods=1:start_threshold={SILENCE_DB}:start_silence={KEEP_SILENCE_S},"
    "areverse,"
    f"silenceremove=start_periods=1:start_threshold={SILENCE_DB}:start_silence={KEEP_SILENCE_S},"
    "areverse"
)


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


def process(src: Path, dest: Path) -> tuple[float, float, float]:
    with tempfile.TemporaryDirectory() as tmp:
        trimmed = Path(tmp) / "trimmed.wav"
        subprocess.run([FF, "-hide_banner", "-loglevel", "error", "-y", "-i", str(src), "-af", TRIM,
                        "-ac", "1", "-c:a", "pcm_s16le", str(trimmed)], check=True)
        length = duration(trimmed)
        gain = TARGET_PEAK_DB - max_volume(trimmed, "anull")
        chain = (f"afade=t=in:d=0.015,afade=t=out:st={max(0.0, length - 0.04):.3f}:d=0.04,"
                 f"volume={gain:.2f}dB,aresample=44100")
        dest.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run([FF, "-hide_banner", "-loglevel", "error", "-y", "-i", str(trimmed), "-af", chain,
                        "-ac", "1", "-c:a", "libmp3lame", "-q:a", "2", "-map_metadata", "-1", str(dest)],
                       check=True)
    return duration(src), duration(dest), gain


def main() -> None:
    masters = {p.stem.lower(): p for p in MASTERS.glob("*.m4a")}
    missing = [n for n in SOUNDS + WORDS if n not in masters]
    if missing:
        sys.exit(f"Missing master recordings: {', '.join(missing)}")
    extra = sorted(set(masters) - set(SOUNDS) - set(WORDS))
    if extra:
        print(f"Warning: ignoring unrecognised masters: {', '.join(extra)}")
    for name in SOUNDS + WORDS:
        dest = (SOUNDS_OUT if name in SOUNDS else WORDS_OUT) / f"{name}.mp3"
        before, after, gain = process(masters[name], dest)
        print(f"{dest.relative_to(ROOT)!s:36} {before:5.2f}s -> {after:5.2f}s  gain {gain:+5.1f} dB")
    print(f"Done: {len(SOUNDS)} sounds, {len(WORDS)} words.")


if __name__ == "__main__":
    main()
