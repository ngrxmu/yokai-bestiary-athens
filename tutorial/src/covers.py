"""Typeset the three cover compositions on the game's own Olympus, Zeus and Athena art."""

from film import Image, ImageDraw, np, label, base
from PIL import ImageFilter


def cover(w, h, name):
    tall = h > w
    im = Image.open(base / "olympus.webp").convert("RGB")
    sw, sh = im.size
    k = max(w / sw, h / sh)
    im = im.resize((round(sw * k), round(sh * k)), Image.Resampling.LANCZOS)
    x = (im.width - w) // 2
    im = im.crop((x, 0, w + x, h)).filter(ImageFilter.GaussianBlur(4))
    y, x = np.mgrid[0:h, 0:w]
    z = 0.14 + 0.68 * np.exp(
        -(
            ((x / w - (0.54 if tall else 0.74)) / 0.44) ** 2
            + ((y / h - (0.72 if tall else 0.46)) / 0.47) ** 2
        )
    )
    im = Image.fromarray(
        np.uint8(np.asarray(im) * z[:, :, None] + [5, 11, 20])
    ).convert("RGBA")

    def lay(n, x, y, size, angle):
        card = Image.open(f"work/cards/{n}.png").convert("RGBA")
        card = card.resize(
            (round(size * 2 / 3), size), Image.Resampling.LANCZOS
        ).rotate(angle, resample=Image.Resampling.BICUBIC, expand=True)
        pos = round(x - card.width / 2), round(y - card.height / 2)
        shadow = Image.new("RGBA", card.size)
        shadow.putalpha(card.getchannel("A").filter(ImageFilter.GaussianBlur(18)))
        im.alpha_composite(shadow, (pos[0] + 4, pos[1] + 20))
        im.alpha_composite(card, pos)

    if tall:
        lay(79, 770, 965, 690, -11)
        lay(23, 392, 976, 875, 6)
    else:
        lay(79, w * 0.87, h * 0.54, round(w * 0.35), -11)
        lay(23, w * 0.695, h * 0.50, round(w * 0.49), 6)
    d = ImageDraw.Draw(im)
    gold = "#ffdc88"
    d.rounded_rectangle((25, 25, w - 25, h - 25), radius=18, outline="#b49152", width=3)
    if tall:
        label(d, (540, 113), "妖 怪 图 鉴  ·  雅 典 篇", 47, gold, "mm", True)
        label(d, (540, 269), "从零上手", 146, "#fffaeb", "mm", False, 4)
        label(d, (540, 446), "新手全教程", 148, gold, "mm", False, 4)
    else:
        x = round(0.061 * w)
        label(
            d,
            (x, int(h * 0.206)),
            "妖 怪 图 鉴     /     雅 典 篇 新 手 教 程",
            int(0.026 * w),
            gold,
            "lm",
            True,
        )
        d.line((x, h * 0.27, w * 0.455, h * 0.27), "#d4aa5b", 3)
        label(d, (x, h * 0.42), "从零上手", round(w * 0.082), "#fffae8", "lm", False, 4)
        label(d, (x, h * 0.62), "擂台到夺冠", round(w * 0.082), gold, "lm", False, 4)
        label(
            d,
            (x, h * 0.821),
            "核心攻守  ·  五区词条  ·  神器器灵  ·  六人联赛",
            round(0.0195 * w),
            "#c6e8ff",
            "lm",
            True,
        )
    im = im.convert("RGB")
    im.save("output/" + name + ".png", optimize=True)
    if name == "cover-16x9":
        im.resize((1280, 720), Image.Resampling.LANCZOS).save(
            "output/poster.jpg", quality=93
        )


cover(1920, 1080, "cover-16x9")
cover(1600, 1200, "cover-4x3")
cover(1080, 1440, "cover-xiaohongshu")
