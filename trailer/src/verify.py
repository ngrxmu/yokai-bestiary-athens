import hashlib
import json
import os
import re
import subprocess
import sys
from pathlib import Path

import av
import imageio_ffmpeg
from PIL import Image

from timeline import DURATION, FPS

root = Path("output")
ff = os.environ.get("FF") or imageio_ffmpeg.get_ffmpeg_exe()


def checkvideo(filename, dims):
    inline = filename == "athens-trailer.mp4"
    path = (Path("work") if inline else root) / filename
    rate = 15 if inline else FPS
    frames = DURATION * rate
    with av.open(path) as f:
        v = f.streams.video[0]
        a = f.streams.audio[0]
        dur = float(v.duration * v.time_base)
        count = v.frames
        chapters = f.chapters()
        expected = re.findall(r"START=(\d+)\nEND=(\d+)\ntitle=([^\n]+)", Path("src/chapters.txt").read_text())
        assert len(chapters) == len(expected) > 0
        for actual, (start, end, label) in zip(chapters, expected, strict=True):
            assert actual["start"] == int(start) and actual["end"] == int(end)
            assert actual["metadata"]["title"] == label
        assert int(expected[-1][1]) == DURATION * 1000
        if filename == "video-share.mp4":
            assert path.stat().st_size < 50 * 1024 * 1024
        if inline:
            assert path.stat().st_size < 10_000_000
        assert v.frames == frames and v.average_rate == rate and dur == DURATION
        assert abs(float(a.duration * a.time_base) - DURATION) < 0.05
        assert v.codec_context.name == "h264" and v.cctx.pix_fmt == "yuv420p"
        assert (
            a.codec_context.name == "aac" and a.cctx.sample_rate == 48000 and a.cctx.layout.name == "stereo"
        )
        assert (v.cctx.width, v.cctx.height) == dims
    out = subprocess.run(
        [
            ff,
            "-nostdin",
            "-hide_banner",
            "-nostats",
            "-xerror",
            "-i",
            str(path),
            "-vf",
            "blackdetect=d=0.32:pix_th=0.08,freezedetect=d=3:n=-54dB",
            "-af",
            "ebur128=peak=true:framelog=verbose",
            "-progress",
            "pipe:1",
            "-f",
            "null",
            "-",
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    Path("work/" + filename + ".qa").write_text(out.stderr)
    assert f"frame={frames}" in out.stdout and "progress=end" in out.stdout
    summary = out.stderr.split("Summary:")[-1]
    loud = float(re.findall(r"I:\s*(-?[\d.]+) LUFS", summary)[-1])
    peak = float(re.findall(r"Peak:\s*(-?[\d.]+) dBFS", summary)[-1])
    assert peak < 0 and -18 < loud < -10
    black = [l for l in out.stderr.splitlines() if "black_start" in l or "freeze_" in l]
    return dict(
        file=filename,
        frames=count,
        chapters=len(chapters),
        dimensions=dims,
        duration=dur,
        frame_rate=rate,
        lufs=loud,
        true_peak=peak,
        flags=black,
    )


def timestamp(seconds):
    minutes, remainder = divmod(round(seconds * 1000), 60000)
    second, millisecond = divmod(remainder, 1000)
    return f"{minutes // 60:02d}:{minutes % 60:02d}:{second:02d},{millisecond:03d}"


def sha(p):
    h = hashlib.sha256()
    with p.open("rb") as f:
        for b in iter(lambda: f.read(1048576), b""):
            h.update(b)
    return h.hexdigest()


if __name__ == "__main__":
    result = []
    for name, d in [
        ("video.mp4", (1920, 1080)),
        ("video-share.mp4", (1280, 720)),
        ("athens-trailer.mp4", (704, 396)),
    ]:
        if len(sys.argv) > 1 and name != sys.argv[1]:
            continue
        result.append(checkvideo(name, d))
        print(result[-1], flush=True)
    assert result, "Unknown video filename"
    for stem, d in [("16x9", (1920, 1080)), ("4x3", (1600, 1200)), ("xiaohongshu", (1080, 1440))]:
        im = Image.open(root / ("cover-" + stem + ".png"))
        assert im.size == d
        im.verify()
    sub = (root / "video.zh-CN.srt").read_text().strip().split("\n\n")
    cues = json.load(open("work/cues.json"))
    script = json.load(open("src/lines.json"))
    assert len(sub) == len(cues) == len(script)
    assert [s[3] for s in script] == [q["text"] for q in cues]
    end = 0
    for i, (q, t) in enumerate(zip(cues, sub)):
        assert t.splitlines()[-1] == q["text"]
        start, stop = q["sub"]
        assert end <= start < stop <= DURATION
        assert start == q["cue"]["start"] < q["cue"]["end"] <= stop
        assert t.splitlines()[1] == " --> ".join(timestamp(x) for x in (start, stop))
        end = stop
    assert (root / "narration.wav").stat().st_size >= 48000 * DURATION * 3
    if len(sys.argv) > 1:
        sys.exit(0)
    files = [
        p
        for p in root.glob("*")
        if p.is_file() and p.suffix not in [".json", ".DS_Store"] and not p.name.startswith(".")
    ]
    files.append(Path("work/athens-trailer.mp4"))
    files += (
        list(Path("src").glob("*.*"))
        + [Path("project.json"), Path("work/cues.json")]
        + list(Path("work/takes").glob("*.*"))
        + list(Path("work/cards").glob("*.png"))
        + list(Path("work/voice").glob("*mp3"))
    )
    files += [
        Path("../public/art/" + s + ".webp")
        for s in ["title", "athena", "olympus"] + [str("card-" + str(i)) for i in range(122, 128)]
    ]
    files += [
        Path("/System/Library/Fonts/Supplemental/Songti.ttc"),
        Path("/System/Library/Fonts/STHeiti Medium.ttc"),
        Path("/System/Library/Fonts/Supplemental/Times New Roman.ttf"),
    ]
    data = dict(videos=result, captions=len(sub), sha256={str(p): sha(p) for p in sorted(files)})
    Path("qa.json").write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
