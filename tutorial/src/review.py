"""Check the actual master, cue intervals, A/V alignment, media and player manifest."""

import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

import av
import imageio_ffmpeg
import numpy as np
import soundfile as sf
from PIL import Image

from assets import DIN, base, hei, song
from cut import mark
from notes import start
from voices import ROOT, clean, script

stage = "--stage" in sys.argv or "--install" in sys.argv
folder = ROOT / "dist" if stage else Path("output")
docs = ROOT if stage else Path(".")
index = ROOT / "tutorial.js" if stage else Path("../public/tutorial.js")
master = folder / "video.mp4"
rows = json.loads((ROOT / "timeline.json").read_text())
chapters = json.loads((ROOT / "index.json").read_text())
project = json.loads((docs / "project.json").read_text())
dry, hz = sf.read(folder / "narration.wav", dtype="float32")
assert hz == 48000 and len(dry) == rows[-1]["stop"] * 1600 and np.abs(dry).max() < 0.98
assert 300 <= len(dry) / hz <= 900
assert all(Path(s["url"]).is_file() for s in project["sources"])
srt = []
bounds = []
prev = 0
dur = []
speed = []
source = script()
assert len(rows) == len(source)
for row, s in zip(rows, source):
    assert all(row[k] == v for k, v in s.items()) and row["begin"] == prev and prev < row["stop"]
    prev = row["stop"]
    assert len(row["text"]) == len(row["cues"])
    for text, (a, b) in zip(row["text"], row["cues"]):
        assert row["begin"] <= round(a * 30) < round(b * 30) <= row["stop"]
        assert not bounds or round(bounds[-1][1] * 1000) <= round(a * 1000)
        assert np.abs(dry[round(a * hz) : round(b * hz)]).max() > 0.05
        srt.append(f"{len(srt) + 1}\n{mark(a)} --> {mark(b)}\n{text}\n")
        bounds.append((a, b))
        dur.append(b - a)
        speed.append(len(text) / (b - a))
        cue = project["shots"][len(bounds) - 1]
        assert cue["text"] == text and cue["cue"] == {"start": a, "end": b}
assert "\n".join(srt) == (folder / "video.zh-CN.srt").read_text()
assert len(bounds) == len(project["shots"]) and min(dur) > 1 and max(speed) < 8
assert [c["time"] for c in chapters] == [
    start(r) for i, r in enumerate(rows) if not i or r["ch"] != rows[i - 1]["ch"]
]
jscode = index.read_text()
assert len(chapters) == 7
for c in chapters:
    for sec, label in [[c["time"], c["title"]], *c["items"]]:
        assert f"[{sec}, '{label}'" in jscode
        assert sec in [start(r) for r in rows if r["title"] == c["title"]]
for file, expected in [
    ("cover-4x3.png", (1600, 1200)),
    ("cover-16x9.png", (1920, 1080)),
    ("poster.jpg", (1920, 1080)),
    ("cover-xiaohongshu.png", (1080, 1440)),
]:
    im = Image.open(folder / file)
    im.load()
    assert im.size == expected
with master.open("rb") as f:
    assert b"moov" in f.read(1048576)
seconds = prev / 30
video = av.open(str(master))
v = video.streams.video[0]
a = video.streams.audio[0]
assert v.codec_context.name == "h264" and v.cctx.width == 1920 and v.cctx.height == 1080
assert v.cctx.pix_fmt == "yuv420p" and float(v.average_rate) == 30
assert a.codec_context.name == "aac" and a.cctx.rate == 48000
assert abs(a.duration * a.time_base - seconds) < 0.04
assert abs(v.duration * v.time_base - seconds) < 0.001
v.cctx.thread_type = "AUTO"
i = 0
samples = ROOT / "checks"
samples.mkdir(exist_ok=True)
for j, frame in enumerate(video.decode(v)):
    assert abs(frame.time - j / 30) < 0.0001
    if i < len(rows) and j >= (rows[i]["begin"] + rows[i]["stop"]) // 2:
        if i % 20 == 0:
            sheet = Image.new("RGB", (1088, 765))
        tile = frame.reformat(272, 153, format="rgb24").to_image()
        sheet.paste(tile, (i % 4 * 272, i % 20 // 4 * 153))
        if i % 20 == 19 or i == len(rows) - 1:
            sheet.save(samples / f"final{i // 20}.jpg", quality=92)
        i += 1
assert j + 1 == prev and i == len(rows)
video.close()
print(j + 1, "video frames decoded", len(bounds), "cues", flush=True)
# Decode the final AAC stream separately. Compare the waveform at every subtitle
# with the dry dialogue to catch offset, mute and truncation.
decoded = samples / "aac.wav"
meter = subprocess.run(
    [
        imageio_ffmpeg.get_ffmpeg_exe(),
        "-y",
        "-hide_banner",
        "-nostats",
        "-i",
        str(master),
        "-vn",
        "-af",
        "ebur128=peak=true",
        "-ac",
        "1",
        "-ar",
        "48000",
        "-c:a",
        "pcm_f32le",
        str(decoded),
    ],
    capture_output=True,
    text=True,
    check=True,
).stderr.split("Summary:")[-1]
lufs = float(re.search(r"I:\s+([-\d.]+) LUFS", meter)[1])
peak = float(re.search(r"Peak:\s+([-\d.]+) dBFS", meter)[1])
mix, rate = sf.read(decoded, dtype="float32")
assert rate == hz and abs(len(mix) - len(dry)) <= 1024 and peak < 0
similarity = []
for a, b in bounds:
    x, y = round(a * hz), round(b * hz)
    u, v = dry[x:y], mix[x:y]
    similarity.append(float(np.sum(u * v) / np.sqrt(np.sum(u * u) * np.sum(v * v))))
assert min(similarity) > 0.86, min(similarity)


def digest(p):
    with p.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


assets = {}
for sub in ("cards", "takes", "voice"):
    paths = (
        sorted((ROOT / sub).glob("*"))
        if sub != "voice"
        else sorted({Path(r["file"]).with_suffix(ext) for r in rows for ext in [".mp3", ".jsonl"]})
    )
    assets[sub] = {
        "count": len(paths),
        "sha256": hashlib.sha256(
            "\n".join(f"{p.name} {digest(p)}" for p in paths).encode()
        ).hexdigest(),
    }
art = [base / (n + ".webp") for n in ("olympus", "athena", "title")]
files = {
    **{
        str(p): p
        for p in [
            *Path("src").glob("*.*"),
            *map(Path, [song, hei, DIN]),
            *art,
            ROOT / "timeline.json",
            ROOT / "scenes.json",
            ROOT / "mix.wav",
        ]
    },
    **{"output/" + p.name: p for p in folder.glob("*") if p.is_file()},
    "../public/tutorial.js": index,
    **{n: docs / n for n in ["script.md", "storyboard.md", "project.json"]},
}
qa = {
    "duration": round(seconds, 6),
    "width": 1920,
    "height": 1080,
    "fps": 30,
    "video": "H.264 yuv420p",
    "audio": "AAC mono 48000 Hz",
    "frames_decoded": prev,
    "audio_samples_decoded": len(mix),
    "faststart": True,
    "bytes": master.stat().st_size,
    "shots": i,
    "captions": len(bounds),
    "min_caption_seconds": round(min(dur), 3),
    "max_chars_per_second": round(max(speed), 2),
    "min_cue_audio_correlation": round(min(similarity), 4),
    "spoken_chars": sum(len(clean("".join(r["spoken"]))) for r in rows),
    "loudness_lufs": lufs,
    "peak_dbtp": peak,
    "chapters": chapters,
    "assets": assets,
    "sha256": {f: digest(p) for f, p in sorted(files.items())},
}
(docs / "qa.json").write_text(json.dumps(qa, ensure_ascii=False, indent=2) + "\n")
print({k: v for k, v in qa.items() if k not in ("sha256", "chapters", "assets")})

if "--install" in sys.argv:
    # Each URL stays available while the corresponding file is replaced.
    import shutil

    for dest in [
        "output/" + n
        for n in (
            "cover-4x3.png",
            "cover-16x9.png",
            "cover-xiaohongshu.png",
            "narration.wav",
            "publication.md",
            "video.zh-CN.srt",
            "poster.jpg",
            "video.mp4",
        )
    ] + ["project.json", "script.md", "storyboard.md", "../public/tutorial.js", "qa.json"]:
        src = files[dest] if dest != "qa.json" else ROOT / "qa.json"
        staging = ROOT / ("checked-" + src.name)
        shutil.copyfile(src, staging)
        assert digest(staging) == digest(src)
        staging.replace(dest)
