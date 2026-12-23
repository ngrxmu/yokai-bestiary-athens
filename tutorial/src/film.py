"""Render the captured game, timing demonstrations and overlays from the narration."""

import argparse
import json
import subprocess
import time
from functools import lru_cache

import cv2 as cv
import imageio_ffmpeg
import numpy as np

from stage import (
    AMBER,
    AQUA,
    DARK,
    IVORY,
    clamp,
    ease,
    illustrate,
    lettering,
    marker,
    opening,
    put,
    seats,
    shell,
    show_sub,
    smooth,
    stars,
    take,
)
from targets import focus, shield, sword
from voices import ROOT


def targets(key, r):
    return focus[r["label"]] if r["label"] in focus else focus[key]


def blend_focus(r, boxes, f):
    j = marker(r, f)
    ix = min(len(boxes) - 1, j)
    origin = (
        round(r["cues"][j][0] * 30)
        if len(r["marks"]) == len(r["cues"])
        else r["begin"] + round((r["stop"] - r["begin"]) * j / len(r["marks"]))
    )
    age = max(0, (f - origin) / 30)
    t = smooth(age / 0.68)
    a = boxes[ix - 1] if ix else (176, 99, 300, 160, 1.0)
    b = boxes[ix]
    return j, b, age, t, tuple(m + (n - m) * t for m, n in zip(a, b))


@lru_cache(None)
def clip(key):
    return (ROOT / "takes" / f"{key}-0.jpg").exists()


def pointer(out, x, y, age, color):
    pulse = age % 1.6
    radius = int(11 + 28 * pulse)
    if pulse < 1:
        cv.circle(out, (x, y), radius, (29, 25, 19), 5, cv.LINE_AA)
        cv.circle(out, (x, y), radius, color, 3, cv.LINE_AA)
    pts = np.array([[0, 0], [14, 43], [21, 28], [36, 51], [43, 46], [29, 25], [46, 24]], np.int32) + [
        x,
        y,
    ]
    cv.fillPoly(out, [pts.astype("i")], (255, 255, 255), cv.LINE_AA)
    cv.polylines(out, [pts.astype("i")], True, (20, 18, 12), 3, cv.LINE_AA)


def ui(out, r, f, key):
    local = f - r["begin"]
    active = clip(key) and local < 39
    view = key
    step = marker(r, f)
    if key == "list" and step == 0:
        view = "select"
    if key == "analysis" and step == 0:
        view = "bought"
    if key == "lock" and step == 1:
        view = "lockReady"
    if key == "late" and step >= 2:
        view = "guarantee"
    if r["label"] == "神器的取舍" and step == 0:
        view = "forgeShop"
    im = take(f"{key}-{local}" if active else view)
    iw, ih = im.shape[1], im.shape[0]
    j, box, age, progress, current = blend_focus(r, targets(key, r), f)
    xx, yy, ww, hh, z = current
    dst = out[117:921, 184:1736]
    dh, dw = dst.shape[:2]
    z = min(z, 335 / ww, 187 / hh) if z > 1.05 else z
    ratio = max(dh / ih, dw / iw) * z
    h = iw * ratio / 352
    x0 = max(dw - iw * ratio, min(0, dw / 2 - h * xx))
    y0 = max(dh - ih * ratio, min(0, dh / 2 - h * yy))
    cv.warpAffine(
        im,
        np.array([[ratio, 0, x0], [0, ratio, y0]], float),
        (dw, dh),
        dst,
        borderMode=cv.BORDER_REPLICATE,
    )
    a, b, w, g, _ = box
    x, y = round(x0 + a * h), round(y0 + b * h)
    l, t = max(2, round(x - w * h / 2)), max(2, round(y - g * h / 2))
    p, q = min(dw - 3, round(x + w * h / 2)), min(dh - 3, round(y + g * h / 2))
    if progress > 0.55 and p > l and q > t:
        hollow = dst[t:q, l:p].copy()
        cv.convertScaleAbs(dst, dst, alpha=1 - 0.36 * clamp((progress - 0.55) * 3))
        dst[t:q, l:p] = hollow
        cv.rectangle(dst, (l, t), (p, q), AMBER, 2, cv.LINE_AA)
        for i, k, d, e in [(l, t, 1, 1), (l, q, 1, -1), (p, q, -1, -1), (p, t, -1, 1)]:
            cv.line(dst, (i, k), (i + 26 * d, k), AQUA, 5, cv.LINE_AA)
            cv.line(dst, (i, k), (i, k + 26 * e), AQUA, 5, cv.LINE_AA)
        if (
            key
            in (
                "menu",
                "select",
                "trial",
                "list",
                "firstPick",
                "dice",
                "turn",
                "attack",
                "swap",
                "start",
                "nymph",
                "siren",
                "choose",
                "arsenal",
                "fetch",
                "miss",
                "market",
                "inter",
                "draft",
                "analysis",
                "exhausted",
                "roster",
                "order",
                "advantage",
                "return",
                "lock",
                "detail",
                "late",
            )
            and (g < 28 or (key in ("nymph", "siren") and step == 1))
            and w < 100
            and box not in (sword, shield)
            and not (key == "choose" and not step)
        ):
            pointer(dst, x + round(w * h * 0.37), y + round(g * h * 0.33), age, AQUA)
    cv.rectangle(out, (182, 115), (1737, 922), AMBER, 2)
    badge = lettering(r["marks"][j], 37, IVORY, "sans", 564)
    w = badge.shape[1] // 2 + 33
    bx = 188 + w if a >= 176 else 1732 - w
    by = 866 if b < 94 else 171
    if progress > 0.12:
        bx = round(bx + (1 - progress) * 60 * (1 if a < 176 else -1))
        cv.rectangle(out, (bx - w, by - 39), (bx + w, by + 39), DARK, -1)
        cv.rectangle(out, (bx - w, by - 39), (bx + w, by + 39), AMBER, 2)
        put(out, badge, bx, by)


def draw(bg, r, f):
    out = bg.copy()
    typ, key = r["key"].split(":")
    if typ == "ui":
        ui(out, r, f, key)
    else:
        stars(out, f)
        if typ == "hook":
            opening(out, r, f)
        elif typ == "seat":
            seats(out, r, f, key)
        else:
            illustrate(out, r, f, typ, key)
    show_sub(out, r, f)
    if f < 10:
        cv.convertScaleAbs(out, out, alpha=ease(f / 10))
    if r["key"] == "ui:practice" and r["stop"] - f < 25:
        cv.convertScaleAbs(out, out, alpha=smooth((r["stop"] - f) / 25))
    return out


def render(rows, step, file):
    duration = rows[-1]["stop"] / 30
    args = [
        "-c:v",
        "libx264",
        "-threads",
        "7",
        "-g",
        "150",
        "-pix_fmt",
        "yuv420p",
        "-preset",
        "fast",
        "-crf",
        "18",
        "-maxrate",
        "815k",
        "-bufsize",
        "4600k",
    ]
    if step > 1:
        args = ["-c:v", "libx264", "-preset", "ultrafast", "-crf", "20", "-pix_fmt", "yuv420p"]
    cmd = [
        imageio_ffmpeg.get_ffmpeg_exe(),
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "bgr24",
        "-s",
        "1920x1080" if step == 1 else "960x540",
        "-r",
        str(30 / step),
        "-i",
        "-",
        "-i",
        str(ROOT / "mix.wav"),
        "-t",
        str(duration),
        *args,
        "-af",
        "volume=4dB,alimiter=limit=0.825:attack=5:release=80:level=false:latency=1",
        "-c:a",
        "aac",
        "-b:a",
        "112k",
        "-ar",
        "48000",
        "-movflags",
        "+faststart",
        str(file),
    ]
    stream = subprocess.Popen(cmd, stdin=subprocess.PIPE, bufsize=2097152 * 4)
    start = time.monotonic()
    f = 0
    try:
        for r in rows:
            bg = shell(r, 7)
            while f < r["stop"]:
                out = draw(bg, r, f)
                if step > 1:
                    out = cv.resize(out, (960, 540), interpolation=cv.INTER_AREA)
                stream.stdin.write(out.data)
                f += step
            print(r["id"], r["label"], f, round(time.monotonic() - start, 1), flush=True)
    finally:
        stream.stdin.close()
        assert stream.wait() == 0
    print(file, duration, file.stat().st_size)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--draft", action="store_true")
    parser.add_argument("--preview-shots", type=int)
    opt = parser.parse_args()
    rows = json.loads((ROOT / "timeline.json").read_text())[: opt.preview_shots]
    render(
        rows,
        10 if opt.draft else 1,
        ROOT
        / ("draft.mp4" if opt.draft else "preview.mp4" if opt.preview_shots else "dist/video.mp4"),
    )
