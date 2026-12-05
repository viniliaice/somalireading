#!/usr/bin/env python3
"""Split the ElevenLabs recording (uploaded 2026-12-05) into one file per spoken item.

Input:  "ElevenLabs_2026-12-05T15_26_13_Anas - Calm, Attractive and Clear_pvc_s50_sim75_v4.mp3"
        (repo root, kept untouched)
Output: audio-candidates/elevenlabs-anas-2026-12-05/<group>/<item>.mp3  + manifest.csv

The script reads the recording as 107 items separated by pauses, in the order of the
script below. These clips are CANDIDATES for review only: the app does not use them, and
they replace none of the approved recordings in public/audio.

Processing: cut at the pauses (no noise reduction, no level change), 10 ms fade in and
30 ms fade out, mono 44.1 kHz MP3 (LAME VBR quality 2). The script stops with an error
if it does not find exactly 107 items, rather than guessing.

Usage: python3 scripts/split-elevenlabs-recording.py
"""
from __future__ import annotations

import array
import csv
import math
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "ElevenLabs_2026-12-05T15_26_13_Anas - Calm, Attractive and Clear_pvc_s50_sim75_v4.mp3"
OUT = ROOT / "audio-candidates" / "elevenlabs-anas-2026-12-05"

# (group folder, items as spoken). Order must match the recording exactly.
SCRIPT: list[tuple[str, list[str]]] = [
    ("b", ["Ba", "buug", "beer"]),
    ("c", ["Ca", "cunto", "cusub"]),
    ("d", ["Da", "dad", "dal"]),
    ("dh", ["Dha", "dhaqan", "dhul"]),
    ("f", ["Fa", "far", "fur"]),
    ("g", ["Ga", "guri", "gabar"]),
    ("h", ["Ha", "hooyo", "hilib"]),
    ("j", ["Ja", "jacayl", "jid"]),
    ("k", ["Ka", "koob", "kursi"]),
    ("kh", ["Kha", "khariidad"]),
    ("l", ["La", "lug", "lacag"]),
    ("m", ["Ma", "maalin", "miis"]),
    ("n", ["Na", "nin", "naxariis"]),
    ("r", ["Ra", "roob", "reer"]),
    ("s", ["Sa", "san", "soddon"]),
    ("sh", ["Sha", "shan", "shimbir"]),
    ("t", ["Ta", "todoba", "tog"]),
    ("w", ["Wa", "wiil", "webi"]),
    ("x", ["Xa", "xoolo", "xun"]),
    ("y", ["Ya", "yar", "yaxaas"]),
    ("q", ["Qa", "qoys", "qalin"]),
    ("hamza", ["A'a", "la'aan", "ma'ahan"]),
    ("aa", ["Aa", "aa", "Dal", "daal"]),
    ("ee", ["Ee", "ee", "Eray", "geed"]),
    ("ii", ["Ii", "ii", "Il", "miis"]),
    ("oo", ["Oo", "oo", "Orod", "roob"]),
    ("uu", ["Uu", "uu", "Ul", "buug"]),
    ("long-vowel-drill", ["Aa", "aa", "aa", "Ee", "ee", "ee", "Ii", "ii", "ii",
                          "Oo", "oo", "oo", "Uu", "uu", "uu"]),
    ("double-consonants", ["Walaal", "Sannad", "Ballan", "Haddii", "Kalluun", "Soddon"]),
    ("sentence", ["Suuqu wuu furmaa ka hor inta aan macaamiishu imaanin."]),
]

RATE = 16000              # analysis rate
FRAME = 160               # 10 ms frames
SPEECH_BELOW_PEAK_DB = 35 # frames within 35 dB of the loud peak count as speech
BRIDGE_FRAMES = 12        # gaps up to 120 ms stay inside one item (stop closures)
MIN_FRAMES = 5
BURST_MAX_GAP = 25        # a final-stop burst up to 250 ms after the word belongs to it
BURST_BELOW_PEAK_DB = 45
LEAD_BELOW_PEAK_DB, LEAD_MAX = 45, 25    # extend start through quiet onsets (frames)
TRAIL_BELOW_PEAK_DB, TRAIL_MAX = 45, 20  # extend end through the natural decay (frames)
PAD_LEAD, PAD_TRAIL = 0.02, 0.04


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


def levels() -> list[float]:
    raw = subprocess.run([FF, "-v", "error", "-i", str(SOURCE), "-af", "highpass=f=120,highpass=f=120",
                          "-ac", "1", "-ar", str(RATE), "-f", "s16le", "-"], capture_output=True, check=True).stdout
    s = array.array("h", raw)
    if sys.byteorder == "big":
        s.byteswap()
    out = []
    for i in range(0, len(s) - FRAME + 1, FRAME):
        rms = math.sqrt(sum(x * x for x in s[i:i + FRAME]) / FRAME)
        out.append(20 * math.log10(max(rms, 1) / 32768))
    return out


def find_items(lv: list[float]) -> tuple[list[list[int]], float]:
    peak = sorted(lv)[int(len(lv) * 0.995)]
    on = [v > peak - SPEECH_BELOW_PEAK_DB for v in lv]
    segs, i = [], 0
    while i < len(on):
        if not on[i]:
            i += 1
            continue
        j = i
        while True:
            k = next((k for k in range(j + 1, min(len(on), j + 1 + BRIDGE_FRAMES)) if on[k]), None)
            if k is None:
                break
            j = k
        segs.append([i, j])
        i = j + 1
    # A word-final stop (the g of "tog", the b of "cusub") is released as a short burst after
    # a silent closure. Keep such a burst with the word before it instead of dropping it.
    items: list[list[int]] = []
    for n, (i, j) in enumerate(segs):
        if j - i >= MIN_FRAMES:
            items.append([i, j])
            continue
        nxt = next((a for a, b in segs[n + 1:] if b - a >= MIN_FRAMES), len(on))
        if items and i - items[-1][1] <= BURST_MAX_GAP and nxt - j > i - items[-1][1]:
            items[-1][1] = j
    return items, peak


def split_at_dip(seg: list[int], lv: list[float]) -> list[list[int]]:
    a, b = seg
    lo, hi = a + (b - a) * 3 // 10, a + (b - a) * 7 // 10
    m = min(range(lo, hi), key=lambda f: lv[f])
    return [[a, m], [m + 1, b]]


def slug(text: str) -> str:
    return text.lower().replace("'", "-").replace(".", "").replace(" ", "-")


def main() -> None:
    if not SOURCE.exists():
        sys.exit(f"missing {SOURCE.name}")
    lv = levels()
    segs, peak = find_items(lv)
    expected = [(g, t) for g, items in SCRIPT for t in items]
    # Known fluent pairs (said with almost no pause) are split at their quietest point when
    # the detected piece is too long to be one word.
    joined = {"san", "shan", "wiil", "la'aan"}
    flat_items = [t for _, t in expected]
    k, fixed = 0, []
    for seg in segs:
        if k < len(flat_items) and flat_items[k] in joined and seg[1] - seg[0] > 100:  # > 1 s: two words
            fixed += split_at_dip(seg, lv)
            k += 2
        else:
            fixed.append(seg)
            k += 1
    segs = fixed
    if len(segs) != len(expected):
        sys.exit(f"found {len(segs)} spoken items, expected {len(expected)}; check the recording/script order")
    # extend into quiet onsets and decays, never past the neighbouring item
    bounds = []
    for n, (a, b) in enumerate(segs):
        prev_end = segs[n - 1][1] if n else 0
        next_start = segs[n + 1][0] if n + 1 < len(segs) else len(lv) - 1
        while a > prev_end + 1 and segs[n][0] - a < LEAD_MAX and lv[a - 1] > peak - LEAD_BELOW_PEAK_DB:
            a -= 1
        while b < next_start - 1 and b - segs[n][1] < TRAIL_MAX and lv[b + 1] > peak - TRAIL_BELOW_PEAK_DB:
            b += 1
        # a quiet final-stop release after a silent closure (the b of "koob") belongs to this word
        window = range(b + 1, min(b + 1 + BURST_MAX_GAP, next_start))
        burst = [f for f in window if lv[f] > peak - BURST_BELOW_PEAK_DB and f - b < next_start - f]
        if burst:
            b = burst[-1]
            while b < next_start - 1 and lv[b + 1] > peak - TRAIL_BELOW_PEAK_DB and b - burst[-1] < 5:
                b += 1
        bounds.append((a, b, prev_end, next_start))
    if OUT.exists():  # rebuild the clips, but keep hand-written notes such as README.md
        for old in OUT.iterdir():
            if old.is_dir():
                shutil.rmtree(old)
            elif old.name == "manifest.csv":
                old.unlink()
    rows, used = [], set()
    for n, ((group, text), (a, b, prev_end, next_start)) in enumerate(zip(expected, bounds)):
        start = max(a * 0.01 - PAD_LEAD, (prev_end + a) / 2 * 0.01 if n else 0.0)
        end = min((b + 1) * 0.01 + PAD_TRAIL, (b + next_start) / 2 * 0.01 if n + 1 < len(bounds) else 1e9)
        name = slug(text) if group != "sentence" else "suuqu-wuu-furmaa"
        base, c = name, 2
        while (group, name) in used:
            name, c = f"{base}-{c}", c + 1
        used.add((group, name))
        dest = OUT / group / f"{name}.mp3"
        dest.parent.mkdir(parents=True, exist_ok=True)
        dur = end - start
        subprocess.run([FF, "-v", "error", "-y", "-ss", f"{start:.3f}", "-t", f"{dur:.3f}", "-i", str(SOURCE),
                        "-af", f"afade=t=in:d=0.01,afade=t=out:st={max(dur - 0.03, 0):.3f}:d=0.03",
                        "-ac", "1", "-ar", "44100", "-c:a", "libmp3lame", "-q:a", "2", str(dest)], check=True)
        rows.append([n + 1, group, text, dest.relative_to(OUT).as_posix(), f"{start:.2f}", f"{end:.2f}", round(dur * 1000)])
    with open(OUT / "manifest.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["#", "group", "spoken_text", "file", "start_s_in_source", "end_s_in_source", "duration_ms"])
        w.writerows(rows)
    print(f"wrote {len(rows)} clips to {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
