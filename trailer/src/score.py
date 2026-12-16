"""Original 108-bar score and picture-locked effects. All instruments generated
locally. Unlike a MIDI export, timbre, velocity and stereo position vary by hit."""

from functools import lru_cache
from math import pi

import numpy as np
import scipy.signal as sig
import soundfile as sf

from timeline import DURATION

rng = np.random.default_rng(22493)
U = rng.uniform
R = 32000
D = DURATION
M = np.zeros((D * R, 2), np.float32)
V = M.copy()
FX = M.copy()


def sec(x):
    return np.arange(round(x * R), dtype="float32") / R


def hz(n):
    return 440 * 2.0 ** ((n - 69) / 12)


def sn(t):
    return np.sin(2 * pi * t)


def norm(x):
    return (x / (np.max(np.abs(x)) + 1e-7)).astype("f")


def env(t, at, rel, s=1):
    return ((1 - np.exp(-s * t / at)) * (1 - np.exp(-(t[-1] - t) / rel))).astype("f")


def filt(x, f, order=2, typ="lowpass"):
    return sig.sosfilt(sig.butter(order, f, fs=R, btype=typ, output="sos"), x).astype("f")


def noise(t, lo=40, hi=13000):
    return norm(filt(rng.normal(0, 1, len(t)), [lo, hi], typ="bandpass"))


def put(pos, x, v, pan=0, wet=0.28, fx=False):
    i = round(pos * R)
    j = min(i + len(x), len(M))
    if j < 0 or i >= len(M):
        return
    sl = slice(max(0, i), j)
    z = x[max(0, -i) : j - i] * v
    for k, vol in enumerate([np.sqrt(1 - pan), np.sqrt(1 + pan)]):
        (FX if fx else M)[sl, k] += z * vol
        if wet:
            V[sl, k] += z * vol * wet


def tail(x, k=0.026):
    x = x.copy()
    l = int(min(k * R, len(x)))
    x[-l:] *= np.linspace(1, 0, l)
    return x


@lru_cache(None)
def voice(n, d, kind, variant):
    t = sec(d)
    f = hz(n)
    root = f * t
    if kind == "bass":
        a = sn(root) + 0.32 * sn(root * 2) + 0.13 * sn(root * 3.003)
        return norm(a * env(t, 0.031, 0.069) * (0.77 + 0.23 * sn(t * 0.57)))
    if kind == "lyre" or kind == "bell":
        A = kind == "lyre"
        vals = (
            [1.0, 2.002, 3.005, 4.02, 5.04, 6.08, 7.11, 8.18]
            if A
            else [1.0, 2.01, 2.76, 3.04, 4.06, 5.42, 6.42]
        )
        v = 0
        for i, p in enumerate(vals):
            v += (
                sn(root * p + 0.14 * sn(t * 0.82) + 0.002 * sn(t * 6.3) * i + U(0, 0.4))
                * np.exp(-t * (2.25 if A else 0.93) * (1 + i * 0.22))
                / (1 + i * 0.67)
            )
        v += noise(t, 1200, 4900) * np.exp(-t * 68) * 0.77
        return norm(v * env(t, 0.0015, 0.1))
    if kind == "choir":
        # A slowly widening vowel pad with staggered vibrato and formants.
        x = 0
        form = (
            [(700, 130, 0.72), (1130, 130, 0.44), (2700, 210, 0.16)]
            if variant == 0
            else [(450, 91, 0.56), (880, 133, 0.49), (1890, 198, 0.19)]
        )
        for delta in [-0.006, 0.001, 0.005]:
            q = (
                root * (1 + delta)
                + 0.058 * sn(t * U(4, 5.8) + U(0, 1))
                + 0.05 * sn(t * 0.86 + U(0, 1))
                + U(0, 1)
            )
            for h in range(1, min(18, int(3500 / f))):
                amp = 0.34 / h + sum(a * np.exp(-(((h * f - y) / w) ** 2)) for y, w, a in form)
                if amp > 0.026:
                    x += amp * sn(q * h + U(0, 1))
        return norm(x * env(t, 0.48, 0.34))
    if kind in ["brass", "horn", "bow", "spic"]:
        x = 0.0
        sharp = kind == "spic"
        horn = kind in ("brass", "horn")
        for h in range(3 if sharp else 5):
            det = U(-0.008, 0.008)
            q = (
                root * (1 + det)
                + 0.006 * f * np.exp(-t * 19)
                + 0.031 * sn(t * U(4.35, 6) + U(0, 1))
                + U(0, 1)
            )
            saw = 2 * np.mod(q, 1) - 1
            x += saw + 0.65 * sn(q - 0.5) + 0.13 * sn(2 * q)
        x = x + noise(t, 700, 4200) * (0.32 + np.exp(-t * 43) * 1.48)
        if horn:
            x = norm(x)
            grow = (1 - np.exp(-t * 5.4)) * np.exp(-t * 0.52)
            x = filt(np.tanh(x * 3), 920) + grow * 1.14 * filt(np.tanh(x * (2 + grow * 7)), 1970)
            return norm(x * env(t, 0.035 if kind == "brass" else 0.095, 0.21))
        if sharp:
            x = filt(x, 1640, 2)
            return norm((x * env(t, 0.006, 0.041)) * np.exp(-t * 9))
        return norm(filt(x, 2260) * env(t, 0.24, 0.32))


def inst(s, n, d, v, k="bow", p=0, wet=0.35, u=0):
    put(s, voice(n, d, k, u), v, p, wet)


def drum(s, v, n=53, p=0):
    t = sec(1.8)
    phase = t * n - (0.087 * n) * np.exp(-t * 24) - 0.7 * np.exp(-t * 100)
    drum = (
        sn(phase) * np.exp(-6.4 * t)
        + 0.52 * sn(phase * 1.515 + 0.1) * np.exp(-9.6 * t)
        + 0.26 * sn(phase * 2.19 + 0.1) * np.exp(-11 * t)
    )
    drum += 1.55 * noise(t, 610, 5100) * np.exp(-t * 66) + noise(t, 87, 376) * np.exp(-8 * t) * 0.86
    put(s, norm(drum * env(t, 0.00075, 0.15)), v, p, 0.73)


def crack(s, v, p):
    t = sec(0.48)
    x = (
        0.7 * noise(t, 700, 11000) * np.exp(-14 * t)
        + 0.5 * noise(t, 146, 2860) * np.exp(-21 * t)
        + 0.55 * sn(t * 175 - 0.56 * np.exp(-t * 95)) * np.exp(-28 * t)
    )
    put(s, norm(x * env(t, 0.0009, 0.04)), v, p, 0.44)


def cym(s, d, v, rev=False):
    for p in [-0.58, 0.58]:
        t = sec(d)
        x = noise(t, 4800, 13600) * 0.88 + noise(t, 3020, 12460) * 0.47
        x = norm(x * np.exp(-t * 5 / d) * env(t, 0.002, 0.09))
        put(s - d if rev else s, x[::-1] if rev else x, v, p, 0.51)


def swoosh(s, d=1, v=0.24, left=1, pitch=1):
    t = sec(d)
    q = t / d
    body = np.exp(-((q - 0.73) ** 2) / 0.037)
    x = (
        noise(t, 133, 1180 * pitch)
        + 0.7 * noise(t, 2100, 5400) * body
        + 0.86 * noise(t, 320 * pitch, 467 * pitch)
        + 0.53 * noise(t, 814, 916)
    )
    x = norm(body * x * env(t, 0.02, 0.04))
    put(s - d * 0.77, x * (1 - q), v * 1.5, -0.68 * left, 0.38, True)
    put(s - d * 0.77, x * q, v * 1.5, 0.68 * left, 0.38, True)


def slam(s, v=1, metal=False):
    t = sec(2.45)
    f = U(42, 53)
    x = (sn(f * t - 4.9 * np.exp(-t * 26)) + 0.48 * sn(1.52 * f * t - 2.8 * np.exp(-t * 44))) * np.exp(
        -3.8 * t
    )
    x += noise(t, 90, 180) * np.exp(-2.9 * t) * 1.36 + noise(t, 1470, 10540) * np.exp(-48 * t) * 3.5
    put(s, norm(x * env(t, 0.001, 0.11)), v, 0, 0.71, True)
    for p in [-0.53, 0.53]:
        x = noise(t, 120, 1976) * np.exp(-3.8 * t) + noise(t, 5440, 13780) * np.exp(-5.4 * t) * 0.62
        if metal:
            for val in [770, 988, 1320, 1762, 2337, 3200]:
                x += 0.099 * sn(t * val * U(0.996, 1.004)) * np.exp(-3.4 * t)
        put(s + U(0.002, 0.023), norm(x * env(t, 0.003, 0.1)), v * 0.55, p, 0.72, True)


def bolt(s, v=1):
    slam(s, v)
    for p in [-0.72, 0.72]:
        t = sec(3.3)
        x = 0
        for a in [0.012, 0.078, 0.166, 0.241, 0.392]:
            b = U(0.002, 0.03) + a
            e = np.maximum(0, t - b)
            x += (
                (noise(t, 832, 11730) * np.exp(-e * 29) + noise(t, 142, 2700) * np.exp(-e * 12))
                * np.minimum(1, 1400 * e)
                * np.exp(-b * 4)
            )
        x += noise(t, 43, 189) * np.exp(-0.9 * t) * (0.55 + 0.16 * sn(t * 8.5))
        put(s, norm(x), v * 0.54, p, 0.65, True)


def ring(s, v=1):
    for j, n in enumerate([74, 81, 86]):
        inst(s + j * 0.068, n, 2.55, v * [0.17, 0.12, 0.08][j], "bell", 0.5 - j * 0.52, 0.62)


def breath(s, d, g):
    for p in [-0.69, 0.69]:
        t = sec(d)
        x = noise(t, 60, 340) + noise(t, 380, 1860) * 0.27
        put(s, norm(x * env(t, 0.3, 0.6)), g, p, 0.2)


def heart(s, v):
    for gap, tone, amp in [(0, 59, 1), (0.226, 71, 0.59)]:
        t = sec(0.56)
        put(
            s + gap,
            norm(
                (sn(t * tone - 0.75 * np.exp(-t * 59)) + noise(t, 90, 190) * 0.95)
                * env(t, 0.007, 0.08)
                * np.exp(-18 * t)
            ),
            v * amp,
            0,
            0.17,
        )


# Chords voiced with open fifths in a D minor / Phrygian palette.
Dm = [38, 45, 50, 53, 57, 62]
Bb = [34, 41, 50, 53, 58, 62]
C = [36, 43, 48, 52, 55, 60]
G = [31, 38, 43, 50, 58, 62]
A = [33, 40, 45, 52, 57, 61]
F = [41, 48, 53, 57, 60, 65]
Eb = [39, 46, 51, 55, 58, 63]


def chord(t, c, d, v, choir=0):
    inst(t, c[0] - 12 if c[0] >= 40 else c[0], d + 0.18, v * 0.29, "bass", 0, 0.08)
    for i, n in enumerate(c):
        inst(
            t + U(-0.014, 0.026),
            n,
            d + 0.42,
            (0.123 if i < 3 else 0.086) * v,
            "bow",
            [-0.5, 0.44, 0.02, -0.69, 0.67, 0.32][i],
            0.32,
            i % 2,
        )
    if choir:
        for i in [2, 3, 4]:
            inst(t, c[i], d + 0.61, 0.135 * choir, "choir", 0.52 * (i - 3), 0.89, i % 2)


def theme(t, v=1.0):
    # signature rising fifth and descending answer
    for at, n, d in [
        (0, 62, 1.26),
        (1.45, 69, 0.76),
        (2, 70, 1.62),
        (3.46, 69, 0.62),
        (4, 65, 1.06),
        (5, 64, 0.53),
        (5.5, 60, 0.77),
        (6, 62, 2.15),
    ]:
        inst(t + at, n, d + 0.17, 0.16 * v, "horn", 0.15, 0.56)
        inst(t + at + 0.02, n - 12, d + 0.24, 0.149 * v, "brass", -0.24, 0.46)
        inst(t + at, n + 12, 1.76, 0.096 * v, "lyre", 0.23, 0.71)


def pulse(t, c, v, heavy=False):
    for j, f in enumerate([0, 1, 2, 1, 0, 1, 3, 2]):
        inst(
            t + j * 0.25 + U(-0.007, 0.007),
            c[f] + (12 if j in [3, 6] else 0),
            0.38,
            0.157 * v * (0.69 if j % 2 else 1),
            "spic",
            U(-0.54, 0.54),
            0.37,
            j % 2,
        )
        if heavy:
            inst(t + j * 0.25, c[f] + 12, 0.32, 0.09 * v, "spic", -0.42, 0.33)


def beat(t, v=1, h=0):
    drum(t, 0.68 * v, 53)
    drum(t + 0.752, 0.43 * v, 76, -0.25)
    drum(t + 1.5, 0.55 * v, 58, 0.21)
    if h:
        drum(t + 0.25, 0.28 * v, 103, -0.32)
        drum(t + 1.27, 0.32 * v, 81, 0.4)
        for i in [2, 6]:
            crack(t + 0.25 * i, 0.32 * v, U(-0.54, 0.54))
        for i in range(8):
            if i % 2:
                cym(t + 0.25 * i, 0.242, 0.094 * v)


def roll(s, d=1, v=1):
    for i in range(round(d * 8)):
        p = i / (d * 8)
        drum(s - d + i * 0.125, v * (0.164 + p * 0.25), U(77, 112), U(-0.6, 0.6))
        if i > 2:
            crack(s - d + i * 0.125 + 0.008, 0.15 * v * p, U(-0.44, 0.44))


def phrase(s, notes, v=0.17):
    for i, n in enumerate(notes):
        if n:
            inst(s + i * 0.5, n, 2.21, v * (0.8 + 0.24 * (i % 3 == 0)), "lyre", 0.55 * sinPan(i), 0.72, i % 2)


def sinPan(i):
    return np.sin(i * 1.48)


@lru_cache(None)
def guitar(n, length, channel):
    # Palm-muted electric fifths. Detune the two takes before the amp stage.
    t = sec(length)
    hz0 = hz(n) * (1 + 0.0028 * channel)
    dyad = 0
    for ratio in [1, 1.498, 2.002]:
        phase = t * hz0 * ratio - 0.055 * np.exp(-42 * t) + 0.009 * sn(5.6 * t) + U(0, 1)
        for harm in range(1, 10):
            dyad += sn(phase * harm + U(-0.02, 0.02)) * np.exp(-t * harm * 1.9) / harm**1.13
    pick = noise(t, 1300, 5300) * np.exp(-110 * t)
    driven = np.tanh(2.27 * dyad + pick * 1.83)
    cab = filt(filt(driven, 124, 2, "highpass"), 3240, 3)
    return norm((0.82 * cab + 0.18 * pick) * env(t, 0.002, 0.022) * np.exp(-0.63 * t))


def anthem(at, changes, tune, power):
    # Parallel doubled rhythm guitars, a high string melody and a half-time snare.
    for i, c in enumerate(changes):
        bar = at + 2 * i
        for channel in (-1, 1):
            for j, length in [(0, 0.48), (0.5, 0.19), (0.75, 0.56), (1.5, 0.21), (1.75, 0.18)]:
                put(
                    bar + j + U(0, 0.012),
                    guitar(c[0], length, channel),
                    power * (0.105 if length > 0.22 else 0.078),
                    channel * 0.82,
                    0.16,
                )
        drum(bar, 0.41 * power, 64, -0.11)
        drum(bar + 1, 0.52 * power, 104, 0.06)
        crack(bar + 1.01, 0.56 * power, 0.1)
        cym(bar + 1, 0.9, 0.15 * power)
        if i % 4 == 0:
            cym(bar, 2.95, 0.29 * power)
        for j in range(8):
            cym(bar + j * 0.25, 0.14 if j % 2 else 0.29, power * (0.07 if j % 2 else 0.128))
        offset = 0
        for n, length in tune[i]:
            inst(bar + offset, n, length + 0.31, 0.166 * power, "bow", -0.34, 0.43, 1)
            inst(bar + offset + 0.009, n - 12, length + 0.18, 0.146 * power, "brass", 0.3, 0.32)
            inst(bar + offset, n, length + 0.21, 0.089 * power, "lyre", 0.48, 0.33)
            offset += length
        assert offset == 2
    roll(at + 2 * len(changes), 0.75, 0.76 * power)


def tide_music():
    # First descend through the strings, then mirror the figure when the sailor arrives.
    for i, c in enumerate([Dm, Bb, F, C, Dm, Bb, G, A, Dm, G, Bb, C, Dm, Bb, C, A, Dm, A]):
        t = 76 + 2 * i
        level = 0.51 if 7 <= i <= 10 else 0.75
        chord(t, c, 2, level, 0.56)
        if i < 7 or i > 10:
            pulse(t, c, 0.89, i > 12)
            beat(t, level, i > 12)
        if i < 11:
            for j in [0, 1, 2, 3]:
                inst(t + 0.5 * j, c[5 - j] + 12, 2.25, 0.135, "lyre", 0.5 - j * 0.32, 0.74, j % 2)
        elif i < 14:
            for j in range(8):
                inst(t + 0.25 * j, c[1 + j % 5] + 12, 1.47, 0.153, "lyre", -0.57 + j * 0.15, 0.61)
    theme(76, 0.81)
    breath(90.2, 6.78, 0.18)
    for j, t in enumerate([90.9, 92.23, 93.47, 94.62, 101.44, 103.02, 104.31]):
        n = [74, 70, 65, 62, 62, 69, 74][j]
        inst(t, n, 2.14, 0.22, "bell", -0.44 if j < 4 else 0.44, 0.88)
        heart(t, 0.41)
    for at, sign in [(92.23, 1), (102.7, -1)]:
        swoosh(at, 2.37, 0.41, sign, 0.56)
        for j, note in enumerate([74, 69, 65, 62, 57, 53, 50][::sign]):
            inst(at - 0.55 + 0.144 * j, note, 1.13, 0.115, "lyre", sign * (j / 5 - 0.62), 0.67)
    for t in [81, 87.3, 90.9, 96.8, 99.1, 101.4, 103.04, 105.39, 107.47, 110.48, 113.19, 115.33]:
        heavy = t in (87.3, 103.04, 107.47, 110.48, 115.33)
        swoosh(t, 0.88, 0.37 if heavy else 0.21)
        slam(t, 0.81 if heavy else 0.39, heavy)
    for t in [83.12, 85.53, 88.2, 97.16, 103.31, 107.62, 113.46]:
        ring(t, 0.61)
    roll(103.98, 1.47, 0.96)


def finales():
    answer = [
        [(74, 1.5), (81, 0.5)],
        [(82, 1.5), (81, 0.5)],
        [(79, 0.75), (76, 0.75), (72, 0.5)],
        [(73, 1.5), (69, 0.5)],
    ]
    anthem(104, [Dm, Bb, C, A], answer, 0.72)
    anthem(136, [Dm, Bb, C, A], answer, 0.65)
    anthem(150, [Dm, Bb, C, A], answer, 0.77)
    # Zeus's entrance: octave above the opening theme, then a new rising answer.
    fanfare = [*answer[:2], [(77, 1), (76, 0.5), (72, 0.5)], [(74, 2)]]
    anthem(168, [Dm, Bb, F, C], fanfare, 0.94)
    call = [
        [(69, 0.5), (74, 1), (77, 0.5)],
        [(81, 1.5), (77, 0.5)],
        [(82, 1), (81, 0.5), (77, 0.5)],
        [(79, 1.5), (74, 0.5)],
        [(76, 1), (73, 0.75), (69, 0.25)],
    ]
    anthem(176, [Dm, Dm, Bb, G, A], call, 0.95)
    # Two beats of near-silence before the decisive attack.
    cym(191.65, 1.46, 0.19, True)
    anthem(192, [Dm, Bb, C, A], answer, 1.03)
    for t in [192, 193.54, 197.26, 201.7, 204.0]:
        drum(t, 0.68, 68)
        cym(t, 2.4, 0.24)
    for n in [50, 57, 62, 65, 69]:
        inst(201.64, n, 2.38, 0.188, "brass", U(-0.54, 0.55), 0.62)
    anthem(204, [Dm, Bb, C, Dm], [*answer[:3], [(74, 2)]], 0.81)


def score():
    breath(0, 11, 0.142)
    chord(0, Dm, 3.9, 0.6, 0.38)
    chord(4, Eb, 3.9, 0.49, 0.56)
    chord(8, A, 3.26, 0.61, 0.47)
    for s in [0, 0.96, 2, 4.63, 6.6, 8.01, 9.83, 10.72]:
        heart(s, 0.61)
    for s in [0, 3.99, 8.01]:
        inst(s, 74, 3.88, 0.109, "bell", -0.3, 0.95)
    for b, c in enumerate([Dm, Bb, F, C, Dm, Bb, C]):
        t = 12 + b * 2
        chord(t, c, 2, 0.84, 0.76)
        pulse(t, c, 0.8)
        if b != 6:
            beat(t, 0.79, b in [3, 5])
    theme(12, 0.95)
    phrase(20, [69, 70, 69, 65, 62, 0, 57, 60, 62])
    for i, c in enumerate([Dm, Eb, A]):
        t = 26 + i * 2
        chord(t, c, 2, 0.49, 0.42)
        pulse(t, c, 0.86)
        for j in [0, 0.75, 1.5]:
            inst(t + j, c[2] + 12, 1.54, 0.142, "lyre", -0.45 + j * 0.66, 0.57)
    for i, c in enumerate([Dm, Dm, Bb, Bb, G, C, Dm, Bb, A, A]):
        t = 32 + 2 * i
        chord(t, c, 2, 0.73, 0.34)
        pulse(t, c, 0.9, True)
        if i != 9:
            beat(t, 0.77 + 0.029 * i, i in [2, 3, 6, 7, 8])
        if i % 2 == 0:
            inst(t, c[0], 1.94, 0.23, "brass", -0.31, 0.49)
    for s in [31.99, 39.94, 49.24, 51.96]:
        cym(s, 2, 0.25)
    # league chapter: lyres in call and response
    for i, c in enumerate([Dm, F, C, G, Bb, C, Dm, Dm, G, Bb, C, A]):
        t = 52 + 2 * i
        chord(t, c, 2, 0.6, 0.23)
        if i < 4 or i > 8:
            pulse(t, c, 0.79)
        if i != 7:
            beat(t, 0.53, i == 3 or i == 11)
        for j, f in enumerate([2, 4, 5, 3, 1, 3, 2, 4]):
            inst(t + j * 0.25 + U(-0.009, 0.009), c[f] + 12, 1.55, 0.09, "lyre", U(-0.72, 0.74), 0.6, j % 2)
    theme(52, 0.64)
    phrase(
        60,
        [
            74,
            0,
            72,
            69,
            67,
            0,
            65,
            62,
            65,
            69,
            70,
            67,
            64,
            0,
            62,
            0,
            57,
            62,
            65,
            67,
            69,
            0,
            70,
            72,
            74,
            72,
            69,
            70,
            67,
            64,
            61,
            57,
        ],
        0.144,
    )
    for i, c in enumerate([Dm, Bb, C, A, Dm, Bb, G, A, Dm, Eb, C, A, Dm, Bb, C, A]):
        t = 112 + 2 * i
        chord(t, c, 2, 0.81, 0.82 if i < 5 or i >= 12 else 0.46)
        pulse(t, c, 1.11, True)
        beat(t, 0.89 if i != 11 else 0.3, i > 1)
        if i % 2 == 0:
            inst(t, c[0], 1.6, 0.18, "brass", 0.44, 0.64)
    theme(112, 0.87)
    theme(136, 0.72)
    for i, n in enumerate([62, 65, 70, 69, 67, 62, 61, 64, 62, 65, 67, 70, 67, 64, 61, 57]):
        inst(120 + i, n, 1.21, 0.115, "horn", 0.47, 0.51)
    chord(144, Dm, 3.48, 0.58, 0.56)
    chord(147.5, Eb, 2.39, 0.49, 0.72)
    breath(144, 6.2, 0.153)
    for t in [144.5, 146, 147.46, 148.65, 149.52]:
        heart(t, 0.61)
    for i, c in enumerate([Dm, Bb, C, A, G, Eb]):
        t = 150 + 2 * i
        chord(t, c, 2, 0.75, 0.79)
        pulse(t, c, 1.02, True)
        beat(t, 1, i > 1)
        inst(t, c[0], 1.14, 0.214, "brass", -0.39, 0.6)
    for t in [161.95, 163.43, 165.2]:
        heart(t, 0.82)
    breath(161.5, 5.79, 0.125)
    for j in [0, 1, 2]:
        inst(162 + j, 74 - j * 5, 2.6, 0.077, "bell", 0.39, 0.9)
    for i, c in enumerate([Dm, Bb, F, C, Dm, Dm, Bb, G, A]):
        t = 168 + i * 2
        chord(t, c, 2, 0.95, 0.94)
        if i < 4 or i >= 5:
            pulse(t, c, 1.02, True)
            beat(t, 0.9, i >= 5)
    theme(168, 1.03)
    chord(186, Eb, 3, 0.58, 0.59)
    for t in [186, 187.55, 188.63, 189.52, 190.29, 190.98]:
        heart(t, 0.64)
    for i, c in enumerate([Dm, Bb, C, A]):
        t = 192 + 2 * i
        chord(t, c, 2, 0.94, 0.8)
        pulse(t, c, 1.21, True)
        beat(t, 0.91, True)
        inst(t, c[0], 1.7, 0.22, "brass", 0.4, 0.52)
    chord(200, Dm, 3.62, 0.48, 0.58)
    ring(201.6, 1.25)
    for i, c in enumerate([Dm, Bb, C, Dm, G, Dm]):
        t = 204 + i * 2
        chord(t, c, 2, 0.98, 1.0)
        if i < 4:
            beat(t, 0.86, True)
            pulse(t, c, 1.1)
    theme(204, 1.16)
    for n in [50, 57, 62]:
        inst(212, n, 3.2, 0.166, "horn", U(-0.46, 0.46), 0.77)
    ring(213, 0.92)
    for s in [
        11.96,
        31.86,
        51.48,
        76.43,
        124.91,
        134.89,
        149.91,
        160.96,
        167.65,
        177.37,
        191.43,
        203.82,
        209.92,
    ]:
        cym(s, 1.84, 0.28, True)
    for s in [12, 52, 76.5, 150, 168, 192, 204, 210]:
        cym(s, 3.4, 0.24)
    for s in [11.52, 31.94, 51.48, 75.96, 125.36, 132.95, 149.99, 161.74, 177.38, 199.75, 209.97]:
        roll(s, 0.75, 0.86)


def effects():
    for s in [
        2.19,
        8,
        12,
        17,
        25,
        32,
        34.1,
        41.87,
        49.23,
        51.5,
        56,
        59.2,
        65.1,
        74,
        76.5,
        117,
        118.1,
        121.3,
        125.4,
        129.42,
        133,
        135.5,
        139.54,
        142.17,
        144.5,
        150,
        152.54,
        155.49,
        160.97,
        166.29,
        168,
        173,
        177.5,
        181.4,
        186.3,
        192.23,
        194.55,
        197.26,
        201.7,
        205.6,
        210,
    ]:
        big = s in [
            2.19,
            12,
            34.1,
            41.87,
            49.23,
            51.5,
            76.5,
            118.1,
            129.42,
            135.5,
            142.17,
            150,
            152.54,
            155.49,
            160.97,
            168,
            192.23,
            197.26,
            205.6,
            210,
        ]
        if s in [168, 177.5, 181.4, 186.3]:
            bolt(s, 1.16 if s == 168 else 0.98)
        else:
            slam(s, 0.94 if big else 0.43, big)
        swoosh(s, 1.08 if big else 0.64, 0.428 if big else 0.246, -1 if int(s) % 2 else 1)
    for s in [
        12,
        17,
        27.08,
        39.7,
        47.17,
        51.61,
        59.2,
        67.5,
        72.94,
        74,
        119.74,
        126.68,
        138,
        152.49,
        166.35,
        168.1,
        177.51,
        192.38,
        205.62,
        210,
    ]:
        ring(s, 0.69)
    for s in [
        18.52,
        19.55,
        20.57,
        21.59,
        35.7,
        44.15,
        60.13,
        60.56,
        61,
        61.43,
        61.86,
        62.3,
        69.02,
        70.42,
        71.94,
        72.83,
        73.77,
        121.32,
        126.06,
        133.25,
        133.6,
        139.45,
        150.82,
        153.8,
        158.56,
        166.27,
        180.04,
        183.24,
        194.53,
        206.1,
        206.32,
    ]:
        swoosh(s, 0.37, 0.22, pitch=1.26)
        inst(s, 81, 1.12, 0.063, "lyre", 0.42, 0.71)
    for s in [26.2, 27.04, 67.44, 68.98, 70.4, 71.93, 72.82, 73.74, 138.01, 177.41]:
        for n in range(4):
            crack(s + 0.029 * n, 0.12, 0.13)
    for s in [12, 51.5, 133, 144.5, 168, 177.5, 192, 210]:
        swoosh(s, 2.72, 0.367, pitch=0.65)


def reverb(x, channel):
    t = sec(3.42)
    ir = noise(t, 150, 6600) * np.exp(-t * 2.61) * (1 - np.exp(-t * 28)) * (t > 0.03)
    ir = ir / np.linalg.norm(ir) * 0.65
    for a, g in [(0.039, 0.22), (0.074, 0.19), (0.143, 0.16), (0.22, 0.12), (0.46, 0.064)]:
        ir[int(R * a * U(0.9, 1.17))] += g
    return sig.oaconvolve(x, ir, mode="full")[: len(x)]


if __name__ == "__main__":
    score()
    tide_music()
    effects()
    finales()
    for j in range(2):
        M[:, j] += reverb(0.76 * V[:, j] + 0.24 * V[:, 1 - j], j)
    for n, x in [("score", M), ("fx", FX)]:
        print(n, np.max(abs(x)), np.mean(x**2) ** 0.5)
        sf.write("work/" + n + ".wav", x, R, subtype="FLOAT")
