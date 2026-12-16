import json
import sys
from pathlib import Path

import numpy as np
import parselmouth
import scipy.signal as sig
import soundfile as sf
from parselmouth.praat import call

from timeline import DURATION

R = 48000


def rms(x):
    return np.sqrt(np.mean(x * x)) + 1e-8


def norm(x):
    return x / (np.max(np.abs(x)) + 1e-9)


def tim(s):
    m = round(s * 1000)
    return f"{m // 3600000:02}:{m // 60000 % 60:02}:{m // 1000 % 60:02},{m % 1000:03}"


def delivery(x, r, row):
    # Raise stressed syllables more than unstressed ones. PSOLA keeps timing
    # and the speaker's formants independent of the pitch curve.
    lift = {
        16: 0.40,
        23: 0.27,
        24: 0.24,
        34: 0.39,
        35: 0.42,
        36: 0.47,
        38: 0.39,
        39: 0.71,
        40: 0.57,
        46: 0.32,
        49: 0.56,
        50: 0.55,
        53: 0.52,
        55: 0.81,
        57: 0.40,
        60: 0.47,
        61: 1.14,
        63: 0.48,
        64: 0.68,
        65: 0.74,
        66: 0.94,
        67: 0.28,
        70: 1.0,
        71: 0.85,
        72: 0.48,
        73: 0.95,
        75: 0.74,
        76: 1.1,
    }.get(row["i"], 0)
    if not lift:
        return x
    manip = call(parselmouth.Sound(x, r), "To Manipulation", 0.008, 67, 329)
    tier = call(manip, "Extract pitch tier")
    dur = len(x) / r
    curve = f"0.19 + 0.075 * sin(pi * x / {dur}) + 0.045 * sin(3 * pi * x / {dur})"
    call(tier, "Formula", f"min(340, self * (1 + {lift} * ({curve})) + {lift} * (self-96) * 0.10)")
    call([tier, manip], "Replace pitch tier")
    y = call(manip, "Get resynthesis (overlap-add)").values[0]
    push = sig.sosfilt(sig.butter(2, [680, 3370], fs=r, btype="bandpass", output="sos"), y)
    return y + lift * (0.42 * push + 0.09 * np.tanh(3.5 * y))


def make():
    cues = json.load(open("work/vo.json"))
    track = np.zeros(DURATION * R, dtype="f")
    lines = []
    for i, row in enumerate(cues):
        x, r = sf.read(row["file"], dtype="float32")
        if x.ndim > 1:
            x = x.mean(axis=1)
        b = np.flatnonzero(np.abs(x) > 0.004)
        a = max(0, b[0] - int(r * 0.048))
        z = min(len(x), b[-1] + int(r * 0.09))
        x = sig.resample_poly(delivery(x[a:z], r, row), R, r)
        x = sig.sosfilt(sig.butter(2, 69, fs=R, btype="highpass", output="sos"), x)
        x = x + 0.172 * sig.sosfilt(sig.butter(1, [95, 240], fs=R, btype="bandpass", output="sos"), x)
        x = norm(x)
        env = sig.sosfilt(sig.butter(1, 15, fs=R, output="sos"), np.abs(x))
        x = x * (0.05 + np.roll(env, -220)) ** (-0.36)
        x = 0.14 * x / rms(x)
        x = np.tanh(x * 1.12) * 0.93
        x[:512] *= np.linspace(0, 1, 512)
        x[-2500:] *= np.linspace(1, 0, 2500)
        on = round(row["at"] * R)
        off = on + len(x)
        margin = (cues[i + 1]["at"] if i + 1 < len(cues) else DURATION) - off / R
        if margin < 0.20:
            print("check gap", i, row["text"], round(margin, 3))
        assert margin >= 0, row["text"]
        track[on:off] += x
        row["cue"] = {"start": on / R, "end": round(off / R, 4)}
        end = min(off / R + 0.155, off / R + max(0, margin - 0.045))
        row["sub"] = [on / R, round(end, 4)]
        lines.append(f"{i + 1}\n{tim(on / R)} --> {tim(end)}\n" + row["text"] + "\n")
        if "list" in sys.argv:
            print(i, round(on / R, 2), round(off / R, 2), row["text"])
    json.dump(cues, open("work/cues.json", "w"), ensure_ascii=False, indent=2)
    sf.write("output/narration.wav", track, R, subtype="PCM_24")
    Path("output/video.zh-CN.srt").write_text("\n".join(lines))


if __name__ == "__main__":
    make()
