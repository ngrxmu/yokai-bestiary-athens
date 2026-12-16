import json
import sys
from pathlib import Path

import numpy as np
import parselmouth
import scipy.signal as sig
import soundfile as sf
from parselmouth.praat import call

from timeline import DURATION

R = 48000


def rms(x):
    return np.sqrt(np.mean(x * x)) + 1e-8


def norm(x):
    return x / (np.max(np.abs(x)) + 1e-9)


def tim(s):
    m = round(s * 1000)
    return f"{m // 3600000:02}:{m // 60000 % 60:02}:{m // 1000 % 60:02},{m % 1000:03}"


def delivery(x, r, row):
    # Raise stressed syllables more than unstressed ones. PSOLA keeps timing
    # and the speaker's formants independent of the pitch curve.
    lift = {
        "击破泰坦！": 0.4,
        "再来！": 0.27,
        "雷霆的天马，拿下！": 0.24,
        "靠一个凡人！": 0.39,
        "阿尔戈水手，逆流！": 0.42,
        "巨兽重回牌顶！": 0.47,
        "克拉肯登场，直接压到4防！": 0.39,
        "9点攻击，击破！": 0.71,
        "剩下5点，穿透下一张！": 0.57,
        "这次，把它交给烈焰。": 0.3,
        "正好，轮到锻造匠了。": 0.27,
        "回炉铸灵，送回牌顶！": 0.61,
        "现在，雷刃自己上场！": 0.49,
        "两次归手，给下一棒加了6攻。": 0.41,
        "独眼巨人，10攻！": 0.71,
        "他还把雷刃又铸了一遍！": 0.44,
        "9攻的雷刃，破阵！": 0.76,
        "我两个都要。": 0.31,
        "宁芙再把猎手放上去。": 0.24,
        "猎手再成长，10攻8防！": 0.53,
        "连新兵都到了5攻5防！": 0.42,
        "雷鸟进结界，换美杜莎上！": 0.51,
        "7攻，刚好把巨龙变成石像！": 0.7,
        "第3个化身骨魔，抢先出战！": 0.66,
        "墓里留够9张，翻开判官！": 0.46,
        "挑3张，排好顺序，送回牌顶。": 0.32,
        "8攻穿透，后面还有援军！": 0.73,
        "风暴巨龙，击破海神！": 0.52,
        "双连击！反杀巨龙！": 0.81,
        "冥王出手，7点！": 0.4,
        "天穹之王！": 0.47,
        "宙斯！": 1.14,
        "3枚金币，全部押上！": 0.48,
        "第1道天雷，击破海妖！": 0.68,
        "第2道，拿下海螺精灵！": 0.74,
        "第3道！": 0.94,
        "巨怪扛住了？": 0.28,
        "打穿它！": 1.0,
        "7点穿透！": 0.85,
        "最后的海马战车，只有4防！": 0.48,
        "再破一张！": 0.95,
        "1张牌，连破4张！": 0.74,
        "绝地翻盘！": 1.1,
    }.get(row["text"], 0)
    if not lift:
        return x
    manip = call(parselmouth.Sound(x, r), "To Manipulation", 0.008, 67, 329)
    tier = call(manip, "Extract pitch tier")
    dur = len(x) / r
    curve = f"0.19 + 0.075 * sin(pi * x / {dur}) + 0.045 * sin(3 * pi * x / {dur})"
    call(tier, "Formula", f"min(340, self * (1 + {lift} * ({curve})) + {lift} * (self-96) * 0.10)")
    call([tier, manip], "Replace pitch tier")
    y = call(manip, "Get resynthesis (overlap-add)").values[0]
    push = sig.sosfilt(sig.butter(2, [680, 3370], fs=r, btype="bandpass", output="sos"), y)
    return y + lift * (0.42 * push + 0.09 * np.tanh(3.5 * y))


def make():
    cues = json.load(open("work/vo.json"))
    track = np.zeros(DURATION * R, dtype="f")
    lines = []
    for i, row in enumerate(cues):
        x, r = sf.read(row["file"], dtype="float32")
        if x.ndim > 1:
            x = x.mean(axis=1)
        b = np.flatnonzero(np.abs(x) > 0.004)
        a = max(0, b[0] - int(r * 0.048))
        z = min(len(x), b[-1] + int(r * 0.09))
        x = sig.resample_poly(delivery(x[a:z], r, row), R, r)
        x = sig.sosfilt(sig.butter(2, 69, fs=R, btype="highpass", output="sos"), x)
        x = x + 0.172 * sig.sosfilt(sig.butter(1, [95, 240], fs=R, btype="bandpass", output="sos"), x)
        x = norm(x)
        env = sig.sosfilt(sig.butter(1, 15, fs=R, output="sos"), np.abs(x))
        x = x * (0.05 + np.roll(env, -220)) ** (-0.36)
        x = 0.14 * x / rms(x)
        x = np.tanh(x * 1.12) * 0.93
        x[:512] *= np.linspace(0, 1, 512)
        x[-2500:] *= np.linspace(1, 0, 2500)
        on = round(row["at"] * R)
        off = on + len(x)
        margin = (cues[i + 1]["at"] if i + 1 < len(cues) else DURATION) - off / R
        if margin < 0.20:
            print("check gap", i, row["text"], round(margin, 3))
        assert margin >= 0, row["text"]
        track[on:off] += x
        row["cue"] = {"start": on / R, "end": round(off / R, 4)}
        end = min(off / R + 0.155, off / R + max(0, margin - 0.045))
        row["sub"] = [on / R, round(end, 4)]
        lines.append(f"{i + 1}\n{tim(row['sub'][0])} --> {tim(row['sub'][1])}\n" + row["text"] + "\n")
        if "list" in sys.argv:
            print(i, round(on / R, 2), round(off / R, 2), row["text"])
    json.dump(cues, open("work/cues.json", "w"), ensure_ascii=False, indent=2)
    sf.write("output/narration.wav", track, R, subtype="PCM_24")
    Path("output/video.zh-CN.srt").write_text("\n".join(lines))


if __name__ == "__main__":
    make()
