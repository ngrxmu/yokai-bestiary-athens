"""Reusable tabletop animation primitives. Timeline input is in 30 fps frames."""

import math
from functools import lru_cache

import cv2 as cv
import numpy as np
from PIL import Image, ImageDraw, ImageFont

from assets import DIN, base, hei, song
from voices import ROOT

cv.setNumThreads(2)
W, H = 1920, 1080
GOLD = "#FFD48C"
IVORY = "#FFF6E4"
CYAN = "#8CE8EF"
RED = "#FF9179"
PALE = "#C4D3DF"
NAVY = "#081324"
DARK = (21, 13, 6)
AQUA = (232, 218, 103)
AMBER = (135, 204, 249)
RUBY = (109, 114, 247)


@lru_cache(None)
def face(n, style="song"):
    return ImageFont.truetype({"song": song, "sans": hei, "num": DIN}[style], int(n))


def write(d, x, y, s, size, color=IVORY, style="song", width=1770, anchor="mm", stroke=0):
    s = str(s)
    f = face(size, style)
    if f.getlength(s) > width:
        size = int(size * width / f.getlength(s))
        f = face(size, style)
    assert size >= 19, (s, size, width)
    d.text(
        (round(x), round(y)),
        s,
        font=f,
        anchor=anchor,
        fill=color,
        stroke_width=stroke,
        stroke_fill="#051021",
    )


def img2cv(im):
    return cv.cvtColor(np.asarray(im), cv.COLOR_RGBA2BGRA if im.mode == "RGBA" else cv.COLOR_RGB2BGR)


def clamp(t):
    return min(1, max(0, t))


def smooth(x):
    u = clamp(x)
    return u * u * (3 - 2 * u)


def ease(x):
    return 1 - (1 - clamp(x)) ** 3


@lru_cache(maxsize=52)
def card(n):
    im = cv.imread(str(ROOT / "cards" / f"{n}.png"), cv.IMREAD_UNCHANGED)
    assert im is not None, n
    return im[:860]


@lru_cache(maxsize=54)
def small(n, h):
    return cv.resize(card(n), (round(600 * h / 860), h), interpolation=cv.INTER_AREA)


@lru_cache(maxsize=18)
def take(k):
    im = cv.imread(str(ROOT / "takes" / (k + ".jpg")))
    assert im is not None, k
    return im


def put(out, src, x, y, opacity=1, scale=1):
    if opacity <= 0.005 or scale <= 0.01:
        return
    if abs(scale - 1) > 0.001:
        src = cv.resize(src, None, fx=scale, fy=scale)
    h, w = src.shape[:2]
    x, y = round(x - w * 0.5), round(y - h * 0.5)
    a, b = max(0, x), max(0, y)
    rx, ry = min(W, x + w), min(H, y + h)
    if a >= rx or b >= ry:
        return
    dst = out[b:ry, a:rx]
    crop = src[b - y : ry - y, a - x : rx - x]
    if crop.shape[2] == 4:
        alpha = crop[:, :, 3].astype(np.float32) * (opacity / 255.0)
        cv.blendLinear(cv.cvtColor(crop, cv.COLOR_BGRA2BGR), dst, alpha, 1 - alpha, dst)
    elif opacity < 1:
        cv.addWeighted(crop, opacity, dst, 1 - opacity, 0, dst)
    else:
        dst[:] = crop


@lru_cache(maxsize=196)
def lettering(txt, size, color=IVORY, style="song", width=1700):
    im = Image.new("RGBA", (width + 30, round(size * 1.8 + 16)))
    d = ImageDraw.Draw(im)
    write(d, im.width * 0.5, im.height * 0.5, txt, size, color, style, width, "mm", 1)
    box = im.getbbox()
    return img2cv(im.crop(box))


def text(out, x, y, s, size, color=IVORY, style="song", width=1700, opacity=1, scale=1):
    put(out, lettering(str(s), size, color, style, width), x, y, opacity, scale)


def stars(out, f):
    for k in range(38):
        y = int(894 - (37 * k + f * (0.5 + 0.31 * math.sin(k * 44))) % 765)
        x = int(55 + (k * 179 + 16 * math.sin(k + f * 0.026)) % 1810)
        r = round(1 + math.sin(k * 4 + f * 0.069))
        if r:
            cv.circle(out, (x, y), r, AMBER, -1, cv.LINE_AA)


@lru_cache(maxsize=4)
def backdrop(name):
    src = Image.open(base / (name + ".webp")).convert("RGB").resize((W, H), Image.Resampling.LANCZOS)
    a = np.asarray(src).astype("f")
    y, x = np.ogrid[:H, :W]
    v = 0.27 + 0.38 * np.exp(-(((x - 960) / 790) ** 2) - ((y - 418) / 380) ** 2)
    v *= np.clip((952 - y) / 170, 0, 1) * np.clip(y / 210, 0.05, 1)
    shade = np.clip(a * v[..., None] + np.array([4, 12, 25]), 0, 255).astype("uint8")
    return Image.fromarray(shade)


def shell(r, chapters):
    im = backdrop("olympus").copy()
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, W, 102), fill="#071324")
    write(d, 75, 53, "雅 典 篇", 32, GOLD, "song", anchor="lm")
    d.line((245, 30, 245, 74), "#886C49", 2)
    write(d, 284, 53, f"{r['ch']:02d}   {r['title']}", 32, PALE, "sans", anchor="lm")
    write(d, 960, 51, r["label"], 47, IVORY, "song", 710)
    for j in range(7):
        x = 1432 + j * 60
        if j + 1 == r["ch"]:
            d.polygon([(x, 42), (x + 10, 52), (x, 62), (x - 10, 52)], GOLD)
        else:
            d.ellipse((x - 5, 47, x + 5, 57), fill=CYAN if j + 1 < r["ch"] else "#4E5969")
        if j < 6:
            d.line((x + 15, 52, x + 45, 52), "#635745", 2)
    d.line((0, 101, 1920, 101), "#95764B", 2)
    d.rectangle((0, 936, W, H), "#050F1C")
    d.line((70, 936, 1850, 936), "#646052", 2)
    return img2cv(im)


def show_sub(out, r, f):
    for txt, (a, b) in zip(r["text"], r["cues"]):
        if round(a * 30) <= f < round(b * 30):
            text(out, 960, 999, txt, 49, IVORY, "sans", 1728)
            return


def phase(r, f):
    return max([j for j, pair in enumerate(r["cues"]) if f >= round(pair[0] * 30)] or [0])


def marker(r, f):
    return (
        min(len(r["marks"]) - 1, phase(r, f))
        if len(r["marks"]) == len(r["cues"])
        else min(
            len(r["marks"]) - 1, int((f - r["begin"]) * len(r["marks"]) / (r["stop"] - r["begin"]))
        )
    )


def opening(out, r, f):
    sec = (f - r["begin"]) / 30
    p = phase(r, f)
    t = sec
    for i, (n, x, amount, tag, col) in enumerate(
        [(23, 350, "10", "我方牌库", CYAN), (68, 1570, "1", "对方牌库", RED)]
    ):
        u = ease((t - i * 0.88) * 1.7)
        xx = x + (i - 0.5) * 300 * (1 - u)
        put(out, small(n, 644), xx, 471 + 9 * math.sin(t * 1.35 + i), u)
        text(out, x, 843, tag, 42, col, "sans", 380, u)
        text(out, 775 + i * 370, 409, amount, 192, col, "num", 270, u)
    text(out, 960, 415, "VS", 58, GOLD, "num", 120, ease(t - 1))
    u = ease((t - 1.45) * 2.7)
    cv.line(out, (960 - int(274 * u), 558), (960 + int(274 * u), 558), AMBER, 2)
    if p:
        u = ease((t - 3.64) * 3)
        text(out, 960, 657, "先输的竟是你？", 65, IVORY, "song", 650, u, 1 + 0.15 * (1 - u))
    else:
        text(out, 960, 653, "谁会先出局？", 62, IVORY, "song", 640, u)


def seats(out, r, f, variant):
    t = (f - r["begin"]) / 30
    k = phase(r, f)
    ids = [14, 15, 0, 33, 18, 45, 52, 73, 58, 23]
    extra = variant in ["save", "wrong", "rescue", "test"]
    cap = variant in ["boom", "wrong", "rescue"]
    target = variant == "rescue"
    pts = [204 + j * 168 for j in range(10)]
    hit = f / 30 - r["cues"][-1][0]
    for i, x in enumerate(pts):
        if i == 9 and (not cap or target):
            continue
        pos = x + (0 if cap and not target else 84)
        cv.rectangle(
            out, (pos - 74, 345), (pos + 74, 605), RUBY if i == 9 else (104, 94, 78), 2, cv.LINE_AA
        )
        text(out, pos, 658, i + 1, 39, RED if i == 9 else PALE, "num")
        u = ease((t - 0.218 * i) * 3.8) if variant == "boom" and i < 9 else 1
        if i == 9:
            u = ease((hit + 0.2) * 3.1)
        if i == 0 and target:
            u = 1 - ease((t - 1.2) * 1.6)
        put(out, small(ids[i], 202), pos, 477 - (1 - u) * 134, u)
        if i == 0 and target:
            v = ease((hit + 0.2) * 2)
            put(out, small(23, 202), pos + 260 * (1 - v), 477 - (1 - v) * 210, v)
        if i == 1 and extra:
            z = 1 - ease((t - 1.2) * 1.6) if variant == "wrong" else 1
            put(out, small(15, 202), pos + 12, 439 - (1 - z) * 130, z)
        if i in [0, 1] and extra:
            cv.rectangle(out, (pos - 74, 345), (pos + 74, 605), AQUA if i == 0 else AMBER, 3)
    title = {
        "boom": "结界   /   9 席",
        "save": "移走哪张，才能腾出位置？",
        "wrong": "侍女走了 1 张",
        "rescue": "雏鹰离席",
        "test": "只剩 1 次摆渡",
    }[variant]
    text(out, 960, 222, title, 73, GOLD)
    if variant == "boom":
        txt = ["战败角色进入结界", "9 / 9    仍能继续", "10 / 9    结界爆库"][k]
    elif variant == "wrong":
        txt = "仍有 1 张侍女   ·   第 10 席判负" if hit >= 0 else "2 张侍女   ·   共占 1 席"
    elif variant == "rescue":
        txt = "新角色补位    9 / 9    继续" if hit >= 0 else "占用 9 席   →   8 席"
    else:
        txt = "雏鹰独占 1 席     /     2 张侍女叠在 1 席"
    text(out, 960, 790, txt, 57, RED if cap and hit >= 0 and not target else CYAN)


def mark_frame(r, j):
    if len(r["marks"]) == len(r["cues"]):
        return round(r["cues"][j][0] * 30)
    return r["begin"] + round((r["stop"] - r["begin"]) * j / len(r["marks"]))


def dash(out, x, y, w, u, color=AMBER):
    v = round(w * u * 0.5)
    if v == 0:
        return
    cv.line(out, (x - v, y), (x + v, y), color, 2, cv.LINE_AA)
    for xx in [x - v, x + v]:
        cv.fillConvexPoly(
            out,
            np.array([(xx - 7, y), (xx, y - 7), (xx + 7, y), (xx, y + 7)], "i"),
            color,
            cv.LINE_AA,
        )


def bridge(out, x, y, t, u):
    offset = int((1 - u) * 85)
    for a in [-1, 1]:
        for k in range(3):
            pt = x + a * (56 + 51 * k + offset)
            cv.polylines(
                out,
                [np.array([(pt - 13, y - 18), (pt + 4, y), (pt - 13, y + 18)], "i")],
                False,
                AQUA if (t * 2 - k * 0.26) % 2 < 1 else AMBER,
                4,
                cv.LINE_AA,
            )


def compare(out, r, f, nums, maths):
    j = marker(r, f)
    t = (f - r["begin"]) / 30
    age = (f - mark_frame(r, j)) / 30
    u = ease(age * 2.75)
    arr = r["marks"]
    for i, x in enumerate([354, 1566]):
        weight = 1
        if len(arr) == 2:
            weight = 0.65 + 0.35 * (u if j == i else 0)
            if i == 0 and j == 1:
                weight = 1 - 0.35 * u
        delay = ease((t - 0.1 * i) * 2.7)
        xx = round(x + (i * 2 - 1) * 181 * (1 - delay))
        y = round(503 + 9 * math.sin(t * 1.55 - i) + 12 * (1 - weight))
        if weight > 0.93:
            dash(out, xx, 871, 399, delay, AQUA if i else AMBER)
        put(out, small(nums[i], 681), xx, y, weight * delay)
    if maths:
        xx = 960
        values = {
            8: ["8    −    5", "3 点余伤", "1 次成功技"],
            23: ["5 点上限", "7    −    4", "直接击破"],
            63: ["7 防", "6 攻", "10 攻"],
        }[nums[0]]
        a = values[j]
        text(out, xx, 391 - 31 * (1 - u), a, 124, GOLD, "song", 633, u, 1 + 0.12 * (1 - u))
        dash(out, xx, 529, 594, u)
        text(out, xx, 636, r["marks"][j], 67, CYAN, "sans", 645, u)
        if nums[0] != 63:
            bridge(out, xx, 793, t, u)
    else:
        k = len(arr)
        for i, s in enumerate(arr):
            y = round(515 + (i - (k - 1) / 2) * 171)
            on = i == j
            a = 1 if i < j else u if on else 0.33
            if on:
                dash(out, 960, y - 68, 570, u)
                dash(out, 960, y + 68, 570, u)
            text(out, 960, y, s, 54 if on else 43, GOLD if on else PALE, "sans", 645, a)
        if nums[0] == 25:
            text(out, 960, 247, "潮 汐", 63, CYAN, "song", 470)
        if nums[0] == 33:
            bridge(out, 960, 806, t, 1)


def track(out, r, f, number):
    pts = r["marks"]
    count = len(pts)
    j = marker(r, f)
    age = (f - mark_frame(r, j)) / 30
    u = smooth(age / 0.75)
    locs = [round(268 + i * 1384 / (count - 1)) for i in range(count)]
    for i in range(count - 1):
        a, b = locs[i], locs[i + 1]
        cv.line(out, (a, 707), (b, 707), (95, 88, 66), 4, cv.LINE_AA)
        if i < j:
            end = round(a + (b - a) * (u if i == j - 1 else 1))
            cv.line(out, (a, 707), (end, 707), AQUA, 4, cv.LINE_AA)
        for x in [round((a + b) / 2), round((a + b) / 2) + 17]:
            cv.polylines(
                out,
                [np.array([(x - 10, 692), (x + 2, 707), (x - 10, 722)], "i")],
                False,
                AMBER if i >= j else AQUA,
                5,
                cv.LINE_AA,
            )
    for i, (x, phrase) in enumerate(zip(locs, pts)):
        col = GOLD if i == j else CYAN if i < j else PALE
        cv.circle(out, (x, 707), 34, DARK, -1, cv.LINE_AA)
        cv.circle(
            out, (x, 707), 34, AMBER if i == j else AQUA if i < j else (122, 117, 110), 3, cv.LINE_AA
        )
        text(out, x, 705, i + 1, 41, col, "num")
        text(out, x, 814, phrase, 49 if j == i else 43, col, "sans", 425 if count == 4 else 487)
        if i < j or i > j:
            dash(out, x, 501, 238, 1, (93, 93, 92))
    x0 = locs[max(0, j - 1)]
    x = round(x0 + (locs[j] - x0) * u)
    y = round(423 - 69 * math.sin(math.pi * u) + 5 * math.sin(f * 0.062))
    put(out, small(number, 460), x, y, ease(age * 3) if not j else 1)
    if r["label"] == "遗言先于进结界" and j >= 2:
        for k in range(2):
            put(out, small(81, 302), locs[k], 406, ease((age - 0.15 * k) * 2))
            text(out, locs[k], 601, "4 点直伤", 38, RED, "sans", 310, ease((age - 0.3 * k) * 2))


def formation(out, r, f, nums):
    sec = (f - r["begin"]) / 30
    end = r["cues"][-1][0]
    u = smooth((f / 30 - end) / 1.2)
    for i, number in enumerate(nums):
        v = ease((sec - i * 1.1) * 1.85)
        x = 960 + (i - 1) * (465 - 324 * u)
        put(out, small(number, 584), x, 482 + (i - 1) * 23 * u - (1 - v) * 86, v)
        text(out, 960 + (i - 1) * 469, 835, r["marks"][i], 45, GOLD, "sans", 427, v * (1 - u))
    if u > 0.6:
        text(out, 960, 874, "3 个名字   ·   共占 1 席", 54, CYAN, "sans", 920, u)


def table_scene(out, r, f, mode):
    sec = (f - r["begin"]) / 30
    if mode == "decks":
        group = phase(r, f)
        for i, (n, plan) in enumerate(
            [
                (23, "蓄雷破盾"),
                (33, "潜航控顶"),
                (89, "摆渡回春"),
                (68, "石化占席"),
                (95, "点金沉默"),
                (44, "神器轮转"),
            ]
        ):
            active = group == i
            x = 235 + i * 290
            y = 482 - 42 * active
            u = ease((sec - i * 0.16) * 2)
            put(out, small(n, 441 if active else 368), x, y - (1 - u) * 68, u if active else 0.82 * u)
            text(
                out,
                x,
                735,
                r["marks"][i],
                47 if active else 40,
                GOLD if active else IVORY,
                "song",
                267,
                u,
            )
            text(out, x, 814, plan, 36, CYAN, "sans", 269, u)
            if active:
                dash(out, x, 171, 222, u)
        return
    if mode == "bracket":
        for i in range(2):
            y = 323 + 390 * i
            u = ease((sec - 1.86 * i) * 2)
            for k, num in enumerate([1 + i, 4 - i]):
                x = 289 + k * 470
                cv.circle(out, (x, y), 109, DARK, -1, cv.LINE_AA)
                cv.circle(out, (x, y), 109, AMBER, 3, cv.LINE_AA)
                text(out, x, y - 5, num, 131, GOLD if k == 0 else CYAN, "num", 168, u)
            text(out, 524, y, "VS", 57, PALE, "num", 130, u)
            for x0, x1 in [(880, 1094)]:
                cv.line(out, (x0, y), (round(x0 + (x1 - x0) * u), y), AMBER, 3, cv.LINE_AA)
            cv.line(out, (1094, y), (1094, round(y + (518 - y) * u)), AMBER, 3, cv.LINE_AA)
        u = ease((f / 30 - r["cues"][1][0]) * 1.25)
        cv.line(out, (1094, 518), (1094 + round(211 * u), 518), AMBER, 3, cv.LINE_AA)
        text(out, 1494, 405, "决 赛", 96, GOLD, "song", 491, u)
        dash(out, 1494, 518, 365, u)
        text(out, 1494, 623, "胜者争冠", 59, IVORY, "song", 398, u)
        return
    if mode == "cost":
        values = [(0, "N", 2, 4), (4, "R", 3, 4), (8, "SR", 4, 3), (11, "SSR", 6, 2)]
        # Read down the cost column, then reveal ownership limits together.
        for x, txt in [(680, "稀有度"), (1060, "单价"), (1458, "同名上限")]:
            text(out, x, 209, txt, 46, GOLD, "song")
        for i, (n, grade, cost, cap) in enumerate(values):
            cy = 357 + 147 * i
            u = ease((sec - 0.27 * i) * 2.8)
            line = int(673 * u)
            cv.line(out, (960 - line, cy - 77), (960 + line, cy - 77), AMBER, 1, cv.LINE_AA)
            put(out, small(n, 136), 354, cy, u)
            text(out, 680, cy, grade, 73, IVORY, "num", 224, u)
            text(out, 1060, cy, f"{cost} 金", 62, GOLD, "sans", 256, u)
            a = ease((f / 30 - r["cues"][1][0] - 0.39 * i) * 3)
            text(out, 1458, cy, f"{cap} 张", 62, CYAN, "sans", 279, a)
    else:
        for i, v in enumerate([6, 9, 12, 15, 18, 21]):
            x = 311 + i * 260
            u = ease((sec - i * 0.53) * 1.1)
            y = int(744 - u * v * 21)
            cv.rectangle(
                out,
                (x - 64, y),
                (x + 64, 744),
                [
                    (123, 95, 41),
                    (131, 104, 47),
                    (144, 115, 56),
                    (173, 149, 61),
                    (193, 161, 67),
                    AMBER,
                ][i],
                -1,
            )
            cv.line(out, (x - 62, y), (x + 62, y), AMBER, 5)
            text(out, x, y - 63, v, 81, GOLD if i == 5 else IVORY, "num", 152, u)
            text(out, x, 819, f"第 {i + 1} 轮", 43, CYAN if i != 5 else GOLD, "sans")
        text(out, 408, 227, "每胜 1 场的积分", 56, GOLD, "song")
        text(out, 408, 317, "每轮 2 战   ·   共 12 战", 39, PALE, "sans")


def illustrate(out, r, f, typ, key):
    if typ == "path":
        track(out, r, f, int(key))
    elif typ == "table":
        table_scene(out, r, f, key)
    elif typ == "group":
        formation(out, r, f, list(map(int, key.split(","))))
    elif typ in ("pair", "math"):
        compare(out, r, f, list(map(int, key.split(","))), typ == "math")
    else:
        raise ValueError(r["key"])
