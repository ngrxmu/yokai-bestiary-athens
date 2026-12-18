"""Render live UI sequences, tabletop motion diagrams and title shots into one timebase."""

import sys, math, os, subprocess, json
from pathlib import Path
from functools import lru_cache
import numpy as np, cv2
from PIL import Image, ImageFont, ImageDraw, ImageFilter
import imageio_ffmpeg

cv2.setNumThreads(2)
base = Path("../../public/art")
W, H = 1920, 1080
gold = "#ffdf96"
white = "#fff5dc"
blue = "#8ee5ff"
song = "/System/Library/Fonts/Supplemental/Songti.ttc"
hei = "/System/Library/Fonts/STHeiti Medium.ttc"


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


@lru_cache(12)
def art_bg(n):
    bg = cv2.imread(str(base / "olympus.webp"))
    bn = {112: 105, 114: 108}.get(n, n)
    hero = cv2.imread(str(base / f"card-{bn}.webp"))
    bg = zoom(bg, 1.1)
    hi = cv2.resize(hero, (1110, 1388), interpolation=cv2.INTER_CUBIC)[:1080]
    hi = cv2.GaussianBlur(hi, (15, 15), 4)
    bg[:, :1110] = cv2.addWeighted(hi, 0.79, bg[:, :1110], 0.21, 0)
    x = np.arange(W) / W
    y = np.arange(H)[:, None] / H
    light = (
        0.3
        + 0.43 * np.exp(-((x - 0.17) ** 2 * 21 + (y - 0.26) ** 2 * 9))
        + 0.15 * np.exp(-((x - 0.75) ** 2 * 12 + (y - 0.5) ** 2 * 10))
    )
    return np.uint8(bg * light[:, :, None] + [16, 8, 1])


names = {
    114: ("海皇鳞铠", "海洋   /   天级神器"),
    23: ("宙斯", "雷霆   /   天穹之王"),
    61: ("尤瑞艾莉", "大地   /   戈耳工"),
    17: ("贪金狮鹫", "雷霆   /   电弧"),
    33: ("克拉肯", "海洋   /   深海巨兽"),
    112: ("星穹雷刃", "雷霆   /   天级神器"),
    41: ("锻炉独眼巨人", "烈焰   /   铸灵"),
    80: ("克洛诺斯", "神明   /   时间泰坦"),
    68: ("美杜莎", "大地   /   蛇发女妖"),
    81: ("冥界骸骨兵", "冥府   /   冥响"),
}


@lru_cache(16)
def nameplate(n, cap):
    im = Image.new("RGBA", (1060, 500))
    d = ImageDraw.Draw(im)
    s, tag = names[n]
    label(d, (98, 74), tag, 41, blue, "lm", True)
    label(d, (88, 220), s, min(145, 900 // len(s)), gold, "lm", stroke=3)
    d.line((100, 339, 900, 339), fill="#f4c678a8", width=2)
    d.polygon([(96, 339), (105, 330), (114, 339), (105, 348)], fill=gold)
    label(d, (104, 413), cap, 52, white, "lm")
    return sprite(im)


@lru_cache(16)
def words(s, sz, cl=gold):
    f = font(sz)
    im = Image.new("RGBA", (int(f.getlength(s)) + 45, sz * 2))
    label(ImageDraw.Draw(im), (im.width / 2, im.height / 2), s, sz, cl, stroke=2)
    return sprite(im)


def dial(o, x, y, rad, t):
    for r in [rad, rad + 8, rad - 41]:
        cv2.circle(o, (x, y), r, (75, 134, 182), 1, cv2.LINE_AA)
    for j in range(96):
        a = j * math.pi / 48 + t * 0.14

        def pt(r):
            return int(x + math.cos(a) * r), int(y + math.sin(a) * r)

        cv2.line(
            o,
            pt(rad - 4),
            pt(rad - (35 if j % 4 == 0 else 12)),
            (97, 160, 201),
            2 if j % 4 == 0 else 1,
            cv2.LINE_AA,
        )
        if j % 12 == 0:
            cv2.circle(o, pt(rad + 8), 6, (150, 220, 251), -1, cv2.LINE_AA)


def art(n, r, t, u):
    o = zoom(art_bg(n), 1 + 0.09 * u, 0.1, 0.32)
    a = ease(t / 0.67)
    dial(o, 1400, 516, 448, t)
    particles(o, t)
    place(
        o,
        card(n),
        1400 + 310 * (1 - a),
        520 + 12 * math.sin(t * 2),
        0.88 + 0.085 * u,
        a,
    )
    place(o, nameplate(n, r["label"]), 601 - 110 * (1 - a), 548, 1, a)
    return o


@lru_cache(None)
def bg(name):
    return cv2.imread(str(base / (name + ".webp")))


def diagram(k, t, u):
    o = cv2.convertScaleAbs(zoom(bg("olympus"), 1.05 + 0.08 * u), alpha=0.42)
    particles(o, t)
    if k == "bracket":
        for j in [0, 1]:
            y = 325 + 340 * j
            for i in [0, 1]:
                x = 253 + i * 364
                v = ease((t - 0.14 * (i + j * 2)) / 0.64)
                place(o, card(-1), x, y, 0.31, v)
                cv2.circle(o, (x, y), 78, (19, 13, 7), -1, cv2.LINE_AA)
                cv2.circle(o, (x, y), 78, (142, 191, 231), 2, cv2.LINE_AA)
                place(o, words("#" + str([[1, 4], [2, 3]][j][i]), 76), x, y, 1, v)
            place(o, words("对", 44), 435, y)
            v = ease((t - 0.74 - j * 0.23) / 0.85)
            cv2.line(
                o, (750, y), (int(750 + 366 * v), y), (131, 198, 244), 4, cv2.LINE_AA
            )
            place(o, words("胜者", 52), 1212, y, 1, v)
            cv2.line(o, (1310, y), (1404, y), (131, 198, 244), 4)
            cv2.line(o, (1404, y), (1404, int(y + (494 - y) * v)), (131, 198, 244), 4)
        place(o, words("决赛", 89), 1620, 494, 1, ease((t - 2) / 0.62))
        return o
    n = 33 if "33" in k else 112
    rise = k == "rise33"
    relay = k == "relay112"
    first, last = (
        ("牌底", "牌顶")
        if rise
        else ("牌顶", "牌底")
        if n == 33
        else ("归手", "下位角色")
        if relay
        else ("手牌", "牌库")
    )
    for xx, s in [(414, first), (1506, last)]:
        place(o, words(s, 54), xx, 185)
        for j in [2, 1, 0]:
            place(
                o,
                card(41 if relay and xx == 1506 else -1),
                xx + j * 5,
                552 + j * 6,
                0.66,
            )
    a = ease((u - 0.16) / 0.59)
    cv2.line(o, (655, 555), (1260, 555), (123, 184, 240), 2)
    if not relay:
        place(
            o,
            card(n),
            415 + a * 1090,
            555 - math.sin(math.pi * a) * 116,
            0.67 + 0.09 * math.sin(math.pi * a),
        )
    else:
        place(o, card(112), 414, 552, 0.67)
        for j in range(2):
            v = ease((u - j * 0.31) / 0.5)
            place(
                o,
                words("＋3", 78),
                660 + 745 * v,
                451 + 126 * j,
                0.94,
                math.sin(v * math.pi),
            )
        place(o, words("4  →  10 攻", 58), 958, 728, 1, ease((u - 0.58) * 5))
    if not relay:
        cap = (
            "6 / 8  →  7 / 9"
            if rise
            else "4 / 6  →  6 / 8"
            if n == 33
            else "器灵   7 / 4"
        )
        place(o, words(cap, 64), 960, 726, 1, ease((u - 0.37) * 5))
    return o


@lru_cache(None)
def title_art():
    im = Image.open(base / "title.webp").convert("RGBA")
    return sprite(im)


def title(t, u):
    o = zoom(bg("athena"), 1 + 0.075 * u, 0.77, 0.3)
    o[:, :812] = cv2.convertScaleAbs(o[:, :812], alpha=0.78)
    particles(o, t)
    a = ease(t / 0.73)
    # The game title is designed for screen blending.
    logo = cv2.resize(
        title_art()[:, :, :3],
        None,
        fx=0.385 + 0.045 * (1 - a),
        fy=0.385 + 0.045 * (1 - a),
    )
    ly, lx = logo.shape[:2]
    dest = o[425 - ly // 2 : 425 - ly // 2 + ly, 501 - lx // 2 : 501 - lx // 2 + lx]
    cv2.addWeighted(dest, 1, logo, a, 0, dest)
    place(o, words("雅  典  篇", 72), 500, 612, 1, ease((t - 0.22) / 0.68))
    place(
        o,
        words("诸 神 轮 转    ·    v3.3", 36, white),
        500,
        723,
        1,
        ease((t - 0.52) / 0.67),
    )
    return o


def hud(row, teaser):
    key = row["key"]
    top = Image.new("RGBA", (W, 121), (3, 11, 22, 0))
    d = ImageDraw.Draw(top)
    for y in range(120):
        d.line((0, y, W, y), fill=(4, 13, 27, round(245 * min(1, (120 - y) / 25))))
    if key != "title":
        label(d, (80, 50), "妖怪图鉴   /   雅典篇", 39, gold, "lm")
        if not teaser:
            label(d, (515, 51), "◆   " + row["chapter"], 30, "#accfe4", "lm", True)
        if not key.startswith("art"):
            label(d, (1835, 50), row["label"], 42, white, "rm")
        d.line((66, 94, 1854, 94), fill="#ffce7790", width=2)
    else:
        top = Image.new("RGBA", (W, 121))
    bottom = Image.new("RGBA", (W, 202), (0, 0, 0, 0))
    d = ImageDraw.Draw(bottom)
    for y in range(202):
        d.line((0, y, W, y), fill=(1, 8, 19, min(244, int(2.3 * y))))
    sz = 52
    while font(sz, True).getlength(row["text"]) > 1740:
        sz -= 1
    sub = Image.new("RGBA", (W, 125))
    d = ImageDraw.Draw(sub)
    label(d, (960, 60), row["text"], sz, "#fff9e9", "mm", True, 2)
    return sprite(top), sprite(bottom), sprite(sub)


# The cut-ins show the actual post-packet state. Keep the VS readout
# unobscured until the original game animation and damage number have landed.
accents = {
    5: ("穿透", "5"),
    7: ("穿透", "3"),
    9: ("击破", "×3"),
    14: ("剩余防御", "9"),
    15: ("剩余防御", "5"),
    16: ("剩余防御", "4"),
    18: ("胜利", "耗尽"),
    20: ("顺延", "1"),
    22: ("溢出", "1"),
    24: ("反伤", "2"),
    29: ("结界", "＋1"),
    32: ("巨兽登场", "7 / 9"),
    34: ("敌方防御", "−2"),
    39: ("归手技", "×2"),
    42: ("攻击力", "10"),
    48: ("换守", "6 / 6"),
    51: ("造成伤害", "11"),
    53: ("摆渡", "×2"),
    55: ("反击", "2"),
    65: ("雷荷", "＋1"),
    66: ("雷荷", "＋3"),
    67: ("钱袋", "＋1"),
}


@lru_cache(32)
def medallion(a, b):
    im = Image.new("RGBA", (402, 402))
    d = ImageDraw.Draw(im)
    for radius, color, w in [
        (192, "#e6bd695e", 2),
        (181, "#eacf87be", 2),
        (168, "#ffc2796f", 1),
    ]:
        d.ellipse(
            (201 - radius, 201 - radius, 201 + radius, 201 + radius),
            fill="#07152ef2" if radius == 181 else None,
            outline=color,
            width=w,
        )
    for k in range(32):
        th = math.pi * k / 16
        x = 201 + 176 * math.cos(th)
        y = 201 + 176 * math.sin(th)
        d.ellipse([x - 2, y - 2, x + 2, y + 2], fill=gold)
    label(d, (201, 126), a, 37, blue)
    label(d, (201, 238), b, 96 if len(b) < 4 else 72, gold, stroke=2)
    return sprite(im)


def render(r, teaser, step=1):
    key = r["key"]
    top, bottom, sub = hud(r, teaser)
    num = r["stop"] - r["begin"]
    is_clip = Path("work/takes/" + key + "-0.jpg").exists() and r["id"] not in (
        1,
        17,
        67,
    )
    showcase = key in [
        "draft",
        "roster",
        "market",
        "relics",
        "unsealed",
        "pack",
        "menu",
        "trial",
    ]
    for f in range(0, num, step):
        t = f / 30
        u = f / num
        if key == "title":
            o = title(t, u)
        elif key.startswith("art"):
            o = art(int(key[3:]), r, t, u)
        elif key in ("route33", "rise33", "route112", "relay112", "bracket"):
            o = diagram(key, t, u)
        else:
            if is_clip and f < 39:
                frame = take(key + "-" + str(f))
            elif is_clip and f < 47:
                frame = cv2.addWeighted(
                    take(key + "-38"), (47 - f) / 9, take(key), (f - 38) / 9, 0
                )
            else:
                frame = take(key)
            if showcase:
                z = 1 + 0.105 * u
                py = 0.46
                px = 0.5
            else:
                z = 1.01 + (0.15 if r["id"] % 2 else 0.085) * u
                py = 0.2 if key != "fin" else 0.9
                px = 0.48 + 0.12 * math.sin(r["id"] * 3.6)
            o = zoom(frame, z, px, py)
        if r["id"] in accents:
            fade = ease((t - 1.29) / 0.34) * ease((num - f) / 9)
            if fade > 0:
                place(
                    o, medallion(*accents[r["id"]]), 960, 454, 0.84 + 0.08 * fade, fade
                )
        place(o, top, 960, 60)
        place(o, bottom, 960, 979)
        if r["cue"][0] - 0.05 <= (f + r["begin"]) / 30 <= r["cue"][1] + 0.045:
            place(o, sub, 960, 975)
        if (
            f < 5
            and r["id"] > 1
            and key
            in ("shock", "second", "third", "snake", "thunder", "title", "fire", "dive")
        ):
            o = cv2.convertScaleAbs(
                o, alpha=1 + 0.12 * (1 - f / 5), beta=34 * (1 - f / 5)
            )
        yield o


if __name__ == "__main__":
    prefix = sys.argv[1]
    quality = sys.argv[2]
    rows = json.load(open("work/" + prefix + ".json"))
    if quality == "preview":
        rows = rows[:9]
    step = 5 if quality == "draft" else 1
    quick = quality in ("draft", "preview")
    dst = "work/" + prefix + "-" + quality + ".mp4"
    cmd = [
        imageio_ffmpeg.get_ffmpeg_exe(),
        "-loglevel",
        "error",
        "-y",
        "-f",
        "rawvideo",
        "-s",
        "960x540" if quick else "1920x1080",
        "-pix_fmt",
        "bgr24",
        "-r",
        str(30 // step),
        "-i",
        "-",
        "-pix_fmt",
        "yuv420p",
        "-an",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast" if quick else "fast",
        "-crf",
        "22" if quick else "18",
    ]
    if not quick and prefix == "video":
        cmd += ["-maxrate", "2150k", "-bufsize", "4200k"]
    enc = subprocess.Popen(cmd + [dst], stdin=subprocess.PIPE)
    prev = None
    for r in rows:
        for i, o in enumerate(render(r, prefix == "teaser", step)):
            if quick:
                o = cv2.resize(o, (960, 540))
            i *= step
            if i < 6 and prev is not None:
                a = ease(i / 6)
                o = cv2.addWeighted(o, a, prev, 1 - a, 0)
            if r["stop"] == rows[-1]["stop"] and i > r["stop"] - r["begin"] - 17:
                o = cv2.convertScaleAbs(
                    o, alpha=max(0, (r["stop"] - r["begin"] - i) / 17)
                )
            enc.stdin.write(o.tobytes())
        prev = o
        print(r["id"], r["key"], flush=True)
    enc.stdin.close()
    assert enc.wait() == 0
