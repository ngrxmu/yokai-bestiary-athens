import json
from pathlib import Path

from cinema import (
    arena,
    art,
    blank,
    burst,
    caption,
    card,
    cardpic,
    center,
    clamp,
    cos,
    cv,
    ease,
    fit,
    flare,
    glow,
    lru_cache,
    mix,
    move,
    np,
    pi,
    premult,
    ring,
    scale,
    seg,
    shade,
    sin,
    sparks,
    ss,
    strike,
    tx,
)

chapters = [
    (0, "最后的底牌"),
    (12, "妖怪图鉴 · 雅典篇"),
    (17, "快速对决"),
    (32, "擂台攻防"),
    (51.5, "六人联赛"),
    (56, "神谕选秀"),
    (59.2, "启程之礼"),
    (65.1, "商店整备"),
    (76.5, "诸神图鉴"),
    (81, "手册连招"),
    (117, "日月锻炉"),
    (125.4, "戈耳工石阵"),
    (133, "冥界四季"),
    (144.5, "神王雷霆 · 深海逆流"),
    (150, "反攻"),
    (157, "最后的底牌"),
    (168, "天穹之王"),
    (173, "第 22 回合"),
    (200, "胜负已分"),
    (205.6, "雅典篇"),
]
caps = json.loads(Path("work/cues.json").read_text())


def brand(t, last=False):
    k = ss(t / 4.9)
    z = 1.19 + 0.08 * k
    if last:
        z = 1.32 - 0.14 * ease(t / 6)
    im = move(art("athena"), 835 + 32 * k, 468, z)
    shade(im)
    glow(im, 465, 440, 600, (2, 19, 32), 0.75)
    sparks(im, t + 9, 0.85)
    center(im, fit(cardpic(-2), 326, 489), 496, 199, ss((t - 0.23) / 0.7))
    r = 860 * (1 + 0.28 * (1 - ease(t / 0.74)) + 0.035 * k)
    title = fit(art("title"), r, r / 3)
    x0 = 487
    center(im, title, x0, 436, ss(t / 0.4), True)
    s = ss((t - 0.45) / 1.15)
    tx(im, "雅典篇", 498, 660, 63, "gold", 31, s)
    for i in [-1, 1]:
        x = x0 + 182 * i
        seg(im, (x, 660), (x + 175 * i * s, 660), (60 * s, 120 * s, 193 * s), 2)
        tx(im, "◆", x, 660, 25, "gold", 0, s)
    flare(im, x0 + 885 * (ss((t - 0.31) / 1.8) - 0.5), 457, 1, 0.96 * sin(ss((t - 0.32) / 1.8) * pi))
    flare(im, 1348, 210, 1, 0.38 + 0.17 * sin(3 * t))
    if last:
        tx(im, "单人试炼    /    好友联机", 516, 802, 41, "pale", 6, ss((t - 0.82) / 0.9))
    else:
        tx(im, "诸 神 轮 转", 498, 797, 39, "pale", 8, ss((t - 1.33) / 0.9))
    return im


def lastcard(t):
    k = ss(t / 4)
    im = arena(t, 1.42 - 0.24 * k, 0.39, "right")
    x = 483 + 108 * ease(t / 1.1)
    y = 512 - 21 * sin(1.46 * t)
    glow(im, x, y, 896, (230, 140, 31), 0.61)
    ring(im, x, y, 550 + 26 * k, t * 6 - 9, 0.52)
    ring(im, x, y + 344, 540, -t * 13, 0.68, "gold", 0.19)
    card(
        im,
        -1,
        x,
        y,
        622 - 69 * ease(t / 0.82) + 38 * k,
        -38 + 57 * k + 130 * ss((t - 3.56) / 0.45),
        -7 + 13 * k,
        7 - 12 * k,
        shine=(t - 0.03) / 2.12,
    )
    a = ss((t - 0.12) / 0.58)
    tx(im, "你的牌库", 1374, 347, 57, "pale", 16, a)
    tx(im, "仅剩", 1178, 565, 114, "gold", 4, a)
    tx(im, "1", 1401, 547, 309, "gold", 1, a, 1 + 0.35 * (1 - a), True)
    tx(im, "张", 1570, 565, 114, "gold", 1, a)
    flare(im, 1371, 739, 1.34, a * 0.85)
    sparks(im, t)
    return im


@lru_cache(14)
def clicks(folder):
    return json.loads(Path(ROOT + folder + "/clicks.json").read_text())


def coords(k, keys):
    if k <= keys[0][0]:
        return keys[0][1:]
    for a, b in zip(keys, keys[1:]):
        if a[0] < k <= b[0]:
            return [mix(i, j, ss((k - a[0]) / (b[0] - a[0]))) for i, j in zip(a[1:], b[1:])]
    return keys[-1][1:]


def mark(im, x, y, w, h, a):
    c = (int(119 * a), int(201 * a), int(255 * a))
    for dx in [-1, 1]:
        for dy in [-1, 1]:
            px = x + dx * w / 2
            py = y + dy * h / 2
            seg(im, (px, py), (px - dx * 19, py), c, 3)
            seg(im, (px, py), (px, py - dy * 18), c, 3)


ROOT = "work/hi/"


def play(folder, f, keys, k, flash=None):
    f = round(f)
    im = cv.imread(f"{ROOT}{folder}/{f}.jpg")
    if im is None:
        raise ValueError((folder, f))
    z, x, y = coords(k, keys)
    z = max(z, 1.0)
    x = clamp(x, 960 / z, 1920 - 960 / z)
    y = clamp(y, 449 / z, 1080 - 449 / z)
    # Sample the native 2880 px capture directly at the final camera position.
    r = im.shape[1] / 1920
    out = blank()
    out[72:970] = move(im, x * r, y * r, z / r, 1920, 898)

    def pt(u, v):
        return round((u - x) * z + 960), round((v - y) * z + 521)

    im = out
    for frame, act, n, x, y, w, h in clicks(folder):
        dt = (f - frame) / 30
        x1, y1 = pt(x, y)
        w *= z
        h *= z
        if -0.45 < dt < 0 and act not in ("order", "sorted", "skip", "trialHero"):
            a = ss((dt + 0.45) / 0.33)
            mark(im, x1, y1, w + 14 + 12 * (1 - a), h + 14 + 12 * (1 - a), a)
            glow(im, x1, y1, max(104, w * 0.86), (56, 136, 235), 0.32 * a, h * 1.15)
        if 0 <= dt < 0.42 and act not in ("order", "sorted"):
            a = 1 - dt / 0.42
            cv.circle(
                im,
                (x1, y1),
                int(12 + 63 * (1 - a * a)),
                (int(135 * a), int(207 * a), int(255 * a)),
                max(1, int(4 * a)),
                cv.LINE_AA,
            )
            glow(im, x1, y1, 112, (56, 147, 255), a * a * 0.88)
    if flash:
        for q in flash:
            if q[0] <= k < q[0] + 1:
                (strike if q[1] == "bolt" else burst)(im, k - q[0], *pt(*q[2:4]), *q[4:])
    return out


def rubric(im, t):
    # Editorial emphasis in the matte, outside the recorded playfield.
    labels = [
        (0.2, 2.06, "7 攻   /   8 防"),
        (4.86, 7.83, "守擂 1 张   +   牌库 3 张"),
        (32.1, 34.11, "时间泰坦   ·   14 防"),
        (38.49, 41.54, "星穹雷刃   +5 攻"),
        (42.3, 45.35, "14 防   →   6 防"),
        (47.47, 49.2, "雷霆矛   ·   穿透"),
        (59.35, 64.92, "翻开 6 张   ·   留下 4 张"),
        (67.46, 71.69, "已锁定   ·   珀尔修斯"),
        (87.42, 90.85, "塞壬歌姬   ·   牌顶潜航"),
        (96.85, 98.72, "阿特拉斯   ·   12 防  →  10 防"),
        (99.12, 101.34, "阿尔戈水手   ·   逆流"),
        (105.21, 107.31, "阿特拉斯   ·   10 防  →  7 防"),
        (107.58, 110.28, "克拉肯登场   ·   7 防  →  4 防"),
        (110.47, 113.23, "9 攻   /   4 防"),
        (113.36, 116.92, "穿透   ·   溢出 5 点"),
        (119.69, 124.83, "铸灵   ·   锻造神锤"),
        (126.75, 129.28, "沉默"),
        (129.68, 132.8, "石像   ·   独占 1 席"),
        (139.96, 142.15, "骨魔   ·   7 攻 / 3 防"),
        (153.97, 156.78, "潜航后攻擂   ·   双连击"),
        (157.1, 159.96, "第 21 回合"),
        (162.04, 166.21, "第 22 回合   ·   最后 1 张"),
        (173.36, 177.49, "每 1 金   ·   3 点直伤"),
        (177.5, 179.98, "第 1 道天雷"),
        (181.37, 183.45, "第 2 道天雷"),
        (186.33, 188.7, "第 3 道天雷"),
        (189.2, 192.21, "10 攻   /   3 防"),
        (192.4, 197.21, "穿透   ·   溢出 7 点"),
        (201.76, 205.5, "1 张牌   ·   连破 4 张"),
    ]
    for start, end, label in labels:
        if start <= t <= end:
            a = min(1, ss((t - start) * 7), ss((end - t) * 7))
            tx(im, label, 960, 34, 37, "gold", 4, a)
            break


def gameframe(im, t):
    tag = next(x[1] for x in chapters[::-1] if t >= x[0])
    cv.rectangle(im, (0, 0), (1919, 71), (16, 10, 5), -1)
    cv.rectangle(im, (0, 970), (1919, 1079), (16, 10, 5), -1)
    seg(im, (0, 70), (1919, 70), (49, 80, 104))
    seg(im, (0, 970), (1919, 970), (36, 60, 86))
    rubric(im, t)
    tx(im, "◆", 71, 35, 21, "gold", 0)
    tx(im, "实机演示", 165, 35, 28, "pill", 6)
    seg(im, (261, 24), (261, 47), (79, 116, 157))
    tx(im, tag, 293, 35, 30, "pale", 5, left=True)
    tx(im, "妖怪图鉴  ·  雅典篇", 1721, 35, 27, "pale", 6)
    return im


@lru_cache
def lower():
    yy, xx = np.ogrid[-1:1:147j, -1:1:1121j]
    p = np.zeros((147, 1121, 4), "uint8")
    p[:, :, 3] = np.uint8(255 * np.clip(1.4 - 1.4 * (xx * xx + yy * yy), 0, 1) ** 1.24 / 1.55)
    return p


def build(t):
    live = True
    if t < 4.7:
        im = play(
            "end",
            53 + t * 30,
            [(0, 1.54, 947, 471), (1.82, 1.34, 958, 479), (2.5, 1.13, 993, 473), (4.7, 1.24, 1040, 457)],
            t,
            [(2.2, "hit", 1324, 476, 0.7, True)],
        )
    elif t < 8:
        im = play("end", 178 + (t - 4.7) * 30, [(4.7, 1.58, 1322, 484), (8, 1.86, 1431, 505)], t)
    elif t < 12:
        im = lastcard(t - 8)
        live = False
    elif t < 17:
        im = brand(t - 12)
        live = False
    elif t < 25:
        im = play(
            "menus",
            56 + (t - 17) * 31.75,
            [
                (17, 1, 960, 528),
                (18.1, 1.14, 960, 509),
                (22.35, 1.27, 960, 473),
                (22.7, 1.21, 960, 583),
                (25, 1.2, 960, 605),
            ],
            t,
        )
    elif 81 <= t < 117:
        im, live = tide(t)
    else:
        im, live = body(t)
    if live:
        gameframe(im, t)
    else:
        for y in [0, 1014]:
            cv.rectangle(im, (0, y), (1919, y + 65), (11, 6, 3), -1)
    for q in caps:
        s, e = q["sub"]
        if s <= t <= e:
            a = min(1, (t - s) * 18, (e - t) * 18)
            if not live:
                center(im, lower(), 960, 929, 0.74 * a)
            tx(im, q["text"], 960, 1021 if live else 928, 47, "sub", 2, a)
            break
    for flash in [
        2.2,
        12,
        32,
        51.5,
        76.5,
        81,
        87.3,
        90.9,
        96.8,
        101.4,
        105,
        110.5,
        117,
        125.4,
        133,
        144.5,
        150,
        168,
        177.5,
        192.1,
        205.6,
        210,
    ]:
        if 0 <= t - flash < 0.28:
            k = (1 - (t - flash) / 0.28) ** 3
            if flash in (12, 168, 210):
                k *= 1.65
            cv.add(im, (64 * k, 60 * k, 49 * k, 0), im)
    if 11.65 < t < 12:
        im = scale(im, 1 - ss((t - 11.65) / 0.28))
    if t > 215.3:
        im = scale(im, 1 - ss((t - 215.3) / 0.7))
    return im


def six(t):
    im = arena(t, 1.17 + 0.05 * t, 0.35)
    ring(im, 960, 765, 808, t * 5, 0.52)
    names = ["亚历克斯", "卡珊德拉", "尼古拉斯医生", "莱昂", "伊莲娜", "狄奥多罗斯"]
    for i in range(6):
        x = 202 + 299 * i
        k = ease((t - 0.075 * i) / 0.68)
        if k <= 0:
            continue
        y = 421 + (1 - k) * (-722 if i % 2 else 722)
        z = 1.14 + t * 0.042
        src = art("card-" + str(122 + i))
        u = move(src, 194 + sin(t + i * 3) * 10, 226, z, 404, 538)
        poly = np.int32([[111, 0], [398, 0], [292, 537], [5, 537]])
        edge = np.zeros((538, 404), "uint8")
        cv.fillConvexPoly(edge, poly, 255, cv.LINE_AA)
        cv.polylines(u, [poly], True, (109, 194, 238), 3, cv.LINE_AA)
        shadegrid = np.minimum(1, np.linspace(2, 0.25, 538))[:, None]
        u = cv.multiply(
            u, cv.cvtColor(np.uint8(255 * shadegrid.repeat(404, axis=1)), cv.COLOR_GRAY2BGR), scale=1 / 255
        )
        center(im, premult(np.dstack([u, edge])), x, y, k)
        tx(im, names[i], x - 35, y + 196, 35, "pale", 3, k)
    k = ss((t - 0.38) / 0.65)
    tx(im, "6 人联赛", 960, 791, 89, "gold", 13, k)
    for d in [-1, 1]:
        seg(im, (960 + d * 250, 790), (960 + d * (265 + 283 * k), 790), (87 * k, 175 * k, 233 * k))
        tx(im, "◆", 960 + d * 260, 790, 27, "gold", 0, k)
    flare(im, 960, 698, 2, 0.48 * k)
    sparks(im, t + 51.5, 0.58)
    return im


def collection(t):
    im = arena(t, 1.33, 0.34)
    u = ss(t / 4.55)
    k = ease(t / 0.48)
    for row in [0, 1]:
        nos = (
            [33, 80, 68, 41, 14, 18, 10, 24, 54, 56, 35, 13, 62, 79, 99, 94, 60]
            if not row
            else [118, 120, 119, 101, 100, 106, 107, 104, 105, 114, 110, 115, 117, 121]
        )
        for i in range(len(nos)):
            x = (i - 4) * 277 + (-1 if row == 0 else 1) * (340 * u + t * 128 - 250) + 255
            if x < -295 or x > 2215:
                continue
            d = (x - 960) / 960
            y = 278 + row * 477 - 36 * d * d + (-550 if row == 0 else 550) * (1 - k)
            card(im, nos[i], x, y, 287 - 36 * d * d, ry=28 * d, rz=-4 * d, rx=4 - 8 * row, a=k, light=0.86)
    # a moving band of navy across two ranks, keeping both faces visible
    center(im, band(), 960, 516, ss(t / 0.26))
    tx(im, "100 张角色牌", 615, 520, 74, "gold", 5, k)
    tx(im, "22 件神器", 1321, 520, 74, "gold", 6, ss((t - 1.25) / 0.44))
    tx(im, "◆", 997, 519, 35, "gold", 0, k)
    flare(im, 250 + 1450 * u, 608, 1.72, 0.64)
    sparks(im, t + 76, 0.51)
    return im


@lru_cache
def band():
    y = np.linspace(-1, 1, 286)
    a = np.uint8(240 * np.minimum(1, np.maximum(0, 2.5 * (1 - np.abs(y)))))
    p = np.zeros((286, 1920, 4), np.uint8)
    p[:, :, :3] = (29, 14, 4)
    p[:, :, 3] = a[:, None]
    for r in (53, 233):
        p[r, :, :] = (81, 169, 225, 255)
    return premult(p)


def bones(t):
    im = arena(t, 1.21 + t * 0.03, 0.28)
    ring(im, 960, 476, 495, -t * 14, 0.62, "blue")
    glow(im, 950, 499, 880, (231, 85, 92), 0.86)
    k = ss((t - 1.68) / 0.8)
    for i in [-1, 1, 0]:
        d = i * (1 - k)
        x = 960 + 487 * d
        y = 514 + abs(d) * 55 + (1 - ease((t - 0.1 * abs(i)) / 0.55)) * 695 - 27 * t
        card(im, 81, x, y, 405 + (i == 0) * 65 + 27 * t, 12 * d, 12 * d, 6, shine=(t - 0.12 * i) / 1.37)
    sparks(im, t, 0.38)
    if t >= 2.08:
        flare(im, 963, 452, 2.58, ss((t - 2.08) / 0.42) * 1.7, (255, 158, 122))
    return im


def versus(t):
    u = ss((t - 3.99) / 1.51)
    k = ease(t / 0.85)
    im = arena(t, 1.2 + 0.04 * t, 0.52)
    ring(im, 960, 487, 537, 16 - t * 6, 0.61)
    for j in [-1, 1]:
        x = 960 + j * (570 + 669 * (1 - k) - 113 * u + 21 * cos(1.12 * t))
        y = 462 + sin(1.41 * t + j) * 14
        glow(im, x, y, 660, (251, 135, 40) if j == 1 else (62, 168, 250), 0.6)
        if j == 1:
            for i in range(3, 0, -1):
                card(im, -1, x - 70 * i, y + 3 * i, 361, -16, -12 - 4 * i, 5, light=0.52)
        card(
            im,
            32 if j == 1 else -1,
            x,
            y,
            428 + 29 * u,
            -15 * j - 9 * cos(t),
            j * 7,
            6,
            shine=(t - 0.34 * j) / 2.7,
        )
        tx(im, "深海逆流" if j == 1 else "神王雷霆", x, 853, 53, "gold", 10, k)
    tx(im, "VS", 931, 460, 143, "gold", 7, k, 0.75 + 0.28 * k, True)
    flare(im, 945, 561, 1, 0.6 * k)
    sparks(im, t + 71)
    return im


def king(t):
    im = arena(t, 1.23 + 0.035 * t, 0.42, "left")
    u = ss(t / 5)
    k = ease(t / 0.67)
    x = 1374 - 57 * u
    y = 512 - 17 * cos(1.9 * t)
    glow(im, x, y, 817, (242, 140, 55), 0.64)
    ring(im, x, y, 558, 12 + t * 6, 0.61)
    ring(im, x, y + 404, 577, -t * 13, 0.73, "gold", 0.21)
    card(
        im,
        23,
        x,
        y,
        539 + 70 * u,
        195 * (1 - k) - 16 + 21 * u,
        6 + 6 * (1 - k) - 10 * u,
        6,
        shine=(t - 0.47) / 2.02,
    )
    caption(im, "天穹之王", "宙  斯", 517, 359, 588, ss((t - 0.25) / 0.59))
    tx(im, "天雷     ·     穿透", 519, 676, 46, "pale", 7, ss((t - 1.22) / 0.53))
    for v in (0.0, 0.72, 3.44):
        strike(im, t - v, x + 105 * sin(v * 6.44), y - 263, int(32 * v), 1 if v == 0 else 0.73)
    sparks(im, t + 51, 0.81)
    return im


def fan(t):
    im = arena(t, 1.16 + 0.04 * t, 0.48)
    ring(im, 960, 611, 747, 3 * t, 0.46)
    ring(im, 960, 842, 1000, 6 * t, 0.63, "gold", 0.21)
    u = ss(t / 4.3)
    e = ss((t - 3.77) / 0.71)
    for j in [-3, 3, -2, 2, -1, 1, 0]:
        k = ease((t - 0.098 * (3 - abs(j))) / 0.79)
        x = 960 + j * (208 + 21 * u + 246 * e)
        y = 477 + 18 * j * j + 933 * (1 - k) + 14 * sin(t * 1.8 + j * 0.42)
        w = 492 - 48 * abs(j) + 26 * u + 90 * e
        card(
            im,
            [79, 33, 68, 23, 43, 55, 90][j],
            x,
            y,
            w,
            172 * (1 - k) - j * 9 - 8 * u,
            8.3 * j + 4 * cos(1.44 * t),
            -3,
            shine=(t - 0.29 * (j + 3)) / 0.99,
            light=0.94,
        )
    sparks(im, t + 71)
    flare(im, 960, 866, 2, 0.64)
    return im


def branches(t):
    im = arena(t, 1.22 + 0.03 * t, 0.36)
    ring(im, 960, 474, 607, 14 - 8 * t, 0.53)
    tx(im, "潜 航", 960, 148, 72, "gold", 10, ease(t / 0.41))
    flare(im, 960, 205, 1.42, 0.68)
    for side, no, label in [(0, 28, "塞壬歌姬"), (-1, 32, "双连击"), (1, 33, "穿  透")]:
        k = ease((t - (0.44 if side else 0)) / 0.74)
        focus = (
            (ss((t - 1.85) / 0.52) - ss((t - 4.14) / 0.52))
            if side < 0
            else (ss((t - 4.16) / 0.54) if side else 0)
        )
        x = 960 + side * (586 + 490 * (1 - k) - 35 * focus)
        y = 493 - 12 * sin(t * 1.5 + side) - 142 * (1 - k)
        if side:
            seg(im, (960 + side * 162, 505), (960 + side * 420, 505), (89, 143, 192), 2)
            tx(im, "◆", 960 + side * 275, 505, 27, "gold", 0, k)
        glow(im, x, y, 589, (228, 129, 45), k * (0.26 + 0.68 * focus))
        card(
            im,
            no,
            x,
            y,
            346 + 89 * focus,
            (1 - k) * 162 - side * (19 - 20 * focus),
            side * (5 - 4 * focus),
            2,
            k,
            (t - (1.99 if side < 0 else 4.14 if side else 0.29)) / 1.47,
            0.83 + 0.17 * focus if side else 1,
        )
        tx(im, label, x, 834, 52, "gold" if side else "pale", 8, k, 1 + 0.18 * focus)
    sparks(im, t + 16, 0.68)
    return im


def current(t, back):
    # The printed card retains the base stats. Store the live combat values
    # beside it as it follows the same arc in opposite directions.
    im = arena(t + (3 if back else 0), 1.32, 0.34)
    p = ss((t - (0.4 if back else 0.53)) / (1.96 if back else 2.12))
    dive = 1 - p if back else p
    ring(im, 465, 508, 454, 12 - 7 * t, 0.4)
    ring(im, 480, 800, 548, 12 + t * 11, 0.58, "gold", 0.17)
    # The facedown deck separates in depth as the highlighted card passes.
    for i in reversed(range(4)):
        card(im, -1, 342 + 16 * i, 389 + i * 67, 248, 30, -6, -51, light=0.56 + 0.08 * (3 - i))
    for iz, name in enumerate(["牌顶", "牌底"]):
        active = (1 - dive) if not iz else dive
        tx(im, name, 370, 188 + iz * 612, 43, "gold", 8, 0.52 + 0.48 * active, 1 + 0.21 * active)
        flare(im, 370, 233 + iz * 519, 0.83, active * 0.72)

    def position(v):
        return 582 + 246 * sin(v * pi), 319 + 355 * v

    for i in range(33):
        u = clamp(p - i * 0.009)
        xx, yy = position(1 - u if back else u)
        glow(im, xx - 24, yy, 77 - i, (255, 140, 45), (1 - i / 33) * sin(pi * p) * 0.31)
    x, y = position(dive)
    glow(im, x, y, 435, (255, 136, 32), 0.82)
    card(
        im,
        33,
        x,
        y,
        274 + 99 * sin(pi * p),
        -7 - 24 * sin(pi * p),
        9 * (dive - 0.5),
        -7 + 10 * sin(pi * p),
        shine=(t - 0.35) / 2.61,
    )
    sparks(im, t + 17, 0.46)
    k = ease(t / 0.48)
    cx = 1410
    tx(im, "凡人   ×   海洋" if back else "海洋   ·   塞壬歌姬", cx, 191, 38, "pale", 7, k)
    tx(im, "逆流" if back else "潜航", cx, 332, 124, "gold", 22, k)
    flare(im, cx, 431, 1.57, k * 0.9)
    tx(im, "克拉肯   ·   当前攻防", cx, 504, 39, "pale", 4, k)
    if back:
        step = int(t >= 1.63)
        stat, buff = [("8 / 10", "阿尔戈水手登场"), ("9 / 11", "水手加成   +1 / +1")][step]
        at = (0, 1.63)[step]
    else:
        step = int(t >= 1.36) + int(t >= 2.58) + int(t >= 3.72)
        stat, buff = [
            ("4 / 6", "基础攻防"),
            ("5 / 7", "歌姬加成   +1 / +1"),
            ("8 / 10", "潜航技   +3 / +3"),
            ("8 / 10", "敌方顶牌   →   敌方结界"),
        ][step]
        at = (0, 1.36, 2.58, 3.72)[step]
    tx(im, stat, cx, 641, 145, "blue", 5, k, 1 + 0.21 * (1 - ease((t - at) / 0.35)), True)
    tx(im, buff, cx, 792, 49, "gold", 5, k * ease((t - at) / 0.21))
    return im


def tide(t):
    if t < 87.3:
        return branches(t - 81), False
    if t < 90.9:
        return play(
            "tide",
            (t - 87.3) * 30,
            [(0, 1.05, 934, 541), (1.1, 1.14, 862, 505), (2.9, 1.52, 763, 462), (3.6, 1.4, 724, 463)],
            t - 87.3,
        ), True
    if t < 96.8:
        return current(t - 90.9, False), False
    if t < 101.4:
        return play(
            "tide",
            108 + (t - 96.8) * 30,
            [
                (0, 1.13, 937, 493),
                (1, 1.17, 1017, 488),
                (1.99, 1.12, 832, 480),
                (3.47, 1.37, 824, 470),
                (4.6, 1.41, 853, 466),
            ],
            t - 96.8,
            [(0.36, "hit", 1332, 473, 0.64, True)],
        ), True
    if t < 105:
        return current(t - 101.4, True), False
    f = 246 + (t - 105) * 32
    return play(
        "tide",
        f,
        [
            (0, 1.14, 933, 496),
            (1.23, 1.45, 1180, 483),
            (2.24, 1.06, 965, 461),
            (3.43, 1.43, 826, 478),
            (4.56, 1.24, 956, 451),
            (5.32, 1.15, 974, 481),
            (6.29, 1.42, 1104, 475),
            (7.55, 1.19, 969, 489),
            (8.63, 1.27, 938, 468),
            (10.09, 1.19, 991, 475),
            (11.83, 1.54, 1171, 496),
        ],
        t - 105,
        [
            (0.36, "hit", 1325, 474, 0.64, True),
            (5.48, "hit", 1325, 473, 1.13),
            (10.34, "hit", 1325, 477, 0.93, True),
        ],
    ), True


def body(t):
    def cut(name, a, b, i, j, keys, fx=None):
        return play(name, (t - a) / (b - a) * (j - i) + i, keys, t - a, fx), True

    if t < 32:
        return cut(
            "first",
            25,
            32,
            7,
            209,
            [
                (0, 1, 960, 631),
                (1.9, 1.01, 955, 632),
                (3.3, 1.28, 897, 735),
                (4.6, 1.12, 922, 684),
                (6.96, 1.62, 788, 802),
            ],
        )
    if t < 35.7:
        return cut(
            "kronos",
            32,
            35.7,
            0,
            111,
            [(0, 1.61, 1320, 499), (1.48, 1.47, 1260, 510), (1.96, 1.14, 960, 460), (3.7, 1.19, 956, 445)],
            [(2.08, "hit", 561, 491, 0.66)],
        )
    if t < 39.95:
        return cut(
            "kronos",
            35.7,
            39.95,
            111,
            238,
            [(0, 1.23, 781, 486), (1.28, 1.15, 835, 680), (2.9, 1.39, 770, 752), (4.25, 1.51, 760, 782)],
        )
    if t < 44.15:
        return cut(
            "kronos",
            39.95,
            44.15,
            238,
            365,
            [(0, 1.24, 934, 462), (1.6, 1.31, 948, 496), (2.15, 1.15, 948, 467), (4.2, 1.53, 1165, 472)],
            [(1.94, "hit", 1318, 447, 0.77, True)],
        )
    if t < 49.08:
        return cut(
            "kronos",
            44.15,
            49.08,
            365,
            511,
            [
                (0, 1.23, 859, 507),
                (0.68, 1.09, 882, 650),
                (1.9, 1.12, 891, 673),
                (2.79, 1.38, 813, 742),
                (3.51, 1.28, 903, 490),
                (4.94, 1.31, 960, 477),
            ],
        )
    if t < 51.5:
        return cut(
            "kronos",
            49.08,
            51.5,
            511,
            574,
            [(0, 1.33, 957, 470), (0.72, 1.18, 965, 486), (2.42, 1.31, 932, 462)],
            [(0.15, "hit", 1318, 450, 1)],
        )
    if t < 56:
        return six(t - 51.5), False
    if t < 59.2:
        return cut("league", 56, 59.2, 0, 96, [(0, 1.01, 960, 531), (3.2, 1.19, 960, 543)])
    if t < 65.1:
        return cut(
            "league", 59.2, 65.1, 96, 273, [(0, 1, 960, 506), (3.88, 1, 960, 542), (5.84, 1.04, 962, 643)]
        )
    if t < 71.6:
        return cut(
            "league",
            65.1,
            71.6,
            273,
            468,
            [
                (0, 1, 960, 540),
                (1.82, 1.31, 824, 491),
                (2.4, 1.36, 819, 481),
                (3.48, 1.13, 1055, 472),
                (6.5, 1.12, 1063, 471),
            ],
        )
    if t < 74:
        return cut(
            "league",
            71.6,
            74,
            468,
            540,
            [(0, 1.12, 1062, 482), (1.04, 1.09, 1017, 663), (2.4, 1, 960, 630)],
        )
    if t < 76.5:
        im = arena(t, 0.99 + 0.03 * (t - 74), 0.34)
        ring(im, 960, 500, 622, t * 5, 0.42)
        for d in [-1, 1]:
            k = ease((t - 74) / 0.54)
            card(
                im,
                10 if d < 0 else 18,
                960 + d * (510 + 620 * (1 - k)),
                512,
                466,
                -19 * d,
                5 * d,
                shine=(t - 74) / 1.8,
            )
            tx(im, "凡人" if d < 0 else "雷霆", 960 + d * 510, 144, 50, "pale", 9, k)
        tx(im, "共席", 960, 502, 84, "gold", 13, ss((t - 74) / 0.51))
        flare(im, 960, 592, 0.86, 0.89)
        sparks(im, t)
        return im, False
    if t < 81:
        return collection(t - 76.5), False
    if t < 125.4:
        return cut(
            "fire",
            117,
            125.4,
            0,
            251,
            [
                (0, 1.25, 930, 474),
                (0.95, 1.26, 952, 463),
                (1.82, 1.45, 868, 767),
                (2.83, 1.41, 867, 750),
                (3.65, 1.04, 936, 626),
                (4.99, 1.49, 720, 493),
                (6.8, 1.21, 906, 458),
                (8.4, 1.18, 955, 595),
            ],
            [(1.08, "hit", 1320, 471, 0.61)],
        )
    if t < 133:
        return cut(
            "stone",
            125.4,
            133,
            0,
            214,
            [
                (0, 1.09, 918, 555),
                (0.91, 1.12, 941, 679),
                (2.0, 1.44, 750, 461),
                (3.54, 1.27, 951, 486),
                (4.4, 1.24, 957, 492),
                (5.95, 1.57, 1081, 469),
                (7.6, 1.19, 950, 481),
            ],
            [(4.02, "hit", 1328, 448, 1.15, True)],
        )
    if t < 135.5:
        return bones(t - 133), False
    if t < 144.5:
        return cut(
            "bones",
            135.5,
            144.5,
            0,
            265,
            [
                (0, 1.22, 884, 707),
                (2.4, 1.35, 786, 747),
                (3.27, 1.09, 904, 596),
                (4.87, 1.49, 701, 477),
                (6.14, 1.31, 943, 473),
                (7, 1.16, 965, 459),
                (9, 1.43, 968, 457),
            ],
            [(6.68, "hit", 1327, 464, 0.98, True)],
        )
    if t < 150:
        return versus(t - 144.5), False
    if t < 157:
        return cut(
            "rush",
            150,
            157,
            0,
            206,
            [
                (0, 1.15, 961, 468),
                (1.89, 1.3, 912, 466),
                (2.65, 1.1, 941, 466),
                (4.46, 1.48, 1166, 493),
                (5.36, 1.17, 965, 483),
                (6.91, 1.23, 967, 480),
            ],
            [(2.54, "hit", 1339, 465, 0.94), (5.51, "hit", 567, 454, 1)],
        )
    if t < 163.53:
        return cut(
            "end",
            157,
            163.53,
            0,
            196,
            [
                (0, 1.04, 959, 570),
                (2.49, 1.14, 916, 477),
                (3.95, 1.02, 944, 459),
                (4.31, 1.06, 971, 469),
                (6.36, 1.65, 1268, 492),
            ],
            [(3.96, "hit", 1328, 465, 0.78, True)],
        )
    if t < 168:
        return cut(
            "end",
            163.53,
            168,
            196,
            330,
            [(0, 1.4, 713, 486), (2.72, 1.79, 536, 476), (3.61, 1.43, 692, 455), (4.47, 1.35, 773, 454)],
        )
    if t < 173:
        return king(t - 168), False
    if t < 177.5:
        return cut(
            "end",
            173,
            177.5,
            324,
            459,
            [(0, 1, 960, 631), (1.47, 1, 960, 631), (3.69, 1.38, 883, 754), (4.5, 1.38, 888, 754)],
        )
    if t < 185.7:
        return cut(
            "end",
            177.5,
            185.7,
            459,
            750,
            [
                (0, 1.12, 998, 478),
                (1.98, 1.23, 982, 460),
                (3.55, 1.43, 1216, 463),
                (4.46, 1.12, 971, 471),
                (7.41, 1.27, 1096, 477),
                (8.2, 1.17, 976, 496),
            ],
            [(0, "bolt", 1327, 432, 74), (3.9, "bolt", 1323, 438, 103)],
        )
    if t < 194.55:
        return cut(
            "strike",
            185.7,
            194.55,
            0,
            265,
            [
                (0, 1.17, 976, 496),
                (0.92, 1.23, 997, 479),
                (2.39, 1.66, 1315, 484),
                (3.1, 1.6, 1291, 479),
                (4.37, 1.56, 739, 479),
                (5.44, 1.37, 824, 473),
                (6.26, 1.1, 958, 493),
                (6.83, 1.26, 952, 466),
                (8.84, 1.16, 965, 468),
            ],
            [(0.6, "bolt", 1323, 450, 166), (6.54, "hit", 1325, 457, 1.18)],
        )
    if t < 200:
        return cut(
            "end",
            194.55,
            200,
            897,
            1054,
            [
                (0, 1.2, 1077, 451),
                (1.67, 1.39, 1164, 474),
                (2.48, 1.22, 1099, 463),
                (4.23, 1.04, 953, 527),
                (5.45, 1, 960, 630),
            ],
            [(2.71, "hit", 1327, 453, 1.16, True)],
        )
    if t < 205.6:
        return cut(
            "win",
            200,
            205.6,
            108,
            272,
            [(0, 1, 960, 630), (1.69, 1, 960, 631), (3, 1.21, 960, 574), (5.6, 1.39, 960, 570)],
        )
    if t < 210:
        return fan(t - 205.6), False
    return brand(t - 210, True), False
