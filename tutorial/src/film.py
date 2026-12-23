"""Render live UI sequences, structured rule diagrams and tabletop motion cards into 1080p30."""

import sys, math, subprocess, json
from pathlib import Path
from functools import lru_cache
import numpy as np, cv2
from PIL import Image, ImageFont, ImageDraw
import imageio_ffmpeg
from assets import base, song, hei

cv2.setNumThreads(2)
W, H = 1920, 1080
gold = "#ffdf96"
white = "#fff5dc"
blue = "#8ee5ff"
coral = "#ffac8c"
muted = "#b6cae0"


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


@lru_cache(maxsize=16)
def card(n):
    return cv2.imread(f"work/cards/{n}.png", -1)


def ease(t):
    return 1 - (1 - max(0, min(1, t))) ** 3


def zoom(bg, z, px=0.5, py=0.5):
    h, w = bg.shape[:2]
    k = max(W / w, H / h) * z
    return cv2.warpAffine(
        bg,
        np.array([[k, 0, -(k * w - W) * px], [0, k, -(k * h - H) * py]], "f"),
        (W, H),
        flags=cv2.INTER_LINEAR,
        borderMode=cv2.BORDER_REPLICATE,
    )


@lru_cache(maxsize=12)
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
    text = row["text"]
    size = 43
    while font(size, True).getlength(text) > 1800 and size > 32:
        size -= 1
    label(d, (960, 1027), text, size, white, "mm", True, 2)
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


DIAGRAM_KINDS = ("slots", "round", "zones", "flow", "copy", "craft")


def prepare(sheet, row):
    left, right = row["key"].split(":")
    title, a, b = row["label"].split(" / ")
    im = Image.fromarray(sheet[:, :, ::-1])
    d = ImageDraw.Draw(im)
    if left in DIAGRAM_KINDS:
        label(d, (960, 215), title, 78, gold)
        label(d, (515, 855), a, 46, white, "mm", True)
        label(d, (1405, 855), b, 46, blue, "mm", True)
        d.line((835, 855, 1070, 855), "#ffc880", 3)
        d.polygon([(1070, 844), (1070, 866), (1095, 855)], gold)
    else:
        label(d, (960, 385), a, 50, gold, "mm", True)
        label(d, (960, 675), b, 52, blue, "mm", True)
        d.line((735, 528, 1185, 528), "#755735", 3)
    sheet[:] = np.asarray(im)[:, :, ::-1]


@lru_cache(None)
def chip(s, selected, sub="", w=250, h=285):
    im = Image.new("RGBA", (w, h))
    d = ImageDraw.Draw(im)
    fill = ["#142437", "#22485b", "#8a342e"][selected]
    stroke = ["#486580", gold, coral][selected]
    d.rounded_rectangle(
        (8, 12, w - 8, h - 12), radius=19, fill=fill, outline=stroke, width=4
    )
    d.line((36, 44, w - 36, 44), stroke, 2)
    title_size = 56 if len(s) < 4 else 42 if len(s) <= 5 else 34
    if sub:
        label(d, (w // 2, h // 2 - 28), s, title_size, gold if selected else white, "mm", True)
        for idx, part in enumerate(sub.split("\n")):
            label(d, (w // 2, h // 2 + 34 + idx * 38), part, 28, blue if selected else muted, "mm", True)
    else:
        label(d, (w // 2, h // 2), s, title_size, white, "mm", True)
    d.line((36, h - 44, w - 36, h - 44), stroke, 2)
    return sprite(im)


def motion(out, row, f, t):
    left, right = row["key"].split(":")
    particles(out, f / 30)
    if left == "zones":
        nodes = [
            ("牌库", "顶翻牌\n底潜航"),
            ("擂台", "攻守交战\n触发技能"),
            ("结界区", "固定 9 席\n提供驻场"),
            ("退场区", "摆渡/归冥\n冥响回春"),
            ("手牌失灵", "装备/充能\n铸灵回库"),
        ]
        for j, (name, sub) in enumerate(nodes):
            u = ease((t - 0.06 * j) * 6)
            x = 240 + j * 360
            if j < len(nodes) - 1:
                cv2.arrowedLine(
                    out, (x + 150, 520), (x + 210, 520), (139, 219, 249), 4, cv2.LINE_AA, tipLength=0.28
                )
            place(out, chip(name, int(u > 0.7), sub, 290, 320), x, 520 + 36 * (1 - u), 0.96 + 0.04 * u)
    elif left == "flow":
        steps = [
            ("① 翻牌前", "手术刀\n铸灵/救场"),
            ("② 翻牌换防", "翻开角色\n可选换防"),
            ("③ 状态光环", "沉默接力\n光环神谕"),
            ("④ 登场技", "抉择/天雷\n双倍登场"),
            ("⑤ 装备神器", "手牌装入\n触发装备技"),
            ("⑥ 攻擂时", "波塞冬掀台\n死神/三头犬"),
            ("⑦ 交战离场", "重装穿透\n遗言进结界"),
        ]
        for j, (name, sub) in enumerate(steps):
            u = ease((t - 0.045 * j) * 7)
            x = 195 + j * 255
            if j < len(steps) - 1:
                cv2.arrowedLine(
                    out, (x + 112, 520), (x + 142, 520), (139, 219, 249), 4, cv2.LINE_AA, tipLength=0.35
                )
            place(out, chip(name, int(u > 0.68), sub, 224, 300), x, 520 + 30 * (1 - u), 0.95 + 0.05 * u)
    elif left == "copy":
        items = [
            ("双倍登场", "同一登场技\n结算 2 次"),
            ("效仿", "只借登场技\n留自身攻防"),
            ("拟态", "换名域技能\n留基础攻防"),
            ("重塑", "连基础攻防\n完全替换"),
        ]
        for j, (name, sub) in enumerate(items):
            u = ease((t - 0.14 * j) * 5.5)
            x = 345 + j * 410
            place(out, chip(name, int(u > 0.7), sub, 340, 330), x, 520 + 35 * (1 - u), 0.96 + 0.04 * u)
    elif left == "craft":
        items = [
            ("角色买价", "N2 / R3\nSR4 / SSR6"),
            ("同名与晋升", "限 4/4/3/2\n凡人 1 金升 R"),
            ("天级铸造", "2 地级 + 8 金\n非专属限 3 件"),
            ("牌库上限", "联赛最多\n30 张出战"),
        ]
        for j, (name, sub) in enumerate(items):
            u = ease((t - 0.14 * j) * 5.5)
            x = 345 + j * 410
            place(out, chip(name, int(u > 0.7), sub, 340, 330), x, 520 + 35 * (1 - u), 0.96 + 0.04 * u)
    elif left == "round":
        items = {
            "21": ["+6", "+9", "+12", "+15", "+18", "+21"],
            "4": ["R1", "R2 选SR", "R3", "R4 选SSR", "R5", "R6"],
            "1": ["1 vs 4", "2 vs 3", "高种子排顶"],
        }[right]
        for j, s in enumerate(items):
            u = ease((t - 0.5 * j / len(items)) * 8)
            x = 960 + (j - (len(items) - 1) / 2) * (270 if len(items) == 6 else 440)
            on = right != "4" or j in [1, 3]
            if right == "1" and j < 2:
                cv2.arrowedLine(
                    out, (round(x + 170), 520), (round(x + 255), 520), (139, 219, 249), 5, cv2.LINE_AA, tipLength=0.24
                )
            place(
                out,
                chip(s, int(on and u > 0.72), "", 240 if len(items) == 6 else 340, 285),
                x,
                520 + 38 * (1 - u),
                0.93 + 0.08 * u if len(items) == 6 else 1.05,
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
