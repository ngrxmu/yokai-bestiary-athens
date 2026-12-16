import json

import numpy as np
import scipy.signal as sig
import soundfile as sf

from timeline import DURATION

R = 48000


def read(name):
    x, r = sf.read(name, dtype="float32")
    if r != R:
        x = sig.resample_poly(x, R, r, axis=0)
    return x


m = read("work/score.wav")
v = read("output/narration.wav")
sfx = read("work/fx.wav")


def pick(x, f, typ="lowpass", o=2):
    return sig.sosfilt(sig.butter(o, f, typ, fs=R, output="sos"), x, axis=0).astype("f")


def cut(x):
    return x[: len(v)]


t = np.arange(len(v)) / R
side = np.zeros(len(v), np.float32)
for a in json.load(open("work/cues.json")):
    i = a["cue"]["start"]
    j = a["cue"]["end"]
    k = int(max(0, i - 0.31) * R)
    l = round((j + 0.44) * R)
    side[k:l] = np.maximum(
        side[k:l],
        np.minimum(np.clip((t[k:l] - i + 0.25) * 4.8, 0, 1), np.clip((j + 0.4 - t[k:l]) * 2.4, 0, 1)),
    )
side = side[:, None]
# music's midrange ducks under speech, with the sub and room tails left intact
bed = (m - 0.16 * pick(m, 110)) * (0.63 - 0.235 * side)
bed -= 0.238 * side * pick(bed, [438, 4800], "bandpass")
bed += sfx * (0.43 - 0.145 * side)
bed = pick(bed, 33, "highpass")
body = np.column_stack([v, v])
rng = np.random.default_rng(78656)
for i in range(2):
    tt = np.arange(round(R * 1.12)) / R
    ir = pick(rng.normal(0, 1, len(tt)), [265, 4800], "bandpass") * np.exp(-tt * 5.4) * (tt > 0.039)
    ir = ir / np.linalg.norm(ir) * 0.105
    ir[round(R * (0.057 + i * 0.011))] += 0.09
    ir[round(R * (0.123 + i * 0.037))] += 0.05
    body[:, i] += cut(sig.oaconvolve(v, ir, mode="full"))


# Let the lower register and the room tone fall away before each big return.
def automation(points):
    return np.interp(t, *zip(*points)).astype("f")[:, None]


music = automation(
    [
        (0, 0.83),
        (11.2, 0.77),
        (12, 1),
        (26, 0.89),
        (31.7, 0.87),
        (32, 1),
        (52, 0.89),
        (81, 0.93),
        (90.6, 0.89),
        (91, 0.72),
        (96.5, 0.8),
        (103, 1),
        (116, 1.04),
        (117, 0.93),
        (135, 0.9),
        (139, 1),
        (144, 1),
        (144.6, 0.78),
        (149.8, 0.76),
        (150, 1.01),
        (157, 1),
        (161, 0.87),
        (162.4, 0.69),
        (165.7, 0.59),
        (167.7, 0.83),
        (168, 1.13),
        (171, 1.1),
        (176, 1.01),
        (186.5, 1.03),
        (187.8, 0.76),
        (190.1, 0.62),
        (191.7, 0.50),
        (192, 1.08),
        (199.7, 1.02),
        (200.2, 0.77),
        (201.6, 0.77),
        (201.9, 1.06),
        (205, 1.06),
        (210, 0.99),
    ]
)
speech = automation(
    [
        (0, 0.95),
        (11, 0.95),
        (12, 1),
        (88, 1),
        (93, 0.93),
        (99, 0.95),
        (104, 1.03),
        (117, 1.05),
        (118, 1),
        (145, 1),
        (149, 0.96),
        (151, 1.06),
        (157, 1),
        (162, 0.88),
        (165, 0.79),
        (167.3, 1.05),
        (169, 1.13),
        (171, 1.13),
        (173, 1),
        (177, 1.1),
        (186, 1.1),
        (188, 0.95),
        (191.5, 0.9),
        (191.94, 1.14),
        (198.9, 1.12),
        (199.6, 0.96),
        (201.25, 0.96),
        (201.6, 1.13),
        (205.3, 1.13),
        (205.94, 0.98),
    ]
)
# A short stereo reply on the big calls, out of the centre of the narration.
for a, b in [(138.4, 139.9), (154.8, 156.9), (169.5, 170.42), (191.96, 192.89), (204, 205)]:
    sample = v[round(a * R) : round(b * R)]
    for delay, gain, channel in [
        (0.036, 0.17, 0),
        (0.048, 0.14, 1),
        (0.23, 0.147, 1),
        (0.32, 0.116, 0),
        (0.47, 0.079, 1),
    ]:
        pos = round((a + delay) * R)
        body[pos : pos + len(sample), channel] += gain * pick(sample, 3250)
mix = bed * music + body * speech * 1.18
mix = np.tanh(mix * 1.15) * 0.84
mix *= np.minimum(1, np.clip((DURATION - t) / 1.04, 0, 1))[:, None]
sf.write("work/mix.wav", mix, R, subtype="PCM_24")
