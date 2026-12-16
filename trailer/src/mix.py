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
        (125, 0.92),
        (132, 0.94),
        (142, 0.95),
        (148, 1.01),
        (150, 0.87),
        (160, 0.91),
        (170, 0.96),
        (178, 0.91),
        (192, 1.03),
        (196, 0.86),
        (202, 0.99),
        (207, 0.88),
        (210, 0.93),
        (217, 1.02),
        (218, 1),
        (218.6, 0.78),
        (223.8, 0.76),
        (224, 1.01),
        (231, 1),
        (235, 0.87),
        (236.4, 0.69),
        (239.7, 0.59),
        (241.7, 0.83),
        (242, 1.13),
        (245, 1.1),
        (250, 1.01),
        (260.5, 1.03),
        (261.8, 0.76),
        (264.1, 0.62),
        (265.7, 0.50),
        (266, 1.08),
        (273.7, 1.02),
        (274.2, 0.77),
        (275.6, 0.77),
        (275.9, 1.06),
        (279, 1.06),
        (284, 0.99),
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
        (219, 1),
        (223, 0.96),
        (225, 1.06),
        (231, 1),
        (236, 0.88),
        (239, 0.79),
        (241.3, 1.05),
        (243, 1.13),
        (245, 1.13),
        (247, 1),
        (251, 1.1),
        (260, 1.1),
        (262, 0.95),
        (265.5, 0.9),
        (265.94, 1.14),
        (272.9, 1.12),
        (273.6, 0.96),
        (275.25, 0.96),
        (275.6, 1.13),
        (279.3, 1.13),
        (279.94, 0.98),
    ]
)
# A short stereo reply on the big calls, out of the centre of the narration.
for a, b in [
    (147.47, 149.25),
    (193.48, 195.92),
    (215.68, 218),
    (228.8, 230.9),
    (243.5, 244.42),
    (265.96, 266.89),
    (278, 279),
]:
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
