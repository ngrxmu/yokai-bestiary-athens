"""Emit the player index and production notes from the same cut as the video."""

import datetime
import json
from pathlib import Path

from assets import hei
from voices import CAST, ROOT


def stamp(t):
    t = round(t)
    return f"{t // 60:02}:{t % 60:02}"


def start(row):
    # Never seek to a frame in the previous shot.
    return ((row["begin"] * 1000 + 29) // 30) / 1000


title = "《妖怪图鉴·雅典篇》新手教学｜还剩10张牌，为什么先输的是你？"
alts = [
    "9席坐满还有救吗？《雅典篇》从第1次翻牌到联赛夺冠",
    "移走1张还是输？《妖怪图鉴·雅典篇》用残局讲透换防、摆渡和穿透",
]
desc = "对手只剩1张牌，你还有10张，为什么反而会先输？从一道满席残局出发，看新兵如何替下一张牌打掉防御，再让克拉肯潜航、逆流，算清每一次加成。跟着实机提示选预组、翻牌、装备神器、逛商店，一路打进四强。看完再做一道选择题，试试你能不能救回这一局。"
tags = ["妖怪图鉴", "雅典篇", "新手教学", "卡牌游戏", "卡组构筑"]
chap_lines = [
    "选预组、确定先手、两击换边、牌库耗尽与自动推进",
    "用卡戎腾出1席，分清摆渡、归冥、遗言和焚毁",
    "从3攻6防到6攻9防，跟着克拉肯学潜航和逆流",
    "算清天雷和穿透的余伤，判断重装、石化和沉默",
    "泰坦岩心充能、战车归手、月神效仿与双倍登场",
    "契约者、神谕、启程包、购买、保底和神器锻造",
    "12场积分赛、两次选秀、四强锁牌、高种子排顶和决赛",
]
# Keys identify the first shot of each term or related family.
topics = {
    2: "结界爆库与9席上限",
    5: "6套预组与快速对决",
    9: "掷骰与先手抉择权",
    11: "翻牌与确认攻防",
    12: "攻擂与守擂",
    14: "换防",
    15: "击破与换边",
    17: "牌库耗尽",
    20: "自动推进与擂台战报",
    21: "摆渡与满席自救",
    22: "叠席与离席",
    25: "共席",
    26: "附着与大地共席",
    27: "驻场与光环",
    28: "退场区与摆渡技",
    30: "入墓与回春",
    31: "冥响与归冥",
    32: "遗言与直伤",
    34: "焚毁与本战移除",
    35: "点卡查词条",
    37: "检视、检索与洗切",
    38: "潜航与潜航技",
    40: "克拉肯拖走器灵",
    41: "逆流与永久加成",
    43: "逆流技与置顶置底",
    44: "沉底蓄力",
    45: "潮汐",
    46: "疾闪",
    47: "登场与技能顺序",
    48: "雷荷与受击未败",
    49: "抉择与天雷",
    51: "攻擂时",
    52: "穿透与溢出",
    53: "免疫、减伤与受伤",
    54: "锁伤与斩杀",
    55: "重装与全额重装",
    56: "永久防御",
    57: "石化",
    58: "泥沼与纯金雕像",
    59: "沉默",
    60: "装备与失灵",
    62: "充能",
    63: "双持",
    64: "器灵",
    65: "召回与归手技",
    67: "不失去灵力",
    69: "铸灵",
    70: "效仿",
    73: "拟态与重塑",
    74: "接力与双倍登场",
    75: "每战限次与神力溢流",
    76: "神明属性",
    77: "改编预组与6人联赛",
    78: "联机与契约者",
    79: "猫头鹰斥候",
    80: "神谕与刷新",
    81: "启程包与退牌",
    85: "商店与库存",
    86: "价格与同名上限",
    87: "晋升与克隆泥偶",
    88: "构筑分析与30张上限",
    89: "刷新券与SSR保底",
    90: "地级与天级神器",
    91: "SP来源",
    92: "备战与中场整备",
    93: "金币与耗金",
    94: "胜场积分",
    95: "神器补给",
    96: "SR与SSR选秀",
    98: "晋级与加赛",
    99: "四强锁定牌组",
    100: "半决赛与决赛",
    101: "高种子与牌顶排序",
    105: "战术练习",
}
evidence = [
    ("manual", "雅典篇规则手册", "雅典篇规则手册.md", "五章规则和例外"),
    ("combat", "擂台结算引擎", "engine/battle.mjs", "区域、伤害、追击和技能次数"),
    ("shop", "商店逻辑", "engine/market.mjs", "升阶、限购、刷新和器灵"),
    ("league", "联赛引擎", "engine/game.mjs", "赛程、结算、补给和淘汰赛"),
    ("data", "运行时牌表", "engine/catalog.mjs", "以引擎实际读到的技能与预组为准"),
    ("terms", "卡牌关键词说明", "public/keywords.js", "共用词条与别名"),
    ("trial", "新手练习", "public/practice.js", "第2题的两种解法与反馈"),
    ("play", "实机操作面板", "public/play.js", "手动提示、选择顺序和商品按钮"),
    ("menu", "主菜单和试炼入口", "public/app.js", "点选路径与教程跳转"),
    ("takes", "教学情境与联赛回放", "tutorial/src/matches.mjs", "受控牌序、联赛和保底分支"),
    ("tests", "对局回归用例", "tests/game.test.mjs", "胜负、特殊技能和区域交互"),
]
facts = [
    (
        "arena",
        "先守后攻，伤害达到剩余防御即可击破。需翻牌而无法补牌才判耗尽。",
        "manual combat menu play takes",
        "先手、攻防流程、牌库耗尽和自动推进",
    ),
    (
        "seats",
        "9席满仍能继续。腾出整席才会减少席位数，摆渡、归冥和遗言触发条件不同。",
        "manual trial combat terms tests",
        "满席自救、结界和退场区",
    ),
    (
        "sea",
        "潜航和逆流有独立触发。克拉肯的潜航技和水手的加成能叠至6攻9防。",
        "data combat takes terms",
        "歌姬、水手、克拉肯与潮汐",
    ),
    (
        "combat",
        "天雷早于普通攻击。穿透传递溢出，重装基于永久防御。",
        "manual combat data terms tests",
        "第4章交战和状态",
    ),
    (
        "relic",
        "装备离场通常失灵。器灵通常回手并发动归手技。铸灵把神器放到牌底。",
        "manual data terms takes play",
        "充能、召回、接力、效仿、限次与神明",
    ),
    (
        "prep",
        "预组和联赛的启动方式不同。联赛角色与器灵合计最多30张，保底受库存和持有量限制。",
        "manual data shop menu play takes",
        "第5章启程、购买与持有",
    ),
    (
        "league",
        "6轮12战，前4名获得30金终极备战，锁牌后进行半决赛和决赛。",
        "manual league takes play trial",
        "第5章积分、资源、排名与夺冠",
    ),
]
kinds = {
    "ui": "实机局部放大",
    "hook": "双卡对照",
    "seat": "席位增减演示",
    "pair": "角色与效果对照",
    "math": "逐步计算",
    "group": "共席动画",
    "path": "结算顺序动画",
    "table": "数据与流程图",
}


def build():
    rows = json.loads((ROOT / "timeline.json").read_text())
    chapters = [r for i, r in enumerate(rows) if i == 0 or rows[i - 1]["ch"] != r["ch"]]
    cuts = [
        {"time": start(r), "title": r["title"], "chapter": r["chapter"], "items": []}
        for r in chapters
    ]
    for idx, caption in topics.items():
        row = rows[idx - 1]
        cuts[row["ch"] - 1]["items"].append([start(row), caption])
    assert len(cuts) == len(chap_lines) == 7 and rows[-1]["id"] == 106
    js = [
        "// Generated from the finished narration by tutorial/src/notes.py. Times are in seconds.",
        "export const tutorialChapters = [",
    ]
    for c in cuts:
        js.append("  [{}, '{}', [".format(c["time"], c["title"]))
        js.extend(f"    [{t}, '{term}']," for t, term in c["items"])
        js.append("  ]],")
    js.append("]")
    (ROOT / "tutorial.js").write_text("\n".join(js) + "\n")
    (ROOT / "index.json").write_text(json.dumps(cuts, ensure_ascii=False, indent=2))
    main = (
        "# "
        + title
        + "\n\n## 备选标题\n\n"
        + "\n".join("- " + a for a in alts)
        + "\n\n## 简介\n\n"
        + desc
        + "\n\n## 章节\n\n"
    )
    main += "\n".join(
        "- " + stamp(c["time"]) + "  " + c["title"] + "　" + line for c, line in zip(cuts, chap_lines)
    )
    main += (
        "\n\n"
        + " ".join("#" + t for t in tags)
        + "\n\n## 主要资料\n\n[规则手册](../../雅典篇规则手册.md) · [词条释义](../../public/keywords.js) · [战斗引擎](../../engine/battle.mjs) · [演示记录](../storyboard.md)\n"
    )
    (ROOT / "dist/publication.md").write_text(main)
    intro = (
        "# "
        + title
        + "\n\n面向第1次玩雅典篇的玩家。看完可以独立完成快速对决和6人联赛，并能根据结界的实际占用决定摆渡谁。先出残局，跟打1次攻防，回到同一道题。后续以牌的去向为线索，最后进入完整赛程。\n"
    )
    board = "# 分镜与配音提示\n\n时间从成片起点计算。战斗用引擎记录的事件驱动动画，局部放大用于说明当次操作。\n"
    script = intro
    shots = []
    for r in rows:
        begin = start(r)
        if r in chapters:
            header = f"\n## {stamp(begin)}　{r['chapter']}\n\n"
            script += header
            board += (
                header + "| 时间 | 镜头 | 画面重点 | 旁白 | 依据 |\n| --- | --- | --- | --- | --- |\n"
            )
        d = (
            "留出思考时间"
            if "？" in "".join(r["text"])
            else "逐项读清数字"
            if r["key"].startswith(("math", "table"))
            else "跟随操作说明"
        )
        script += f"**{stamp(begin)}　{r['label']}**　" + "".join(r["text"]) + "\n\n"
        mode = kinds[r["key"].split(":")[0]]
        note = mode + " · " + " → ".join(r["marks"])
        board += f"| {stamp(begin)} | {r['label']} | {note} | {d} | {r['ref']} |\n"
        for idx, (txt, (a, b)) in enumerate(zip(r["text"], r["cues"])):
            shots.append(
                {
                    "id": f"cue-{len(shots) + 1:03d}",
                    "chapter": r["chapter"],
                    "text": txt,
                    "spoken_text": r["spoken"][idx],
                    "visual": "output/video.mp4",
                    "visual_start": a,
                    "motion": "none",
                    "cue": {"start": a, "end": b},
                    "visual_note": note,
                    "screen_text": r["label"],
                    "shot": r["id"],
                    "scene": r["key"],
                    "delivery": {"pace": 1 + r["pace"] / 100, "direction": d},
                    "claim_ids": [r["ref"]],
                    "depends_on": [f"cue-{len(shots):03d}"] if idx else [],
                }
            )
    (ROOT / "script.md").write_text(script.rstrip() + "\n")
    (ROOT / "storyboard.md").write_text(board)
    game_version = json.loads(Path("../package.json").read_text())["version"]
    sources = [
        {
            "id": i,
            "title": t,
            "publisher": "妖怪图鉴 · 雅典篇",
            "url": "../" + u,
            "published": "v" + game_version,
            "accessed": datetime.date.today().isoformat(),
            "notes": n,
        }
        for i, t, u, n in evidence
    ]
    project = {
        "version": 1,
        "title": title,
        "topic": "结界9席与6人联赛",
        "audience": "初次接触雅典篇的玩家",
        "target_minutes": 14.65,
        "alternative_titles": alts,
        "description": desc,
        "tags": tags,
        "video": {"width": 1920, "height": 1080, "fps": 30},
        "font": hei,
        "encoding": {"preset": "fast", "crf": 18, "maxrate": "815k", "audio_bitrate": "112k"},
        "tts": {"provider": "edge", "voice": CAST},
        "terminology": {k: [] for k in ["N", "R", "SR", "SSR", "SP"]},
        "sources": sources,
        "claims": [
            {"id": i, "text": t, "source_ids": src.split(), "locator": l, "kind": "fact"}
            for i, t, src, l in facts
        ],
        "shots": shots,
        "narration": {"file": "output/narration.wav", "alignment": "WordBoundary"},
        "covers": {
            k: {"image": "output/cover-" + v + ".png", "headline": "还剩10张牌，怎么就输了？"}
            for k, v in [("4:3", "4x3"), ("16:9", "16x9"), ("3:4", "xiaohongshu")]
        },
    }
    (ROOT / "project.json").write_text(json.dumps(project, ensure_ascii=False, indent=2) + "\n")
    print(len(topics), "topics,", len(shots), "cues,", len(desc), "intro characters")


if __name__ == "__main__":
    build()
