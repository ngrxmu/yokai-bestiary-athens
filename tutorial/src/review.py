"""Collect scene samples in running order and verify audio, captions and timing."""

import json, numpy as np, sys
from pathlib import Path
from cut import mark
import soundfile as sf
import av
from PIL import Image

draft = "--draft" in sys.argv
prefix = "draft" if draft else "final"
rows = json.load(open("work/video.json"))
video = av.open("work/draft.mp4" if draft else "output/video.mp4")
v = video.streams.video[0]
assert v.cctx.codec.name == "h264" and v.cctx.width == 1920 and v.cctx.height == 1080
assert float(v.average_rate) == (3 if draft else 30)
audio = video.streams.audio[0]
assert audio.cctx.codec.name == "aac" and audio.cctx.rate == 48000
assert abs(audio.duration * audio.time_base - rows[-1]["stop"] / 30) < 0.1
srt = ""
at = 0
for i, row in enumerate(rows):
    a, b = row["cue"]
    assert row["begin"] == at and at / 30 <= a < b <= row["stop"] / 30
    at = row["stop"]
    srt += f"{i + 1}\n{mark(a)} --> {mark(b)}\n{row['text']}\n\n"
assert srt.rstrip() + "\n" == Path("output/video.zh-CN.srt").read_text()
track, hz = sf.read("output/narration.wav")
assert len(track) == round(at * hz / 30)
assert abs(track).max() < 0.99
for r in rows:
    a, b = (round(t * hz) for t in r["cue"])
    assert abs(track[a:b]).max() > 0.1
    if r == rows[0] or r["chapter"] != chapter:
        chapter = r["chapter"]
        print(round(r["begin"] / 30, 2), chapter)
i = 0
for j, frame in enumerate(video.decode(v)):
    if i < len(rows) and frame.time >= sum(rows[i]["cue"]) / 2:
        if i % 20 == 0:
            sheet = np.zeros((1125, 1600, 3), np.uint8)
        tile = frame.reformat(400, 225, format="rgb24").to_ndarray()
        x, y = 400 * (i % 4), 225 * ((i % 20) // 4)
        sheet[y : y + 225, x : x + 400] = tile
        if i % 20 == 19 or i + 1 == len(rows):
            Image.fromarray(sheet).save(f"work/{prefix}{i // 20}.jpg", quality=94)
        i += 1
assert i == len(rows)
assert j + 1 == (at + 9) // 10 if draft else j + 1 == at
print(j + 1, "frames decoded", i, "shots", round(at / 30, 3), "s")

if not draft:
    import hashlib
    from assets import song, hei, base

    def fingerprint(file):
        return hashlib.sha256(Path(file).read_bytes()).hexdigest()

    files = [
        f
        for folder in ["src", "output", "work/cards", "work/takes"]
        for f in sorted(Path(folder).iterdir())
        if f.is_file()
    ]
    files += [
        Path(s)
        for s in [
            "work/scenes.json",
            "work/video.json",
            "work/mix.wav",
            song,
            hei,
            "project.json",
            "requirements.txt",
        ]
    ]
    files += [base / "olympus.webp"]
    files += sorted(set(Path(r["file"]) for r in rows))
    for name, dims in [
        ("16x9", (1920, 1080)),
        ("4x3", (1600, 1200)),
        ("xiaohongshu", (1080, 1440)),
    ]:
        with Image.open("output/cover-" + name + ".png") as im:
            assert im.size == dims
    report = dict(
        video="H.264 1920×1080 30fps",
        audio="AAC 48000 Hz",
        frames=j + 1,
        cues=i,
        duration=at / 30,
        sha256={str(f): fingerprint(f) for f in files},
    )
    Path("qa.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n")
