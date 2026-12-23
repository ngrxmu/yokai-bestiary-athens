"""Regenerate the edit list, transcript and publication copy from the measured cut."""

import json
from pathlib import Path

rows = json.loads(Path("work/video.json").read_text())
title = "从零上手《妖怪图鉴·雅典篇》：擂台攻守、五区词条、神器器灵到六人联赛"
alternates = [
    "一视频讲透《雅典篇》全部词条：从第一手翻牌到四强夺冠",
    "《妖怪图鉴·雅典篇》完整新手教程：五区轮转与神器三态实战指南",
]
description = (
    "零基础一次看懂《妖怪图鉴·雅典篇》！按由浅入深的七章结构，先从攻守翻牌、两种判负和五区七步结算建立全局框架，"
    "再结合实机画面逐一讲清潜航、逆流、潮汐、疾闪、摆渡、归冥、遗言、焚毁、穿透、天雷、重装、石化、沉默、泥沼、神明属性、"
    "复制四家族与神器器灵三态轮转，最后带你走完六人联赛选神谕、逛商店、铸天级与四强夺冠全流程。"
)
tags = ["妖怪图鉴", "雅典篇", "卡牌游戏", "新手教程", "规则讲解"]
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
    "core": (
        "从零建立攻守转换与两种判负",
        "守方先翻，攻击大于等于剩余防御即击破并攻守互换；无牌可翻或结界超9席判负，同名叠席、官兵共席。",
        ["battle", "play", "trial", "deck", "rules"],
    ),
    "flow": (
        "先搭五区地图与一回合七步结算顺序",
        "牌库、擂台、结界、退场、手牌失灵五区咬合；每回合按翻牌前、换防、光环沉默、登场技、装备、攻擂时、交战离场结算。",
        ["battle", "rules"],
    ),
    "sea": (
        "按控牌逻辑串起检视、潜航、逆流、潮汐与疾闪",
        "潜航送牌底触发潜航技，逆流拉回牌顶触发逆流技；永久加成留至本战结束；海螺攒潮汐，雷鹰攻胜疾闪。",
        ["cards", "battle", "deck"],
    ),
    "grave": (
        "围绕清结界讲清摆渡、归冥、遗言、回春与焚毁",
        "摆渡进退场区不占席位；遗言和归冥仅战斗破坏触发，技能直伤不触发；焚毁直接本战移除。",
        ["cards", "battle", "rules"],
    ),
    "combat": (
        "把攻防、控制、神明属性与复制家族分组讲透",
        "穿透传溢出、天雷交战前顺延、重装按永久防御一半加攻；石化软控独席、沉默只封角色技能；神明视为非冥府任意属性；复制失败补+2/+2。",
        ["battle", "cards", "deck", "rules"],
    ),
    "artifacts": (
        "用三态循环讲清手牌装备、失灵充能与器灵归手",
        "备战可自由切换手牌装备与入库器灵；失灵可充能或铸灵；器灵离场不占结界直接回手触发归手技与接力。",
        ["cards", "battle", "trial", "deck"],
    ),
    "league": (
        "把全部规则汇入六人联赛与四强夺冠流程",
        "三阶神谕、启程包、无锁槽商店、2地+8金铸天级、联赛30张上限、6至21分常规赛积分、R2/R4逆序选秀与四强+30金高种子特权。",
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
    "本教程按由浅入深的七章结构编排：先讲清最底层的攻守与胜负，再建立五区地图与七步结算顺序，随后按调度、清结界、交战控制、神器三态分组讲透全部核心词条，最后衔接六人联赛完整流程。",
]
board = [
    "# 分镜与实测时长",
    "",
    "每行承接上一镜。界面镜头对应实机预设对局或联赛界面，图示镜头对应结构图或双卡对照。语速为相对配音基准的调整，时长含留白。",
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
        else "结构图解"
        if key.split(":")[0] in ("zones", "flow", "copy", "craft")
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
    version=2,
    topic="雅典篇完整新手教程",
    audience="第一次接触擂台的中文玩家",
    target_minutes=7,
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
