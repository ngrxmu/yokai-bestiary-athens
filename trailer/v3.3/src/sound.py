"""Score the new cut using the project's own lyre, horns and impact synths."""

import sys, math, json
from pathlib import Path
import numpy as np
from scipy import signal as sig, ndimage
import soundfile as sf

sys.path.insert(0, str(Path("../src").resolve()))
import timeline

prefix = sys.argv[1]
rows = json.load(open("work/" + prefix + ".json"))
length = rows[-1]["stop"] / 30
timeline.DURATION = math.ceil(length)
import score as s

short = prefix == "teaser"
# Four harmonic cycles, with space between the first and last thunder strokes.
cycles = [
    [s.Dm, s.Bb, s.G, s.A],
    [s.Dm, s.F, s.C, s.G],
    [s.Bb, s.C, s.Dm, s.Dm],
    [s.Eb, s.C, s.A, s.Dm],
]
for i in range(0, int(length - 3), 2):
    j = i // 2
    c = cycles[(j // 4) % 4][j % 4]
    intensity = (
        1 if short or i < 28 or i > length - 36 else (0.56 if j % 16 < 8 else 0.77)
    )
    s.chord(i, c, 2.1, 0.78 * intensity, 0.46 if j % 4 == 0 else 0)
    if j % 8 not in (2, 3) or short:
        s.pulse(i, c, 0.74 * intensity, j % 4 == 3)
    if j % 8 != 2:
        s.beat(i, 0.77 * intensity, j % 4 >= 2 or short)
    if j % 4 == 1:
        s.phrase(i, [c[2] + 12, 0, c[4] + 12, c[5] + 12], 0.125)
    if j % 16 == 10:
        s.theme(i, 0.77)
    if j % 8 == 7:
        s.roll(i + 1.98, 0.75, 0.56)
for row in rows:
    t = row["begin"] / 30
    k = row["key"]
    if k in ("shock", "thunder", "strike", "arc", "fire"):
        s.bolt(t + (0.26 if k in ("shock", "strike", "fire") else 0.09), 0.74)
    elif k in (
        "second",
        "third",
        "snake",
        "shield",
        "blade",
        "ninelife",
        "five",
        "four",
    ):
        s.slam(t + (0.08 if k in ("second", "third") else 0.25), 0.88, True)
    elif k in ("title", "spear", "cyclops", "forge", "twins", "midas"):
        s.ring(t + 0.16, 0.77)
        s.slam(t + 0.2, 0.52)
    elif k in ("route33", "rise33", "route112", "relay112"):
        s.swoosh(t + row["duration"] * 0.5, 1.32, 0.5, 1)
    elif k.startswith("art") or k in (
        "soldier",
        "dog",
        "zeus",
        "dive",
        "kraken",
        "jump",
    ):
        s.swoosh(t + 0.14, 0.62, 0.32, 1 if row["id"] % 2 else -1)
    if row["id"] == 5:
        s.heart(t + 2.13, 0.8)
    if k == "title":
        s.chord(t, s.Dm, 3.66, 1, 0.7)
for side in range(2):
    s.M[:, side] += s.reverb(s.V[:, side], side)
narration, sr = sf.read(
    "work/teaser.wav" if short else "output/narration.wav", dtype="float32"
)
R = s.R
narration = sig.resample_poly(narration, R, sr)
N = len(narration)


def normal(y, wanted):
    return y * (wanted / np.sqrt((y**2).mean()))


bed = normal(s.M[:N], 0.054 if short else 0.046)
fx = s.FX[:N] * 0.27
gain = ndimage.uniform_filter1d(np.minimum(abs(narration) * 28, 1), int(R * 0.43))
bed *= 1 - 0.45 * gain[:, None]
fade = int(R * 1.65)
bed[-fade:] *= np.linspace(1, 0, fade)[:, None]
mix = bed + fx + narration[:, None] * 1.3
mix = 0.936 * np.tanh(mix / 0.96)
sf.write("work/" + prefix + "-mix.wav", mix, R)
print("peak and rms", np.max(abs(mix)), np.mean(mix**2) ** 0.5)
