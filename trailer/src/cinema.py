"""Card cinematography. All angles are degrees in the card's local frame.
BGR premultiplied assets, reference frame 1920 × 1080, sampled at 30 fps."""

import math
from functools import lru_cache
from math import cos, pi, radians, sin

import cv2 as cv
import numpy as np
from PIL import Image, ImageDraw, ImageFont

cv.setNumThreads(2)
W, H = 1920, 1080
A = "../public/art/"
F = "/System/Library/Fonts/Supplemental/"


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def ss(t):
    t = clamp(t)
    return t * t * (3 - 2 * t)


def ease(t):
    return 1 - (1 - clamp(t)) ** 3


def mix(a, b, p):
    return a + (b - a) * p


def blank():
    return np.zeros((H, W, 3), "uint8")


def fit(im, w, h):
    return cv.resize(im, (round(w), round(h)), interpolation=cv.INTER_LINEAR)


def cvart(n):
    return cv.imread(A + str(n) + ".webp")


@lru_cache(150)
def art(n):
    return cvart(n)


def move(im, x, y, z, w=W, h=H, ox=None, oy=None):
    # Focal point (x,y) in source pixels. Screen center by default.
    ox = w / 2 if ox == None else ox
    oy = h / 2 if oy == None else oy
    return cv.warpAffine(
        im,
        np.float32([[z, 0, ox - x * z], [0, z, oy - y * z]]),
        (w, h),
        flags=cv.INTER_LINEAR,
        borderMode=cv.BORDER_REPLICATE,
    )


def scale(im, r):
    if abs(r - 1) < 0.005:
        return im
    return cv.convertScaleAbs(im, alpha=max(0, r))


def overlay(im, p, x, y, alpha=1.0, add=False):
    if alpha <= 0.001:
        return
    h, w = p.shape[:2]
    x = round(x)
    y = round(y)
    h0, w0 = im.shape[:2]
    u = max(0, x)
    v = max(0, y)
    e = min(w0, x + w)
    f = min(h0, y + h)
    if u >= e or v >= f:
        return
    roi = im[v:f, u:e]
    z = p[v - y : f - y, u - x : e - x]
    if z.ndim == 2:
        z = cv.cvtColor(z, cv.COLOR_GRAY2BGR)
    if add:
        cv.addWeighted(roi, 1, z, alpha, 0, roi)
    elif z.shape[2] == 4:
        a = z[:, :, 3]
        if alpha < 0.999:
            a = scale(a, alpha)
        shade = cv.cvtColor(cv.bitwise_not(a), cv.COLOR_GRAY2BGR)
        cv.multiply(roi, shade, dst=roi, scale=1 / 255)
        cv.addWeighted(roi, 1, cv.cvtColor(z, cv.COLOR_BGRA2BGR), alpha, 0, roi)
    else:
        cv.addWeighted(roi, 1 - alpha, z, alpha, 0, roi)


def center(im, z, x, y, a=1, add=False):
    overlay(im, z, x - z.shape[1] / 2, y - z.shape[0] / 2, a, add)


def premult(z):
    out = z.copy()
    out[:, :, :3] = (z[:, :, :3].astype("float32") * (z[:, :, 3:4] * (1 / 255))).astype("uint8")
    return out


@lru_cache(280)
def lettering(s, size, style="gold", sp=1, latin=False):
    if latin:
        font = ImageFont.truetype(F + "Times New Roman.ttf", size)
    elif style in ["sub", "pill"]:
        font = ImageFont.truetype("/System/Library/Fonts/STHeiti Medium.ttc", size)
    else:
        font = ImageFont.truetype(F + "Songti.ttc", size, index=0 if style != "pale" else 1)
    mask = Image.new("L", (int((size + sp) * (len(s) + 3)), 3 * size), 0)
    d = ImageDraw.Draw(mask)
    x = size
    for ch in s:
        d.text((x, size // 2), ch, 255, font=font, stroke_width=(1 if style == "sub" else 0))
        x += d.textlength(ch, font=font) + sp
    mask = mask.crop(mask.getbbox())
    pad = 12
    alpha = cv.copyMakeBorder(np.array(mask), pad, pad, pad, pad, cv.BORDER_CONSTANT)
    h, w = alpha.shape
    tones = {
        "gold": [(255, 235, 180), (255, 253, 218), (239, 187, 93), (255, 230, 162)],
        "pale": [(255, 251, 228), (255, 226, 172)],
        "sub": [(255, 253, 241), (243, 245, 251)],
        "pill": [(241, 219, 170), (255, 227, 168)],
        "blue": [(245, 255, 255), (134, 201, 255)],
        "ivory": [(255, 254, 247), (236, 223, 197)],
    }
    colors = tones[style]
    color = cv.resize(np.uint8(colors)[:, None, ::-1], (w, h), interpolation=cv.INTER_LINEAR)
    if style == "gold":
        color = np.clip(
            color.astype("int16") + np.random.default_rng(43).normal(0, 6, (h, w, 1)), 0, 255
        ).astype("uint8")
    shadow = cv.GaussianBlur(np.roll(alpha, 3, axis=0), (13, 13), 2.2)
    shadow = cv.max(alpha, scale(shadow, 1.22))
    if style == "sub":
        shadow = cv.max(shadow, cv.dilate(alpha, np.ones((4, 4), "uint8")))
    out = premult(np.dstack([color, alpha]))
    out[:, :, 3] = shadow
    return out


def tx(im, s, x, y, size, style="gold", sp=1, a=1, z=1, latin=False, left=False):
    if a <= 0.001:
        return
    p = lettering(s, size, style, sp, latin)
    if abs(z - 1) > 0.001:
        p = fit(p, p.shape[1] * z, p.shape[0] * z)
    center(im, p, x + (p.shape[1] / 2 - 12 if left else 0), y, a)


def seg(im, a, b, c, w=1):
    cv.line(im, tuple(map(round, a)), tuple(map(round, b)), tuple(map(int, c)), w, cv.LINE_AA)


def glow(im, x, y, r, col=(55, 152, 255), power=1, ry=None):
    if power < 0.002:
        return
    if ry == None:
        ry = r
    u, v, e, f = round(x - r), round(y - ry), round(x + r), round(y + ry)
    shape = (e - u, f - v)
    if min(shape) < 1:
        return
    p = cv.resize(glowimg(tuple(col)), shape, interpolation=cv.INTER_LINEAR)
    overlay(im, p, u, v, power, True)


@lru_cache(66)
def glowimg(col):
    xx = np.linspace(-1, 1, 255, dtype="float32") ** 2
    q = xx[:, None] + xx[None, :]
    return np.uint8(
        (np.maximum(0, np.exp(-q * 4) - 0.019) * 0.52 + np.exp(-q * 20) * 0.49)[:, :, None] * np.float32(col)
    )


def flare(im, x, y, r=1, k=1, c=(80, 168, 255)):
    if k < 0.005:
        return
    glow(im, x, y, 465 * r, c, k * 0.75, 22 * r)
    glow(im, x, y, 145 * r, c, k)
    glow(im, x, y, 120 * r, (240, 251, 255), k, 5 * r)
    glow(im, x, y, 21 * r, (255, 255, 255), k * 1.7)
    glow(im, x, y, 3 * r, (230, 250, 255), k, 91 * r)


def caption(im, title, s, x, y, w, a=1):
    tx(im, title, x, y, 38, "pale", 12, a)
    u = w * 0.5 * a
    for d in [-1, 1]:
        seg(im, (x + 17 * d, y + 57), (x + d * u, y + 57), [61 * a, 130 * a, 188 * a])
        seg(im, (x + d * u, y + 57), (x + d * (u - 28), y + 52), [58 * a, 112 * a, 163 * a])
    tx(im, "◆", x, y + 57, 20, "gold", 0, a)
    tx(im, s, x, y + 152, 98, "gold", 6, a, 1 + 0.045 * (1 - a))


@lru_cache(32)
def vignette(style):
    x, y = np.meshgrid(np.linspace(-1, 1, 480), np.linspace(-1, 1, 270))
    s = 1 - np.maximum(0, np.sqrt(x * x * 0.83 + y * y * 0.57) - 0.34) ** 1.7 * 0.73
    if style == "right":
        s *= 0.95 - 0.84 * np.clip(x * 1.55 + 0.33, 0, 1)
    if style == "left":
        s *= 0.95 - 0.84 * np.clip(-x * 1.55 + 0.33, 0, 1)
    return cv.cvtColor(fit(np.uint8(255 * s), W, H), cv.COLOR_GRAY2BGR)


def shade(im, style="center"):
    return cv.multiply(im, vignette(style), dst=im, scale=1 / 255)


@lru_cache(3)
def ringmap(tone):
    im = np.zeros((1250, 1250, 3), "uint8")
    c = (87, 166, 234) if tone == "gold" else (252, 190, 103)
    for r, s in [(411, 1), (428, 2), (480, 1), (486, 1), (558, 2), (569, 1), (608, 1)]:
        cv.circle(im, (625, 625), r, c, s, cv.LINE_AA)
    for i in range(240):
        t = i * pi / 120
        u, v = cos(t), sin(t)

        def pt(r, u=u, v=v):
            return (625 + r * u, 625 + r * v)

        seg(im, pt(560), pt(597 if not i % 5 else 579), c, 2 if not i % 5 else 1)
        if i % 20 == 0:
            seg(im, pt(365), pt(621), c)
            cv.circle(im, tuple(map(round, pt(454))), 17, c, 1, cv.LINE_AA)
            cv.circle(im, tuple(map(round, pt(454))), 4, c, -1, cv.LINE_AA)
        if not i % 10:
            q = t + pi / 4
            seg(im, pt(541), (625 + 541 * cos(q), 625 + 541 * sin(q)), c)
    return im


def ring(im, x, y, r, deg, k=0.36, tone="gold", tilt=1):
    s = round(2 * r)
    q = round(s * tilt)
    rot = cv.getRotationMatrix2D((625, 625), deg, r / 625)
    rot[:, 2] += [s / 2 - 625, s / 2 - 625]
    rot[1] *= tilt
    center(im, cv.warpAffine(ringmap(tone), rot, (s, q)), x, y, k, True)


@lru_cache(150)
def cardpic(i):
    return premult(cv.imread("work/cards/" + str(i) + ".png", -1))


def card(im, no, x, y, w, ry=0, rz=0, rx=0, a=1, shine=0, light=1):
    if w < 5 or a < 0.002 or abs(cos(radians(ry))) < 0.011:
        return
    # Perspective projection of card corners around the local X,Y,Z axes.
    r, b, p = map(radians, (ry, rz, rx))
    cr, sr = cos(r), sin(r)
    cb, sb = cos(b), sin(b)
    cp, sp = cos(p), sin(p)
    q = np.float32([[-0.5, -0.75], [0.5, -0.75], [0.5, 0.75], [-0.5, 0.75]]) * w
    vx = q[:, 0] * cr + q[:, 1] * sp * sr
    vy = q[:, 1] * cp
    vz = -q[:, 0] * sr + q[:, 1] * sp * cr
    z = 2000 / (2000 + vz)
    pts = np.float32([x + (vx * cb - vy * sb) * z, y + (vx * sb + vy * cb) * z]).T.copy()
    X = max(0, int(pts[:, 0].min()))
    Y = max(0, int(pts[:, 1].min()))
    E = min(W, int(pts[:, 0].max()) + 2)
    B = min(H, int(pts[:, 1].max()) + 2)
    if X >= E or Y >= B:
        return
    tex = cardpic(no if cr > 0 else -1)
    src = np.float32([[0, 0], [600, 0], [600, 900], [0, 900]])
    if cr < 0:
        src[:, 0] = 600 - src[:, 0]
    M = cv.getPerspectiveTransform(src, pts - np.float32([X, Y]))
    buf = cv.warpPerspective(tex, M, (E - X, B - Y))
    if light != 1:
        buf[:, :, :3] = scale(buf[:, :, :3], light)
    if 0 < shine < 1:
        yy, xx = np.ogrid[: B - Y, : E - X]
        d = (xx + X - x + 0.34 * (yy + Y - y)) / w + 1.04 - 2.08 * shine
        gl = (np.maximum(0, 1 - np.abs(d) * 5) ** 3 + np.maximum(0, 1 - np.abs(d) * 38) ** 3) * 0.54
        vx = np.uint8(np.clip(gl * buf[:, :, 3], 0, 255))
        buf[:, :, :3] = cv.add(buf[:, :, :3], cv.cvtColor(vx, cv.COLOR_GRAY2BGR))
    overlay(im, buf, X, Y, a)


def arena(t, z=1.14, dark=0.55, style="center", cx=836, cy=470):
    im = move(art("olympus"), cx + 10 * sin(0.68 * t), cy, z * 1.154)
    shade(im, style)
    return scale(im, dark)


rng = np.random.default_rng(77)
mote = rng.random((186, 6))


def sparks(im, t, k=1, size=1):
    for f, h, i, j, y, b in mote[: int(186 * min(k, 1.0))]:
        x = round((f * 2050 + t * (j - 0.36) * 78 + 17 * sin(i * 17 + t * 1.4)) % 2060 - 80)
        p = (h - t * (0.026 + 0.107 * y)) % 1
        py = round(1200 * p - 60)
        l = (0.42 + 0.5 * sin(t * (2 + b * 4) + i * 19)) * (0.64 + 0.46 * j) * min(1, p * 8, (1 - p) * 8)
        if l < 0.06:
            continue
        cd = (round(90 * l), round(199 * l), round(255 * l))
        s = round(size * (0.45 + 2 * b**4))
        cv.line(im, (x, py), (x + int(2 * j), py - int(s * 3 * y)), cd, max(1, s), cv.LINE_AA)
        if b > 0.85:
            glow(im, x, py, 16 * size, (27, 106, 222), l * 0.85)


def strike(im, time, x, y, seed=0, strength=1):
    if not (0 <= time < 0.52):
        return
    life = (1 - time / 0.53) ** 1.6 * (0.6 + 0.4 * cos(41 * time))
    rnd = np.random.default_rng(seed + int(time * 18))
    mask = np.zeros((540, 960), np.uint8)

    def arc(x1, y1, x2, y2, d=1):
        L = max(1, math.hypot(x1 - x2, y1 - y2))
        r = rnd.uniform(-0.17, 0.17)
        if L < 9:
            cv.line(
                mask,
                (round(x1), round(y1)),
                (round(x2), round(y2)),
                int(255 * d),
                2 if d > 0.87 else 1,
                cv.LINE_AA,
            )
            return
        cx = (x1 + x2) * 0.5 + (y2 - y1) * r
        cy = (y1 + y2) * 0.5 - (x2 - x1) * r
        arc(x1, y1, cx, cy, d)
        arc(cx, cy, x2, y2, d)
        if L > 48 and d > 0.5 and rnd.random() < 0.47:
            arc(cx, cy, cx + rnd.uniform(-0.58, 0.58) * L, cy + 0.5 * L, d * 0.46)

    arc(x / 2 + rnd.uniform(-165, 165), -80, x / 2, y / 2)
    core = fit(mask, W, H)
    blue = cv.GaussianBlur(mask, (15, 15), 3)
    zz = fit(cv.merge([scale(blue, 4.5), scale(blue, 2.5), scale(blue, 1.38)]), W, H)
    cv.addWeighted(im, 1, zz, life * strength, 0, im)
    cv.addWeighted(im, 1, cv.cvtColor(core, cv.COLOR_GRAY2BGR), life * strength * 2, 0, im)
    glow(im, x, y, 940, (235, 152, 100), life * 0.62 * strength)
    flare(im, x, y, 1.5, life * strength, (255, 184, 123))


def burst(im, t, x, y, k=1, ice=False):
    if not (0 <= t < 1.05):
        return
    color = (255, 193, 85) if ice else (71, 170, 255)
    val = k * (1 - t) ** 2
    for b, i, j, v, ra, rb in mote[:98]:
        ang = pi * 2 * b
        d = (75 + 870 * j) * (1 - (1 - t) ** 2.6)
        u = x + cos(ang) * d
        v = y + sin(ang) * d * 0.66 + t * t * 175
        r = (1 - t) ** 3 * 53 * i
        seg(
            im,
            (u, v),
            (u + cos(ang) * r, v + sin(ang) * r),
            [int(min(255, o * val * (0.62 + i))) for o in color],
            1 + int(3 * ra * val),
        )
    flare(im, x, y, 0.6 + t * 2, val * 1.8, color)
