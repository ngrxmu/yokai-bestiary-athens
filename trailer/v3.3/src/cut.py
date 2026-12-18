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


def assemble(short=False):
    rows = json.load(open("work/voice.json"))
    prefix = "teaser" if short else "video"
    if short:
        rows = [
            rows[i - 1]
            for i in [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 26, 27, 30, 32, 49, 50, 51, 68, 69]
        ]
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
        lead = 0.12 if short else 0.19
        tail = 0.18 if short else 0.33
        if j == 0:
            lead = 0.48
        if r["key"] == "title":
            lead = 0.54
            tail = 1.12
        if j + 1 == len(rows):
            tail = 1.85
        elif rows[j + 1]["chapter"] != r["chapter"]:
            tail += 0.44
        if r["key"] in (
            "second",
            "third",
            "shock",
            "dog",
            "strike",
            "jump",
            "beast",
            "snake",
            "dive",
        ):
            lead += 0.14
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
    Path("output/" + prefix + ".zh-CN.srt").write_text(captions)
    sf.write("output/narration.wav" if not short else "work/teaser.wav", track, R)
    Path("work/" + prefix + ".json").write_text(
        json.dumps(rows, ensure_ascii=False, indent=2)
    )
    print(prefix, len(rows), round(n / R, 3), start)


if __name__ == "__main__":
    assemble()
    if len(json.load(open("work/voice.json"))) >= 69:
        assemble(True)
