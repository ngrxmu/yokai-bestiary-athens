"""Regenerate the edit list, transcript and publication copy from the measured cut."""

import json
from pathlib import Path

rows = json.loads(Path("work/video.json").read_text())
title = "牌库空了还能赢吗？用最后一张宙斯学会《雅典篇》"
alternates = [
    "宙斯多打的2点伤害去了哪？《雅典篇》穿透与两种判负实战",
    "从最后一张牌到联赛冠军，9分钟看懂《雅典篇》怎么赢",
]
description = (
    "牌库只剩1张，宙斯翻出了6点攻击，对面还有4点防御。多出的2点伤害，为什么能决定整局胜负？"
    "跟着擂台上的数字学会攻守，再用克拉肯练潜航和逆流，用骸骨兵腾出结界席位。"
    "你还会看到日神战车怎样回到手牌，以及如何在6人联赛里选神谕、逛商店、进四强。"
)
tags = ["妖怪图鉴", "雅典篇", "卡牌游戏", "新手教程"]
sources = {
    "battle": ("擂台结算", "engine/battle.mjs"),
    "cards": ("角色与神器卡表", "design/athens_cards.json"),
    "trial": ("试炼预组", "engine/quick.mjs"),
    "play": ("战场操作界面", "public/play.js"),
    "deck": ("牌序及对局操作", "tutorial/src/matches.mjs"),
    "league": ("联赛赛程与判定", "engine/game.mjs"),
    "market": ("商店和神谕结算", "engine/market.mjs"),
    "oracle": ("神谕卡表", "design/athens_hextech.json"),
    "rules": ("雅典篇规则手册", "雅典篇规则手册.md"),
}
sections = {
    "win": (
        "从宙斯的穿透引出判负",
        "牌库空时仍可交战。需要补翻且仍无牌可翻才输。结界超过9席也判负。",
        ["battle", "deck", "rules"],
    ),
    "turns": (
        "回到第一手的按钮与数值",
        "守方先翻。攻击等于剩余防御即可击破，守擂成功保留剩余防御。",
        ["battle", "play", "trial", "deck"],
    ),
    "sea": (
        "沿同一张巨兽追踪牌序",
        "潜航到牌底，逆流回牌顶。克拉肯经歌姬和水手强化后达到6攻9防。",
        ["cards", "battle", "deck"],
    ),
    "grave": (
        "从如何腾位讲到离场去向",
        "摆渡送入退场区。战斗破坏、技能直伤和焚毁对遗言和归冥的结算不同。",
        ["cards", "battle", "rules"],
    ),
    "combat": (
        "对照技能伤害和攻防变化",
        "每层天雷造成3点直伤，重装取永久防御的一半向下取整。石化与纯金雕像会独占席位。",
        ["battle", "cards", "deck"],
    ),
    "artifacts": (
        "追踪装备在三个区域之间移动",
        "失灵后可充能或铸灵。太阳信徒检视至多3张，未见器灵也需确认。日神战车以器灵入库。",
        ["cards", "battle", "trial", "deck"],
    ),
    "league": (
        "把单局胜负接到联赛名次",
        "6人常规赛每大轮2战，胜场得大轮数乘5分。前4名晋级，锁牌后连胜两场夺冠。塔罗斯只由百工造物主授予。",
        ["league", "market", "oracle", "rules"],
    ),
}


def mark(seconds):
    t = round(seconds)
    return f"{t // 60:02}:{t % 60:02}"


def write(filename, paragraphs):
    Path(filename).write_text("\n".join(paragraphs).rstrip() + "\n")


def link(name):
    label, path = sources[name]
    return f"[{label}](../../{path})"


transcript = [
    "# " + title,
    "",
    "封面用宙斯和守擂者提出空库问题。开场直接展示6攻对4防，两边同时空库，穿透迫使守方先补翻。两个备选标题分别追问余伤去向和联赛晋级，正文在第1章和第7章作答。",
    "",
    "从首次翻牌讲到最后的四强赛。下文按字幕展示数字，朗读用字和实测发声区间保存在工程文件中。",
]
board = [
    "# 分镜与实测时长",
    "",
    "每行承接上一镜。界面镜头标记对应预设牌序或试炼页面，数字对表示依次出现的两张卡。语速为相对配音基准的调整，时长含留白。",
]
publication = [
    "# " + title,
    "",
    "## 备选标题",
    "",
    *["- " + s for s in alternates],
    "",
    "## 简介",
    "",
    description,
    "",
    "## 章节",
    "",
]
shots = []
for i, r in enumerate(rows):
    cid = r["claim"]
    role, claim, refs = sections[cid]
    start, stop = r["begin"] / 30, r["stop"] / 30
    changing = not i or rows[i - 1]["chapter"] != r["chapter"]
    if changing:
        header = mark(start) + "　" + r["chapter"]
        publication.append("- " + header)
        transcript += ["", "## " + header, ""]
        board += [
            "",
            "## " + header,
            "",
            role
            + "。"
            + claim
            + " 依据见"
            + "、".join(sources[k][0] for k in refs)
            + "。",
            "",
            "| 镜号 | 开始 | 时长 | 画面动作 | 讲解 | 语速 |",
            "| --- | --- | --- | --- | --- | --- |",
        ]
    key = r["key"]
    action = (
        "点亮席位"
        if key.startswith("slots:")
        else "推进赛程"
        if key.startswith("round:")
        else "对照卡面"
        if ":" in key
        else "演示界面"
    )
    note = action + " " + key + " · " + r["label"].replace(" / ", "，")
    board.append(
        f"| {i + 1} | {mark(start)} | {stop - start:.2f} 秒 | {note} | {r['text']} | {r['rate']}% |"
    )
    transcript.append(r["text"])
    shots.append(
        dict(
            id=f"shot-{i + 1:03}",
            chapter=r["chapter"],
            text=r["text"],
            spoken_text=r["spoken_text"],
            visual_key=key,
            screen_text=r["label"],
            visual_note=note,
            begin_frame=r["begin"],
            end_frame_exclusive=r["stop"],
            cue=r["cue"],
            depends_on=[shots[-1]["id"]] if i else [],
            claim_ids=[cid],
            delivery=dict(
                pace=1 + r["rate"] / 100,
                pause_before=round(r["cue"][0] - start, 4),
                pause_after=round(stop - r["cue"][1], 4),
            ),
        )
    )
publication += [
    "",
    "## 规则来源",
    "",
    "　".join(link(k) for k in ("rules", "battle", "trial", "oracle", "league")),
    "",
    " ".join("#" + t for t in tags),
]
write("output/publication.md", publication)
write("storyboard.md", board)
write("script.md", transcript)
project = dict(
    version=1,
    topic="雅典篇实战入门",
    audience="第一次接触擂台的中文玩家",
    target_minutes=9,
    title=title,
    alternative_titles=alternates,
    description=description,
    tags=tags,
    video=dict(width=1920, height=1080, fps=30, frames=rows[-1]["stop"]),
    encoding=dict(crf=20, preset="veryfast", maxrate="1300k"),
    tts=dict(provider="edge", voice="zh-CN-YunjianNeural", pitch="-4Hz"),
    sources=[
        dict(
            id=k,
            title=v[0],
            publisher="妖怪图鉴·雅典篇",
            url="../" + v[1],
            accessed="2026-12-23",
        )
        for k, v in sources.items()
    ],
    claims=[
        dict(id=k, text=v[1], source_ids=v[2], locator=v[0], kind="fact")
        for k, v in sections.items()
    ],
    shots=shots,
    covers={
        "16:9": "output/cover-16x9.png",
        "4:3": "output/cover-4x3.png",
        "3:4": "output/cover-xiaohongshu.png",
    },
)
Path("project.json").write_text(
    json.dumps(project, ensure_ascii=False, indent=2) + "\n"
)
