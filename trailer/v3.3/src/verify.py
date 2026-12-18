"""Check both encoded cuts against the edited timeline and regenerated shot frames."""

import hashlib, json, subprocess, re
from pathlib import Path
from tempfile import TemporaryDirectory
import numpy as np
import sys, cv2, imageio_ffmpeg, soundfile as sf
from film import render, song, hei, font
from cut import mark


def digest(path):
    with Path(path).open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def group(patterns):
    paths = sorted(
        set(p for glob in patterns for p in Path().glob(glob) if p.is_file())
    )
    assert paths, patterns
    entries = {str(p): digest(p) for p in paths}
    return {
        "count": len(paths),
        "sha256": hashlib.sha256(
            json.dumps(entries, sort_keys=True).encode()
        ).hexdigest(),
    }


def check(name, edit):
    path = "output/" + name + ".mp4"
    rows = edit["shots"]
    last = 0
    text = ""
    targets = {}
    for j, r in enumerate(rows):
        a, b = r["cue"]
        assert r["begin"] == last and last / 30 <= a < b <= r["stop"] / 30
        last = r["stop"]
        text += f"{j + 1}\n{mark(a)} --> {mark(b)}\n{r['text']}\n\n"
        assert font(38, True).getlength(r["text"]) <= 1740
        targets[r["begin"] + int((last - r["begin"]) * 0.46)] = r
    assert text == Path("output/" + name + ".zh-CN.srt").read_text()
    with TemporaryDirectory() as directory:
        subprocess.run(
            [
                sys.executable,
                "src/decode.py",
                path,
                directory,
                str(last),
                *map(str, targets),
            ],
            check=True,
        )
        errors = []
        for count, row in targets.items():
            # One frame per scene away from the six-frame crossfade.
            it = render(row, name == "teaser", count - row["begin"])
            next(it)
            original = next(it)
            actual = np.load(Path(directory) / f"{count}.npy")
            error = sum(cv2.mean(cv2.absdiff(original, actual))[:3]) / 3
            assert error < 10, (row["id"], error)
            errors.append(error)
        assert len(errors) == len(rows)
    output = subprocess.run(
        [
            imageio_ffmpeg.get_ffmpeg_exe(),
            "-hide_banner",
            "-xerror",
            "-i",
            path,
            "-vn",
            "-af",
            "ebur128=peak=true",
            "-f",
            "null",
            "-",
        ],
        capture_output=True,
        check=True,
    )
    summary = output.stderr.decode().split("Summary:")[-1]
    lufs = float(re.search(r"I:\s+([-\d.]+) LUFS", summary)[1])
    peak = float(re.search(r"Peak:\s+([-\d.]+) dBFS", summary)[1])
    assert -22 < lufs < -13 and peak < -1
    return dict(
        sha256=digest(path),
        frames=last,
        duration=last / 30,
        shots=len(rows),
        max_frame_mae=round(max(errors), 3),
        lufs=lufs,
        true_peak_db=peak,
    )


data = json.load(open("project.json"))
report = {k: check(k, data[k]) for k in ("teaser", "video")}
for k, w, h in [("16x9", 1920, 1080), ("4x3", 1600, 1200), ("xiaohongshu", 1080, 1440)]:
    assert cv2.imread("output/cover-" + k + ".png").shape[:2] == (h, w)
track = sf.info("output/narration.wav")
assert track.samplerate == 48000 and track.frames == data["video"]["frames"] * 1600
report["outputs"] = {str(p): digest(p) for p in sorted(Path("output").glob("*"))}
report["inputs"] = {
    "sources": group(
        [
            "src/*",
            "../src/score.py",
            "../src/timeline.py",
            "project.json",
            "../requirements.txt",
        ]
    ),
    "design": group(["../../design/athens_*.json", "../../雅典篇规则手册.md"]),
    "engine": group(["../../engine/*.mjs", "../../scripts/duel.mjs"]),
    "ui": group(["../../public/*.css", "../../public/*.js", "../../public/index.html"]),
    "art": group(["../../public/art/*.webp"]),
    "capture": group(["work/takes/*.jpg", "work/cards/*.png", "work/scenes.json"]),
    "sound": group(["work/voice/*.mp3", "work/*-mix.wav", "work/teaser.wav"]),
    "edit": group(["work/voice.json", "work/video.json", "work/teaser.json"]),
    "fonts": {path: digest(path) for path in (hei, song)},
}
Path("qa.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n")
print(json.dumps({k: report[k] for k in ("video", "teaser")}, indent=2))
