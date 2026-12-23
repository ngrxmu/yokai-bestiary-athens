"""The game's own Athena key art. Typeset each format at delivery size."""

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

from stage import GOLD, IVORY, RED, ROOT, base, face, write


def cover(w, h, filename, centre, hero, lead, rows, span, foot, tall=False):
    source = Image.open(base / "athena.webp").convert("RGB")
    poster = Image.new("RGB", (w, h), "#081220")
    sky = ImageOps.fit(source, (w, hero), centering=centre, method=Image.Resampling.LANCZOS)
    poster.paste(sky)
    # Preserve the figure and the owl with a separate fade below the portrait.
    y, x = np.ogrid[:h, :w]
    if tall:
        alpha = np.minimum(1, np.maximum(0.97 - np.clip((y - 550) / 480, 0, 0.97), 0))
        alpha = alpha * (0.38 + 0.62 * np.clip((x - 220) / 520 + y / 700, 0, 1))
    else:
        alpha = 0.35 + 0.65 * np.clip((x / w - 0.31) / 0.34, 0, 1)
        alpha = alpha * (1 - 0.36 * np.clip((y / h - 0.6) / 0.4, 0, 1))
    poster = Image.fromarray(
        (
            np.asarray(poster) * alpha[:, :, None] + np.array([2, 10, 21]) * (1 - alpha[:, :, None])
        ).astype("uint8")
    ).convert("RGBA")
    layer = Image.new("RGBA", poster.size)
    d = ImageDraw.Draw(layer)
    x, y, l = lead
    logo = Image.open(base / "title.webp").convert("RGBA")
    logo = logo.resize((l, l // 3), Image.Resampling.LANCZOS)
    # The title is supplied as gold lettering on black for additive compositing.
    pixels = np.array(logo).astype("f")
    glow = pixels[:, :, :3].max(axis=2)
    pixels[:, :, 3] = glow
    pixels[:, :, :3] *= 255 / np.maximum(1, glow[..., None])
    layer.alpha_composite(Image.fromarray(pixels.clip(0, 255).astype("uint8")), (x, y))
    if tall:
        write(d, x + 5, y + l // 3 + 50, "雅 典 篇", 54, GOLD, anchor="lm")
    else:
        d.line((x + l + 37, y + 20, x + l + 37, y + l // 3 - 16), "#DAAF70", 2)
        write(d, x + l + 72, y + l // 6 + 4, "雅 典 篇", round(l * 0.155), GOLD, anchor="lm")
    x, y, s = rows
    f = face(s)
    big = face(round(s * 1.56), "num")
    x1 = x + round(f.getlength("还剩")) + 24
    x2 = x1 + round(big.getlength("10")) + 20
    d.text((x, y), "还剩", font=f, anchor="lm", fill=IVORY)
    d.text((x1, y - 11), "10", font=big, anchor="lm", fill=GOLD)
    d.text((x2, y), "张牌", font=f, anchor="lm", fill=IVORY)
    write(d, x, y + round(s * 1.29), "怎么就输了？", s, GOLD, "song", span, "lm")
    # A subtly tilted tenth card interrupts the even nine-seat line.
    fy = foot
    write(d, x, fy, "新手教学", round(s * 0.42), IVORY, "song", span, "lm")
    xx = x + round(s * 2.06)
    delta = round((span * 0.92 - (xx - x)) / 10)
    for i in range(10):
        cx = xx + delta * i
        a = int(delta * 0.34)
        b = int(delta * 0.455)
        tile = Image.new("RGBA", (a * 2 + 6, b * 2 + 6))
        brush = ImageDraw.Draw(tile)
        brush.rounded_rectangle(
            (3, 3, 2 * a + 3, 2 * b + 3),
            5,
            fill="#8f302b" if i == 9 else "#102235",
            outline=RED if i == 9 else "#cdb07c",
            width=3,
        )
        brush.regular_polygon(
            (a + 3, b + 3, a // 2), 4, rotation=45, fill="#FFC69D" if i == 9 else "#C9B88F"
        )
        if i == 9:
            tile = tile.rotate(-16, resample=Image.Resampling.BICUBIC, expand=1)
            fy -= int(0.34 * delta)
        layer.alpha_composite(tile, (cx - tile.width // 2, fy - tile.height // 2))
    shadow = Image.new("RGBA", poster.size, (1, 5, 14, 255))
    shadow.putalpha(
        layer.getchannel("A").filter(ImageFilter.MaxFilter(11)).filter(ImageFilter.GaussianBlur(9))
    )
    poster.alpha_composite(shadow)
    poster.alpha_composite(layer)
    out = poster.convert("RGB")
    dest = ROOT / "dist"
    out.save(dest / (filename + ".png"), optimize=True)
    if w == 1920:
        out.save(dest / "poster.jpg", quality=88, subsampling=2, optimize=True)
    return out


if __name__ == "__main__":
    canvases = [
        cover(1920, 1080, "cover-16x9", (0.5, 0.5), 1080, (110, 107, 385), (117, 449, 161), 979, 898),
        cover(1600, 1200, "cover-4x3", (0.88, 0.5), 1200, (91, 100, 350), (86, 568, 147), 907, 986),
        cover(
            1080,
            1440,
            "cover-xiaohongshu",
            (0.96, 0.5),
            1040,
            (58, 61, 348),
            (80, 863, 150),
            942,
            1285,
            True,
        ),
    ]
    for size in [220, 515]:
        overview = Image.new("RGB", (size * 3 + 16, round(size * 4 / 3)), "#242a32")
        for j, x in enumerate(canvases):
            x = x.copy()
            x.thumbnail((size, size * 2), Image.Resampling.LANCZOS)
            overview.paste(x, ((size + 8) * j, 0))
        overview.save(ROOT / f"covers-{size}.jpg", quality=95)
