"""Publication art in three independently staged layouts."""

from cinema import (
    W,
    arena,
    art,
    blank,
    card,
    center,
    cv,
    fit,
    flare,
    glow,
    move,
    np,
    overlay,
    premult,
    ring,
    seg,
    sparks,
    strike,
    tx,
)


def title(im, x, y, w=590):
    center(im, fit(art("title"), w, w / 3), x, y, 1, True)
    tx(im, "雅典篇", x, y + w * 0.211, round(w * 0.075), "gold", 19)
    for j in (-1, 1):
        u = x + w * 0.234 * j
        v = y + w * 0.211
        seg(im, (u, v), (x + j * w * 0.421, v), (80, 171, 224), 2)
        tx(im, "◆", u, v, 23, "gold")


def hook(im, x, y, k=1):
    def line(s, a, b, size, style="gold", latin=False, sp=4):
        tx(im, s, x + round(a * k), y + round(b * k), round(size * k), style, sp, latin=latin)

    line("1", -210, -130, 254, latin=True)
    line("张牌", 82, -128, 162, "ivory", sp=13)
    line("连破", -211, 104, 161, "ivory")
    line("4", 71, 81, 259, "gold", True)
    line("张", 290, 103, 162, "ivory")
    flare(im, x - 42 * k, y - 3 * k, 1.04 * k, 0.88)


def wide(ratio):
    rect = ratio == "16x9"
    sw = 1920 if rect else 1440
    im = arena(1, 1.23, 0.54, "left")
    x = 1371 if rect else 1108
    x0 = 495 if rect else 359
    ring(im, x, 536, 638, 8, 0.72)
    glow(im, x, 513, 800, (245, 149, 72), 0.96)
    strike(im, 0.009, x - 241, 869, 17, 0.88)
    strike(im, 0.021, x + 263, 852, 89, 0.9)
    for j in [-1, 1]:
        card(im, 33 if j == 1 else 68, x + j * 299, 633, 425, -31 * j, 24 * j, 7, light=0.62)
    sparks(im, 4, 0.96)
    card(im, 23, x, 545, 651 if rect else 611, -13, 7, 1, light=1.06)
    flare(im, x + 46, 154 if rect else 178, 0.88, 0.93)
    # restore a clean dark area for typography
    layer = np.zeros((1080, sw, 4), "uint8")
    layer[:, :, :3] = (21, 11, 3)
    a = np.clip((x0 + 495 - np.arange(sw)) / 224, 0, 1) * 0.51
    layer[:, :, 3] = np.uint8(255 * a)
    overlay(im, premult(layer), 0, 0)
    title(im, x0, 266 if rect else 298, 748 if rect else 575)
    hook(im, x0, 720 if rect else 724, 1.03 if rect else 0.774)
    out = im[:, :sw]
    if not rect:
        out = cv.resize(out, (1600, 1200), interpolation=cv.INTER_LANCZOS4)
    cv.imwrite("output/cover-" + ratio + ".png", out, [cv.IMWRITE_PNG_COMPRESSION, 7])


def tall():
    bg = arena(1, 1.3, 0.46)
    top = move(bg, 926, 532, 1.14, 810, 1080)
    im = blank()
    im[:, 555:1365] = top
    x = 960
    ring(im, 960, 750, 408, 14, 0.76)
    original = im.copy()
    strike(im, 0.014, x - 250, 884, 11, 0.63)
    strike(im, 0.016, x + 222, 863, 39, 0.7)
    im[:438] = cv.blendLinear(
        im[:438],
        original[:438],
        np.repeat(np.clip((np.arange(438, dtype="f")[:, None] - 334) / 104, 0, 1), W, 1),
        np.repeat(np.clip((438 - np.arange(438, dtype="f")[:, None]) / 104, 0, 1), W, 1),
    )
    im[:445] = cv.multiply(
        im[:445],
        cv.cvtColor(
            np.repeat(np.uint8(np.interp(np.arange(445), [335, 445], [112, 255]))[:, None], W, 1),
            cv.COLOR_GRAY2BGR,
        ),
        scale=1 / 255,
    )
    glow(im, 960, 738, 557, (238, 167, 40), 0.6)
    for j in [-1, 1]:
        card(im, 33 if j == 1 else 68, x + j * 225, 799, 316, -12 * j, 21 * j, 0, light=0.82)
    sparks(im, 6)
    card(im, 23, 964, 741, 437, 3, -4, 3, light=1.07)
    flare(im, 948, 470, 0.83, 0.98)
    title(im, 960, 114, 416)
    tx(im, "1 张牌，连破 4 张", 960, 318, 84, "gold", 1)
    flare(im, 960, 413, 0.87, 0.85)
    portrait = cv.resize(im[:, 555:1365], (1080, 1440), interpolation=cv.INTER_LANCZOS4)
    cv.imwrite("output/cover-xiaohongshu.png", portrait, [cv.IMWRITE_PNG_COMPRESSION, 7])


if __name__ == "__main__":
    for n in ["16x9", "4x3"]:
        wide(n)
    tall()
    ims = [cv.imread("output/cover-" + s + ".png") for s in ["16x9", "4x3", "xiaohongshu"]]

    def sample(h):
        return np.hstack([fit(p, h * p.shape[1] / p.shape[0], h) for p in ims])

    cv.imwrite("work/covers.jpg", sample(430))
    cv.imwrite("work/small.jpg", sample(160))
