from pathlib import Path
import numpy as np
import soundfile as sf
import scipy.signal as sig
import json, sys

R = 48000
FPS = 30


def mark(t):
    m = int(round(t * 1000))
    return f"{m // 3600000:02}:{m // 60000 % 60:02}:{m // 1000 % 60:02},{m % 1000:03}"


def assemble():
    rows = json.load(open("work/voice.json"))
    prefix = "video"
    start = 0
    spoken = []
    for j, r in enumerate(rows):
        v, hz = sf.read(r["file"])
        v = v[r["start"] : r["end"]]
        v = sig.resample_poly(v, R, hz)
        v = sig.sosfilt(sig.butter(2, 68, btype="highpass", fs=R, output="sos"), v)
        v *= min(0.69 / (abs(v).max() + 1e-6), 0.121 / (np.mean(v**2) ** 0.5 + 1e-5))
        v[:400] *= np.linspace(0, 1, 400)
        v[-960:] *= np.linspace(1, 0, 960)
        lead = 0.09
        tail = 0.17
        if j == 0:
            lead = 0.48
        if j + 1 == len(rows):
            tail = 1.85
        elif rows[j + 1]["chapter"] != r["chapter"]:
            tail += 0.44
        at = start / FPS + lead
        dur = len(v) / R
        finish = int(np.ceil((at + dur + tail) * FPS))
        r.update(begin=start, stop=finish, cue=[round(at, 4), round(at + dur, 4)])
        spoken.append((round(at * R), v))
        start = finish
    n = round(start * R / FPS)
    track = np.zeros(n, "f")
    captions = ""
    for j, (r, (at, v)) in enumerate(zip(rows, spoken)):
        track[at : at + len(v)] = v
        captions += (
            f"{j + 1}\n{mark(r['cue'][0])} --> {mark(r['cue'][1])}\n{r['text']}\n\n"
        )
    Path("output/" + prefix + ".zh-CN.srt").write_text(captions.rstrip() + "\n")
    sf.write("output/narration.wav", track, R)
    for i, row in enumerate(rows):
        if i == 0 or rows[i - 1]["chapter"] != row["chapter"]:
            for offset, hz in enumerate([392, 587, 784]):
                a = int(R * (row["begin"] / FPS + 0.09 * offset))
                t = np.arange(R) / R
                note = (
                    np.sin(2 * np.pi * hz * t) + 0.32 * np.sin(4 * np.pi * hz * t)
                ) * 0.035
                track[a : a + R] += note * np.minimum(1, t * 160) * np.exp(-6 * t)
    sf.write("work/mix.wav", track, R)
    Path("work/" + prefix + ".json").write_text(
        json.dumps(rows, ensure_ascii=False, indent=2)
    )
    print(prefix, len(rows), round(n / R, 3), start)


if __name__ == "__main__":
    assemble()
