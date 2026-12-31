#!/usr/bin/env python3
"""Measure timing and pitch in saved recordings. Runs offline; sends nothing.

  pip install praat-parselmouth          (also needs ffmpeg)
  python3 -I listen.py <out_dir> <recording> [...]

Writes <out_dir>/<name>.pitch.svg and prints one line per file. Keep recordings and
output outside any repo. The numbers describe the sound, not how good the Chinese is:
background noise and a second voice (the grown-up's) are counted too.
"""
import os, subprocess, sys, tempfile
import parselmouth

def measure(path, out_dir):
    with tempfile.TemporaryDirectory() as tmp:
        wav = os.path.join(tmp, "a.wav")
        subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-i", os.path.abspath(path), "-ac", "1", "-ar", "16000", wav], check=True)
        snd = parselmouth.Sound(wav)
    pitch = snd.to_pitch(time_step=0.01, pitch_floor=100, pitch_ceiling=600)
    f0, t = pitch.selected_array["frequency"], pitch.xs()
    voiced = [(x, f) for x, f in zip(t, f0) if f > 0]
    # a pause is 0.5 s or more with no voiced sound, between two voiced moments
    pauses = [b[0] - a[0] for a, b in zip(voiced, voiced[1:]) if b[0] - a[0] >= 0.5]
    hz = sorted(f for _, f in voiced)
    low, high = (hz[len(hz) // 20], hz[len(hz) * 19 // 20]) if hz else (0, 0)
    dur = snd.duration
    name = os.path.splitext(os.path.basename(path))[0]
    dots = "".join(f'<circle cx="{x * 80:.0f}" cy="{(600 - f) * 0.5:.0f}" r="1.5"/>' for x, f in voiced)
    with open(os.path.join(out_dir, name + ".pitch.svg"), "w") as fh:
        fh.write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{max(1, int(dur * 80))}" height="260" fill="#3b3350">'
                 f'<rect width="100%" height="100%" fill="#fff8ec"/>{dots}</svg>')
    print(f"{name}: {dur:.1f}s, voiced {len(voiced) * 0.01 / dur:.0%}, pauses {len(pauses)} "
          f"(longest {max(pauses, default=0):.1f}s), pitch {low:.0f}-{high:.0f} Hz")

if __name__ == "__main__":
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    os.makedirs(sys.argv[1], exist_ok=True)
    for p in sys.argv[2:]:
        measure(p, sys.argv[1])
