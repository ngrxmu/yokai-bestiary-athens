"""Render live UI sequences, tabletop motion diagrams and title shots into one timebase."""

import sys, math, subprocess, json
from pathlib import Path
from functools import lru_cache
import numpy as np, cv2
from PIL import Image, ImageFont, ImageDraw, ImageFilter
import imageio_ffmpeg
from assets import base, song, hei

cv2.setNumThreads(2)
W, H = 1920, 1080
gold = "#ffdf96"
white = "#fff5dc"
blue = "#8ee5ff"


@lru_cache(None)
def font(size, sans=False):
    return ImageFont.truetype(hei if sans else song, size)


def label(d, pos, s, size, fill=white, anchor="mm", sans=False, stroke=1):
    d.text(
        pos,
        s,
        font=font(size, sans),
        fill=fill,
        anchor=anchor,
        stroke_width=stroke,
        stroke_fill="#061121",
    )


def sprite(im):
    return cv2.cvtColor(np.asarray(im), cv2.COLOR_RGBA2BGRA)


def place(out, img, x, y, scale=1, alpha=1):
    if scale != 1:
        img = cv2.resize(img, None, fx=scale, fy=scale, interpolation=cv2.INTER_LINEAR)
    h, w = img.shape[:2]
    x = round(x - w / 2)
    y = round(y - h / 2)
    u, v = max(0, x), max(0, y)
    dest = out[v : y + h, u : x + w]
    if dest.size == 0:
        return
    src = img[v - y : v - y + dest.shape[0], u - x : u - x + dest.shape[1]]
    cv2.blendLinear(
        src[:, :, :3],
        dest,
        src[:, :, 3].astype("f") * (alpha / 255),
        1 - src[:, :, 3].astype("f") * (alpha / 255),
        dest,
    )


@lru_cache(maxsize=12)
def card(n):
    return cv2.imread(f"work/cards/{n}.png", -1)


def ease(t):
    return 1 - (1 - max(0, min(1, t))) ** 3


def zoom(bg, z, px=0.5, py=0.5):
    h, w = bg.shape[:2]
    a = max(w / W, h / H)
    k = max(W / w, H / h) * z
    return cv2.warpAffine(
        bg,
        np.array([[k, 0, -(k * w - W) * px], [0, k, -(k * h - H) * py]], "f"),
        (W, H),
        flags=cv2.INTER_LINEAR,
        borderMode=cv2.BORDER_REPLICATE,
    )


@lru_cache(maxsize=10)
def take(name):
    f = cv2.imread("work/takes/" + name + ".jpg")
    assert f is not None, name
    return f


def particles(out, t, cx=0):
    for k in range(44):
        a = math.sin(k * 258.33)
        x = int((k * 86.51 + 24 * math.sin(k + t * 0.9) + cx) % W)
        y = int((k * 57.7 - (35 + 15 * a) * t) % H)
        r = round(1.55 + 1.25 * math.sin(k * 8 + t * 2.3))
        if r:
            cv2.circle(out, (x, y), r, (109, 192, 240), -1, cv2.LINE_AA)


def background():
    raw = zoom(cv2.imread(str(base / "olympus.webp")), 1.04)
    raw = cv2.GaussianBlur(raw, (17, 17), 5)
    y, x = np.mgrid[0:H, 0:W]
    light = 0.1 + 0.48 * np.exp(-(((x - 960) / 920) ** 2 + ((y - 405) / 445) ** 2))
    return Image.fromarray(np.uint8(raw[:, :, ::-1] * light[:, :, None] + [4, 12, 24]))


focus = {
    1: (165, 587, 397, 671),
    2: (800, 408, 1120, 610),
    3: (761, 315, 1162, 691),
    4: (1480, 305, 1770, 696),
    5: (90, 895, 1274, 1044),
    11: (1030, 794, 1488, 917),
    12: (398, 163, 1520, 434),
    15: (795, 381, 1123, 620),
    16: (1190, 558, 1500, 674),
    18: (802, 417, 1129, 594),
    21: (460, 570, 703, 673),
    23: (63, 884, 1220, 1055),
    24: (471, 865, 1054, 1049),
    26: (1405, 119, 1650, 183),
    29: (435, 552, 760, 697),
    42: (555, 939, 925, 1030),
    48: (1170, 554, 1494, 679),
    54: (423, 866, 780, 1051),
    56: (421, 855, 915, 1069),
    60: (625, 857, 978, 1063),
    61: (978, 915, 1142, 1002),
    62: (469, 851, 1244, 1052),
    63: (463, 856, 1060, 1062),
    64: (412, 866, 889, 1061),
    69: (78, 303, 950, 751),
    72: (1468, 338, 1825, 530),
    73: (1512, 964, 1846, 1061),
    79: (530, 173, 691, 422),
}


def layer(bg, row, chapters):
    im = bg.copy()
    d = ImageDraw.Draw(im)
    chapter = row["chapter"]
    label(
        d,
        (91, 51),
        "雅典篇     /     %02d    %s" % (chapters.index(chapter) + 1, chapter),
        36,
        gold,
        "lm",
    )
    label(d, (1831, 51), row["label"].split(" / ")[0], 38, white, "rm", True)
    d.line((91, 92, 1829, 92), "#866642", 2)
    d.line((91, 979, 1829, 979), "#866642", 2)
    assert font(43, True).getlength(row["text"]) < 1820, row
    label(d, (960, 1027), row["text"], 43, white, "mm", True, 2)
    return cv2.cvtColor(np.asarray(im), cv2.COLOR_RGB2BGR)


def live(out, row, frame, rel, first):
    k = row["key"]
    animated = first and frame < 39 and Path("work/takes/" + k + "-0.jpg").exists()
    a = take(k + "-" + str(frame) if animated else k)
    full = k in [
        "menu",
        "trial",
        "seaTrial",
        "roster",
        "draft",
        "pack",
        "unsealed",
        "relics",
        "market",
    ]
    top = 0 if full else 90
    h = 866
    w = round(a.shape[1] * h / (a.shape[0] - top))
    x = (W - w) // 2
    out[103 : 103 + h, x : x + w] = cv2.resize(
        a[top:], (w, h), interpolation=cv2.INTER_AREA
    )
    cv2.rectangle(out, (x - 2, 101), (x + w + 1, 970), (105, 156, 205), 2, cv2.LINE_AA)
    if row["id"] in focus and frame > 9:
        x1, y1, x2, y2 = focus[row["id"]]
        ratio = w / 1920
        a, b, c, d = (
            round(x + x1 * ratio),
            round(103 + (y1 - top) * ratio),
            round(x + x2 * ratio),
            round(103 + (y2 - top) * ratio),
        )
        n = round(45 * ease((frame - 9) / 18) + 4 * math.sin(rel * 14))
        for px, py, dx, dy in [
            (a, b, 1, 1),
            (a, d, 1, -1),
            (c, b, -1, 1),
            (c, d, -1, -1),
        ]:
            cv2.line(out, (px, py), (px + n * dx, py), (122, 225, 255), 5, cv2.LINE_AA)
            cv2.line(out, (px, py), (px, py + n * dy), (122, 225, 255), 5, cv2.LINE_AA)


def prepare(sheet, row):
    left, right = row["key"].split(":")
    title, a, b = row["label"].split(" / ")
    im = Image.fromarray(sheet[:, :, ::-1])
    d = ImageDraw.Draw(im)
    if left in ("slots", "round"):
        label(d, (960, 248), title, 94, gold)
        label(d, (515, 823), a, 62, white, "mm", True)
        label(d, (1405, 823), b, 62, blue, "mm", True)
        d.line((830, 823, 1075, 823), "#ffc880", 3)
        d.polygon([(1075, 812), (1075, 834), (1100, 823)], gold)
    else:
        label(d, (960, 385), a, 54, gold, "mm", True)
        label(d, (960, 675), b, 56, blue, "mm", True)
        d.line((735, 528, 1185, 528), "#755735", 3)
    sheet[:] = np.asarray(im)[:, :, ::-1]


@lru_cache(None)
def chip(s, selected):
    im = Image.new("RGBA", (250, 285))
    d = ImageDraw.Draw(im)
    fill = ["#142437", "#22485b", "#8a342e"][selected]
    stroke = ["#486580", gold, "#ffac8c"][selected]
    d.rounded_rectangle(
        (10, 20, 240, 265), radius=19, fill=fill, outline=stroke, width=4
    )
    d.line((60, 57, 190, 57), stroke, 3)
    label(d, (125, 142), s, 68 if len(s) < 4 else 48, white, "mm", True)
    d.line((60, 227, 190, 227), stroke, 3)
    return sprite(im)


def motion(out, row, f, t):
    left, right = row["key"].split(":")
    particles(out, f / 30)
    if left == "round":
        items = {
            "6": ["R" + str(i + 1) for i in range(6)],
            "30": ["+" + str(i * 5) for i in range(1, 7)],
            "4": ["R1", "R2", "R3", "R4", "R5", "R6"],
            "1": ["1 vs 4", "2 vs 3"],
            "2": ["半决赛", "决赛", "冠军"],
        }[right]
        for j, s in enumerate(items):
            u = ease((t - 0.5 * j / len(items)) * 8)
            x = 960 + (j - (len(items) - 1) / 2) * (255 if len(items) == 6 else 413)
            on = right != "4" or j in [1, 3]
            if right == "2" and j < 2:
                cv2.arrowedLine(
                    out,
                    (round(x + 155), 517),
                    (round(x + 245), 517),
                    (139, 219, 249),
                    5,
                    cv2.LINE_AA,
                    tipLength=0.24,
                )
            place(
                out,
                chip(s, int(on and u > 0.75)),
                x,
                517 + 40 * (1 - u),
                0.93 + 0.1 * u if len(items) == 6 else 1.24,
            )
    elif left == "slots":
        for i in range(10):
            k = ease(
                (
                    t
                    - (
                        0.05 + 0.47 * i / 9
                        if right == "9"
                        else 0.42
                        if i == 9
                        else -0.6
                    )
                )
                * 7
            )
            occupied = i < int(right)
            x = 204 + i * 168
            place(
                out,
                chip(str(i + 1), int(k > 0.55 and occupied) * (1 + int(i == 9))),
                x,
                514,
                0.62,
            )
            if occupied:
                place(out, card(-1), x, 470 + 28 * k, 0.236, k * 0.96)
        cv2.line(out, (1625, 389), (1625, 631), (114, 151, 249), 3)
    else:
        a, b = int(left), int(right)
        u = ease(f / 18)
        place(out, card(a), 398 - 36 * (1 - u), 532 - 4 * math.sin(t * 5), 0.923, u)
        v = ease((t - 0.18) * 3.6)
        end = 734 + round(450 * v)
        if v > 0:
            cv2.arrowedLine(
                out,
                (734, 528),
                (end, 528),
                (109, 196, 245),
                7,
                cv2.LINE_AA,
                tipLength=0.082,
            )
        if v < 1:
            place(
                out,
                card(-1),
                749 + 422 * v,
                528 - 60 * math.sin(v * math.pi),
                0.185,
                math.sin(v * math.pi),
            )
        w = ease((t - 0.31) * 6.8)
        place(
            out,
            card(b),
            1518 + 32 * (1 - w),
            532 + 7 * math.sin(t * 6),
            0.87 + 0.053 * w,
            0.42 + 0.58 * w,
        )


def render(path, rows, step=1):
    bg = background()
    chapters = list(dict.fromkeys(r["chapter"] for r in rows))
    command = [
        imageio_ffmpeg.get_ffmpeg_exe(),
        "-loglevel",
        "error",
        "-y",
        "-f",
        "rawvideo",
        "-s",
        "1920x1080",
        "-pix_fmt",
        "bgr24",
        "-r",
        str(30 // step),
        "-i",
        "-",
        "-i",
        "work/mix.wav",
        "-c:v",
        "libx264",
        "-threads",
        "6",
        "-preset",
        "veryfast",
        "-crf",
        "20",
        "-maxrate",
        "1300k",
        "-bufsize",
        "3500k",
        "-pix_fmt",
        "yuv420p",
        "-af",
        "volume=4.5dB",
        "-c:a",
        "aac",
        "-b:a",
        "112k",
        "-ac",
        "2",
        "-ar",
        "48000",
        "-shortest",
        "-movflags",
        "+faststart",
        path,
    ]
    p = subprocess.Popen(command, stdin=subprocess.PIPE)
    for i, r in enumerate(rows):
        print(i + 1, r["key"], flush=True)
        sheet = layer(bg, r, chapters)
        first = i == 0 or rows[i - 1]["key"] != r["key"]
        n = r["stop"] - r["begin"]
        is_live = ":" not in r["key"]
        if not is_live:
            prepare(sheet, r)
        for f in range((-r["begin"]) % step, n, step):
            out = sheet.copy()
            if is_live:
                live(out, r, f, f / n, first)
            else:
                motion(out, r, f, f / n)
            cv2.line(
                out,
                (91, 92),
                (91 + int(1738 * (r["begin"] + f) / rows[-1]["stop"]), 92),
                (157, 216, 255),
                3,
            )
            p.stdin.write(memoryview(out))
    p.stdin.close()
    assert p.wait() == 0


if __name__ == "__main__":
    rows = json.load(open("work/video.json"))
    if "--preview-shots" in sys.argv:
        render("work/preview.mp4", rows[:5])
    elif "--draft" in sys.argv:
        render("work/draft.mp4", rows, 10)
    else:
        render("output/video.mp4", rows)
