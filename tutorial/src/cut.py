"""Frame-locked chapter/shot boundaries; burn-in and SRT share word-boundary times."""

import json
import math
from itertools import pairwise

import numpy as np
import soundfile as sf
from scipy import signal

from voices import ROOT

R = 48000
FPS = 30
S = R // FPS


def mark(t):
    x = round(t * 1000)
    return f"{x // 3600000:02}:{x // 60000 % 60:02}:{x // 1000 % 60:02},{x % 1000:03}"


def assemble(rows):
    here = 0
    spoken = []
    captions = []
    for i, r in enumerate(rows):
        x, hz = sf.read(r["file"])
        v = signal.resample_poly(x[r["start"] : r["end"]], R, hz)
        v = signal.sosfilt(signal.butter(2, 65, "highpass", fs=R, output="sos"), v)
        v *= min(0.79 / max(abs(v).max(), 1e-5), 0.118 / np.sqrt(np.mean(v**2)))
        v[:340] *= np.linspace(0, 1, 340)
        v[-960:] *= np.linspace(1, 0, 960)
        new = i == 0 or rows[i - 1]["ch"] != r["ch"]
        end = i + 1 == len(rows)
        lead = 0.38 if new else 0.065
        tail = (
            1.42
            if end
            else 0.47
            if r["ch"] != rows[i + 1]["ch"]
            else 0.32
            if r["text"][-1].endswith(("？", "！"))
            else 0.145
        )
        if r["key"] == "ui:quiz":
            tail = 1.1
        at = here / FPS + lead
        spoken.append((round(at * R), v))
        finish = math.ceil((at + len(v) / R + tail) * FPS)
        r.update(begin=here, stop=finish, cues=[])
        bounds = r["boundaries"]
        for j, ((a, b), text) in enumerate(zip(bounds, r["text"])):
            z = at - r["start"] / hz
            x = (
                max(here / FPS, z + a - 0.060)
                if j == 0
                else z + max(a - 0.07, (a + bounds[j - 1][1]) / 2)
            )
            y = (
                min(finish / FPS, z + b + 0.22)
                if j + 1 == len(bounds)
                else z + min(b + 0.31, max(bounds[j + 1][0] - 0.07, (b + bounds[j + 1][0]) / 2))
            )
            cue = [round(x, 4), round(y, 4)]
            r["cues"].append(cue)
            captions.append(f"{len(captions) + 1}\n{mark(cue[0])} --> {mark(cue[1])}\n{text}\n\n")
        here = finish
    dry = np.zeros(here * S, "f")
    for t, x in spoken:
        dry[t : t + len(x)] = x
    return dry, "".join(captions)


def score(rows, dry):
    # Original modal lyre, bowed fifths, percussion and short action accents.
    rng = np.random.default_rng(823)
    mix = np.zeros_like(dry)

    def stamp(at, tone):
        a = round(at * R)
        if a >= 0 and a < len(mix):
            k = min(len(tone), len(mix) - a)
            mix[a : a + k] += tone[:k]

    def t(n):
        return np.arange(round(R * n)) / R

    def note(start, midi, vol, d=2.7, pad=False):
        u = t(d)
        f = 440 * 2 ** ((midi - 69) / 12)
        a = u * math.tau * f
        if pad:
            x = np.sin(a + 0.13 * np.sin(u * 6)) + 0.36 * np.sin(a * 1.999) + 0.23 * np.sin(a * 3.003)
            env = np.sin(math.pi * u / d) ** 1.6
        else:
            x = (
                np.sin(a)
                + 0.32 * np.sin(2.002 * a)
                + 0.17 * np.sin(3.006 * a)
                + 0.09 * np.sin(4.004 * a) * np.exp(-6 * u)
            )
            env = (1 - np.exp(-180 * u)) * np.exp(-4 * u / d) * np.minimum(1, (d - u) * 15)
        stamp(start, x * vol * env)

    def boom(at, vol):
        u = t(1.3)
        stamp(
            at,
            vol
            * np.sin(math.tau * (54 * u - 4.4 * np.exp(-18 * u)))
            * np.minimum(1, 200 * u)
            * np.exp(-4.9 * u),
        )

    def swipe(at, vol):
        u = t(0.28)
        n = signal.sosfilt(
            signal.butter(2, [300, 3100], btype="bandpass", fs=R, output="sos"),
            rng.standard_normal(len(u)),
        )
        stamp(at, n * vol * np.sin(u / 0.28 * math.pi) ** 2)

    starts = [
        r["begin"] / FPS for i, r in enumerate(rows) if i == 0 or r["ch"] != rows[i - 1]["ch"]
    ] + [len(dry) / R]
    for ch, (a, b) in enumerate(pairwise(starts)):
        boom(a, 0.092)
        for j, m in enumerate(
            ([50, 57, 62, 65], [53, 60, 65, 69], [55, 62, 67, 69], [45, 52, 57, 64])[ch % 4]
        ):
            note(a + 0.12 * j, m, 0.038)
        chords = [
            (38, 45, 53, 57),
            (34, 41, 50, 53),
            (36, 43, 52, 55),
            (33, 40, 50, 52),
            (38, 45, 53, 57),
            (41, 48, 55, 60),
        ]
        step = [0.77, 0.87, 0.78, 0.71, 0.83, 0.85, 0.72][ch]
        for k, beat in enumerate(np.arange(a, b - 0.7, step * 4)):
            chord = chords[(k + ch * 2) % 6]
            if k % 9 not in (6, 7):
                for midi in chord[:3]:
                    note(beat, midi, 0.0078, step * 5.55, True)
            if k % 6 not in (2, 5):
                for j in [0, 2, 3] if k % 3 else [0, 1.5, 2, 3.5]:
                    midi = chord[(k + int(j)) % 4] + (12 if k % 4 else 24)
                    note(beat + step * j, midi, 0.010, 1.9)
                boom(beat, 0.021)
    for r in rows:
        a = r["begin"] / FPS
        if r["key"] in [
            "ui:hit",
            "ui:takeover",
            "ui:stone",
            "ui:beast",
            "ui:thunder",
            "ui:finish",
            "ui:pierce",
            "ui:secondForge",
        ]:
            swipe(a, 0.067)
            boom(a + 0.26, 0.102)
        if r["key"] == "seat:boom":
            boom(r["cues"][-1][0], 0.175)
        if r["key"] in ["ui:correct", "ui:finish", "ui:beast", "ui:charge", "ui:rebirth"]:
            for j, n in enumerate([62, 69, 74]):
                note(a + 0.2 + j * 0.13, n, 0.044, 2)
    # Soft sidechain keeps dialogue forward without abruptly gating the score.
    envelope = np.sqrt(np.mean(dry.reshape((-1, S)) ** 2, axis=1))
    gain = 0.61 + 0.39 * np.exp(-18 * np.convolve(envelope, np.ones(25) / 25, "same"))
    mix.reshape((-1, S))[:] *= gain[:, None]
    mix[-R:] *= np.linspace(1, 0, R)
    return np.clip(dry + mix, -0.965, 0.965)


def main():
    rows = json.loads((ROOT / "voice.json").read_text())
    dry, subs = assemble(rows)
    (ROOT / "dist").mkdir(exist_ok=True)
    (ROOT / "dist/video.zh-CN.srt").write_text(subs.rstrip() + "\n")
    sf.write(ROOT / "dist/narration.wav", dry, R)
    sf.write(ROOT / "mix.wav", score(rows, dry), R)
    (ROOT / "timeline.json").write_text(json.dumps(rows, ensure_ascii=False, indent=2))
    print(
        len(rows),
        "shots",
        len(dry) / R,
        "sec",
        sum(len("".join(x["text"])) for x in rows),
        "characters",
    )


if __name__ == "__main__":
    main()
