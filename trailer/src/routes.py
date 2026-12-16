"""The cards follow their actual in-battle paths. The printed faces always
show the catalogue values, combat values are labelled separately."""

from math import pi, sin

from cinema import (
    arena,
    card,
    ease,
    flare,
    glow,
    mix,
    ring,
    seg,
    sparks,
    ss,
    strike,
    tx,
)

GOLD = (62, 169, 255)
BLUE = (252, 171, 64)
LEAF = (111, 211, 105)
EMBER = (43, 96, 255)
VIOLET = (234, 104, 159)


def ground(t, color, y=488):
    im = arena(t + 10, 1.24 + 0.013 * t, 0.32)
    glow(im, 960, y, 1100, color, 0.28, 655)
    ring(im, 960, 718, 927, -3.8 * t, 0.35, "gold", 0.22)
    return im


def heading(im, label, x, y, k=1, scale=1):
    tx(im, label, x, y, 54, "gold", 8, k, scale)
    for d in [-1, 1]:
        seg(im, (x + 18 * d, y + 53), (x + 162 * d, y + 53), (64 * k, 113 * k, 158 * k), 2)
    tx(im, "◆", x, y + 53, 17, "gold", 0, k)


def arc(im, a, b, bend, p, color):
    def point(u):
        return mix(a[0], b[0], u), mix(a[1], b[1], u) - bend * sin(pi * u)

    # Taper each segment of the illuminated trail toward its tail.
    for j in range(36):
        u = max(0, p - j * 0.012)
        amp = sin(pi * p) * (1 - j / 36)
        if amp > 0.01:
            x, y = point(u)
            seg(im, point(max(0, u - 0.014)), (x, y), tuple(v * amp for v in color), int(2 + 6 * amp))
            if j % 3 == 0:
                glow(im, x, y, 83, color, amp * 0.36)
    return point(p)


def forge_intro(t):
    im = ground(t, VIOLET)
    k = ease(t / 0.65)
    r = ss((t - 1.16) / 0.93)
    ring(im, 960, 471, 486, 8 * t, 0.45, "blue")
    glow(im, 960, 480, 690, VIOLET, 0.52)
    for side, num in [(-1, 39), (1, 41)]:
        u = ease((t - 1.26 - 0.2 * side) / 0.97)
        x = 960 + side * (170 + 420 * u)
        y = 478 - 12 * sin(1.8 * t + side)
        glow(im, x, y, 454, EMBER, 0.64 * u)
        card(im, num, x, y, 339 + 34 * u, -24 * side, 5 * side, 4, u, shine=(t - 1.8 - 0.23 * side) / 1.42)
        tx(im, "太阳信徒" if side < 0 else "锻炉独眼巨人", x, 828, 44, "pale", 5, u)
    card(
        im,
        105,
        960,
        480,
        511 - 112 * r + 31 * (1 - k),
        173 * (1 - k) - 7 + 3 * t,
        4 * (1 - k),
        3,
        k,
        shine=(t - 0.27) / 1.72,
    )
    tx(im, "雷霆   ×   烈焰", 960, 143, 54, "gold", 8, r)
    tx(im, "星穹雷刃", 960, 828, 47, "gold", 7, k)
    for at in [0.16, 1.72]:
        strike(im, t - at, 1003, 293, 12, 0.77)
    sparks(im, t + 111)
    return im


def recast(t):
    im = ground(t, EMBER)
    p = ss((t - 0.44) / 1.67)
    for i, x in enumerate([410, 1510]):
        u = p if i else 1 - p
        glow(im, x, 540, 471, VIOLET if i == 0 else GOLD, 0.17 + 0.35 * u)
        ring(im, x, 534, 337, t * (12 if i else -12), 0.28 + 0.56 * u, "gold" if i else "blue")
        heading(im, ["失灵区", "牌库顶"][i], x, 151, 0.54 + 0.46 * u)
    for i in range(3):
        card(im, -1, 1490 + 26 * i, 574 - 14 * i, 280, -23, -1 + 4 * i, 8, light=0.45)
    tx(im, "铸灵", 960, 677, 80, "gold", 14, ease(t / 0.51))
    tx(im, "神匠回炉术", 960, 788, 39, "pale", 6, ease(t / 0.51))
    x, y = arc(im, (410, 535), (1510, 517), 174, p, GOLD)
    glow(im, x, y, 390, EMBER, 0.86 * p)
    card(
        im,
        105,
        x,
        y,
        323 + 58 * sin(p * pi),
        13 - 28 * p,
        -7 + 14 * p,
        9 * sin(pi * p),
        shine=(t - 0.58) / 1.78,
        light=0.62 + 0.38 * p,
    )
    flare(im, 1510, 747, 1.26, ss((t - 1.84) / 0.51))
    sparks(im, t + 65, 0.7 + 0.3 * p)
    return im


def relay(t):
    im = ground(t, EMBER)
    k = ease(t / 0.45)
    x = 1430
    ring(im, x, 492, 455, -13 * t, 0.54)
    glow(im, x, 486, 543, EMBER, 0.57)
    card(im, 41, x, 454 + 11 * sin(1.85 * t), 401, -22 + 4 * t, 4, -3, k, shine=(t - 1.97) / 1.22)
    heading(im, "星穹雷刃   ·   归手技", 533, 154, k)
    power = 4
    for i in range(2):
        u = ease((t - 0.18 - 0.88 * i) / 0.48)
        s = ss((t - 0.4 - i * 0.95) / 0.84)
        y = 379 + i * 286
        x1, y1 = arc(im, (748, y), (1420, 461), 94, s, GOLD)
        glow(im, x1, y1, 197, GOLD, 0.72 * sin(pi * s))
        if s > 0.78:
            power += 3
        card(im, 105, 246, y, 169, 13, -6, 4, u, shine=(t - 0.17 - i * 0.98) / 0.86)
        tx(im, ["信徒召回", "战败归手"][i], 497, y, 45, "pale", 4, u)
        tx(im, "+3 攻", 783, y, 68, "gold", 2, u)
        flare(im, 1340, 490, 1, 0.59 * sin(pi * s))
    tx(im, "独眼巨人   ·   " + str(power) + " 攻", x, 830, 51, "gold", 5, k)
    sparks(im, t + 8, 0.67)
    return im


def forest(t):
    # The burial trigger resolves first; the later pickup lands on top.
    im = ground(t, LEAF)
    out = ss((t - 0.24) / 1.04)
    first = ss((t - 1.53) / 1.38)
    second = ss((t - 3.57) / 1.49)
    reveal = ss((t - 5.5) / 0.81)
    xs = [330, 960, 1590]
    for j, x in enumerate(xs):
        heading(im, ["结界区", "退场区", "牌库顶"][j], x, 149)
        glow(im, x, 512, 436, [LEAF, VIOLET, GOLD][j], 0.36)
        ring(im, x, 689, 287, t * 8 + 10 * j, 0.37, "gold" if j != 1 else "blue", 0.31)
    for i in range(3):
        card(im, 47, 189 + 122 * i, 507 + abs(1 - i) * 22, 232, 8, (i - 1) * 8, 0, light=0.93)
    tx(im, "橡木树精 × 3", 324, 800, 42, "gold", 3)
    for i in range(3):
        card(im, -1, 1590 + 12 * i, 541 + 7 * i, 238, -17, i * 4, 4, light=0.44)
    x, y = arc(im, (431, 540), (875, 537), 175, out, LEAF)
    card(im, 50, x, y, 257 + 38 * sin(out * pi), -13 + 26 * out, 6 - 14 * out, 2, shine=t / 1.41)
    x, y = arc(im, (858, 480), (1550, 524), 166, first, GOLD)
    behind = (x - 64 * second, y + 26 * second)

    def soldier():
        card(im, 0, *behind, 254 + 41 * sin(first * pi), -13 * first, -5 * second, 4, shine=(t - 1.46) / 1.32)

    def huntress():
        x, y = arc(im, (1046, 493), (1636, 477), 151, second, LEAF)
        card(im, 54, x, y, 258 + 41 * sin(second * pi), 9 - 16 * second, 4, 4, shine=(t - 3.58) / 1.54)

    if first < 0.91:
        huntress()
        soldier()
    else:
        soldier()
        huntress()
    flare(im, 1590, 708, 1.07, 0.59 * first)
    tx(im, "林地精灵入墓" if t < 3.36 else "宁芙回收猎手", 960, 800, 42, "pale", 4)
    tx(im, "新兵先回顶" if reveal < 0.5 else "猎手先出战", 1590, 800, 44, "gold", 4, first)
    if second >= 0.9:
        for x, y, v in [(1435, 359, "2"), (1722, 284, "1")]:
            glow(im, x, y, 74, LEAF, 0.62 * reveal)
            tx(im, v, x, y, 56, "gold", 0, reveal, 1, True)
    sparks(im, t + 84, 0.54)
    return im


def seats(t):
    im = ground(t, GOLD)
    tx(im, "6 张角色牌    ·    2 个席位", 960, 148, 57, "gold", 8)
    for i, (team, cx) in enumerate([([0, 4, 8], 504), ([60, 61, 68], 1416)]):
        ring(im, cx, 724, 438, 12 * t, 0.72, "gold" if not i else "blue", 0.22)
        for j, no in enumerate(team):
            p = ease((t - 0.08 * j - 0.079 * i) / 0.66)
            spread = ss((t - 0.44 - 1.2 * i) / 0.86)
            pos = j - 1
            x = cx + pos * (116 + 134 * spread)
            y = 485 + pos * pos * 33 + (1 - p) * 620
            card(
                im,
                no,
                x,
                y,
                292 + 12 * spread,
                -13 * pos,
                5 * pos,
                3,
                p,
                shine=(t - 0.33 * j - 1.25 * i) / 1.21,
            )
        tx(im, ["第 1 席   ·   斯巴达", "第 2 席   ·   戈耳工"][i], cx, 815, 51, "gold", 4)
    sparks(im, t, 0.54)
    return im


def exchange(t):
    im = ground(t, BLUE)
    p = ss((t - 0.35) / 1.48)
    heading(im, "己方结界", 451, 151)
    heading(im, "擂台", 1472, 151)
    ring(im, 1468, 505, 357, 10 * t, 0.57)
    for j in range(2):
        card(im, 60 + j, 225 + 194 * j, 510, 270, 5, -6 + 6 * j, 3)
    x, y = arc(im, (1475, 486), (780, 556), -110, p, BLUE)
    card(im, 14, x, y, 334 - 109 * p, 13 - 24 * p, -4 + 10 * p, 6)
    x, y = arc(im, (572, 511), (1475, 486), 154, p, GOLD)
    card(im, 68, x, y, 289 + 80 * p, -8 + 21 * p, 4 - 8 * p, -2, shine=(t - 0.17) / 1.36)
    tx(im, "姐妹同席", 356, 814, 45, "pale", 5)
    tx(im, "另占 1 席", 784, 814, 42, "blue", 4, p)
    tx(im, "美杜莎   ·   7 攻 15 防", 1470, 814, 48, "gold", 4, p)
    flare(im, 1475, 730, 1, p * 0.76)
    sparks(im, t + 7, 0.59)
    return im


def merge(t):
    im = ground(t, VIOLET)
    u = ss((t - 0.68) / 1.13)
    ring(im, 960, 492, 448, -15 * t, 0.56, "blue")
    for side in [-1, 1]:
        x = 960 + side * (509 + 158 * u)
        y = 495 + 59 * u
        ring(im, x, y, 312, 32 * t, 0.47 * (1 - u), "blue")
        card(im, 81, x, y, 340 * (1 - u), side * 92 * u, side * 19 * u, 4, 1 - u)
        flare(im, x, y, 1, 0.9 * sin(u * pi))
        tx(im, "本战移除", x, 798, 44, "blue", 5, ss(t / 0.36))
    card(im, 81, 960, 471, 352 + 71 * u, 12 - 17 * u, -4 + 8 * u, 2, shine=(t - 0.11) / 1.72)
    tx(im, "退场区    9    →    6", 960, 145, 55, "gold", 7, ss(t / 0.43))
    tx(im, "化为骨魔   ·   回到牌顶", 960, 838, 47, "gold", 4, u)
    glow(im, 961, 527, 482, VIOLET, 0.76 * sin(pi * u))
    sparks(im, t + 71)
    return im


def nine(t):
    im = ground(t, VIOLET)
    heading(im, "退场区   ·   9 张冥府牌", 960, 177, ease(t / 0.37))
    order = [81, 82, 81, 81, 82, 82, 82, 82, 81]
    for i, n in enumerate(order):
        d = i - 4
        k = ease((t - 0.048 * i) / 0.57)
        x = 960 + d * (113 + 98 * k)
        y = 490 + 4 * d**2 + 534 * (1 - k)
        card(im, n, x, y, 203, -3 * d, d * 1.93, 3, k, shine=(t - 0.08 * i - 0.5) / 1.12)
        tx(im, str(i + 1), x, 777, 48, "pale", 0, k, 1, True)
    sparks(im, t + 41, 0.71)
    return im
