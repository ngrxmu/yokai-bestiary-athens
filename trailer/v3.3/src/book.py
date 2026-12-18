"""Publish the script, timecodes and shot references from the actual edits."""

from pathlib import Path
import json

title = "只剩宙斯，9 攻怎么连破 3 张？《妖怪图鉴 · 雅典篇》"
alternatives = [
    "巨人每次最多掉 4 防，宙斯多出的 5 点伤害去了哪？",
    "只剩 1 张牌还能赢吗？看宙斯用雷霆矛连破 3 张",
    "从宙斯的 9 攻到克拉肯的 7 攻 9 防，拆开雅典篇的 2 套连招",
]
description = "手里最后的宙斯，能打穿巨人、新兵和三头犬吗？看雷霆矛怎样把伤害追到下一张，再跟着水手把克拉肯从牌底捞回牌顶。短片带你看穿透、潜航和石化。实机解说还会拆开反伤中断、器灵归手和换守时机，带你从启程包走到四强。最后再回到这场擂台，算清宙斯究竟赚到了几枚金币。"
tags = ["妖怪图鉴", "雅典篇", "卡牌游戏", "实机演示", "独立游戏"]
sources = {
    "manual": ["诸神轮转版规则手册", "../../雅典篇规则手册.md"],
    "cards": ["角色与神器", "../../design/athens_cards.json"],
    "players": ["契约者与专属神器", "../../design/athens_players.json"],
    "augments": ["神谕设计", "../../design/athens_hextech.json"],
    "shop": ["商店与库存", "../../design/athens_shop_pool.json"],
    "tournament": ["赛程与积分", "../../design/athens_tournament_rules.json"],
    "engine": ["擂台引擎", "../../engine/battle.mjs"],
    "league": ["赛程引擎", "../../engine/game.mjs"],
    "market": ["备战与选秀", "../../engine/market.mjs"],
    "games": ["演示牌序与操作", "src/matches.mjs"],
    "tests": ["连锁回归测试", "../../tests/effects.test.mjs"],
    "art": ["游戏原画与卡框", "../../public/art/"],
}
claims = {
    "battle": [
        "锁伤限制实际扣防，连续穿透按未封顶的攻击与原剩余防御之差递减。雷霆矛每次击破给雷荷，金币单战最多 2 枚。天雷先于交战，受反伤离场即打断剩余步骤。",
        ["manual", "cards", "augments", "engine", "games", "tests"],
    ],
    "rules": [
        "守方先登场。牌库空后仍能战斗，直到需要再翻而无牌。",
        ["manual", "engine", "games"],
    ],
    "ocean": [
        "克拉肯的潜航和逆流技合计提供 +3/+3。许德拉失败后潜航削防，击破时由己方补翻。",
        ["manual", "cards", "engine", "tests", "games"],
    ],
    "forge": [
        "原始器灵面板 7/4，铸灵与器灵主宰各加 2/2。归手技叠 2 次，独眼巨人的攻击加 6。",
        ["manual", "cards", "augments", "engine", "games"],
    ],
    "hex": [
        "深海鱼雷舱触发换守时打断原角色的剩余逆流。美杜莎石化触发石像馆，12 点永久防御产生 6 点重装，石化再加 1 点伤害。",
        ["manual", "augments", "engine", "games", "tests"],
    ],
    "league": [
        "6 位契约者、6 张启程包、5 槽商店、3 次神谕选秀、12 场常规赛及四强锁牌。",
        ["manual", "players", "shop", "tournament", "league", "market", "games"],
    ],
}


def link(k, prefix=""):
    n, path = sources[k]
    assert Path(path).exists()
    return f"[{n}]({prefix}{path})"


def clock(frames):
    seconds = int(frames / 30 + 0.5)
    return f"{seconds // 60:02}:{seconds % 60:02}"


def exact(frames):
    return f"{frames // 1800:02}:{frames // 30 % 60:02}.{frames % 30:02}"


def shot(r):
    k = r["key"]
    if k.startswith("art"):
        action = "卡面特写，旋转星轨"
    elif k in ("route33", "rise33", "route112", "relay112", "bracket"):
        action = "牌序或对阵示意"
    elif k == "title":
        action = "片名字标与雅典娜"
    elif k in (
        "pack",
        "roster",
        "menu",
        "unsealed",
        "trial",
        "market",
        "draft",
        "relics",
    ):
        action = "实机界面，推近选择区"
    elif (Path("work/takes") / (k + "-0.jpg")).exists() and r["id"] not in (1, 17, 67):
        action = "播放实机动作，停留核对结算"
    else:
        action = "实机局面，推近数值"
    assert r["claim"] in claims
    return {
        k: r[k]
        for k in (
            "id",
            "key",
            "label",
            "chapter",
            "claim",
            "source",
            "begin",
            "stop",
            "spoken_text",
            "text",
            "cue",
            "rate",
        )
    } | {"motion": action, "focus": r["label"]}


def load(k):
    rows = [shot(r) for r in json.load(open("work/" + k + ".json"))]
    chapters = [
        {"time": clock(r["begin"]), "frame": r["begin"], "name": r["chapter"]}
        for n, r in enumerate(rows)
        if not n or r["chapter"] != rows[n - 1]["chapter"]
    ]
    return dict(
        frames=rows[-1]["stop"],
        duration=rows[-1]["stop"] / 30,
        chapters=chapters,
        shots=rows,
    )


video, teaser = load("video"), load("teaser")
data = dict(
    version=1,
    title=title,
    alternatives=alternatives,
    audience="第一次接触雅典篇的卡牌玩家和想复盘结算次序的玩家",
    description=description,
    tags=tags,
    edition="3.3.0-r2",
    fps=30,
    resolution=[1920, 1080],
    voice="zh-CN-YunjianNeural",
    sources=sources,
    claims=claims,
    video=video,
    teaser=teaser,
)


def write(path, lines):
    Path(path).write_text("\n".join(lines) + "\n")


write("project.json", [json.dumps(data, ensure_ascii=False, indent=2)])
research = [
    "# 本地资料与实机依据",
    "",
    "核对日期为 2026 年 12 月 19 日。采用项目中的 v3.3.0 设计、规则手册与修订后的引擎。片中局面由固定牌序复现。规则手册第 4.3 节 Q3、Q5 与第 4.4 节列出了锁伤、反伤与穿透的边界。",
    "",
]
for k, (desc, refs) in claims.items():
    research += ["## " + k, "", desc, "", " · ".join(link(i) for i in refs), ""]
research += [
    "## 画面与例外",
    "",
    link("art")
    + "由游戏页面与影片合成程序读取。实机擂台精简了顶栏，标题、数值圆盘、战术示意和字幕在剪辑中加入。商店与选秀画面来自独立演示房间。",
    "",
    "开场是已交战 3 次后的局面。巨人 13 防先后降到 9、5 和 4。雷霆矛装备先给 2 层雷荷，3 次击破再给 3 层。最终战报多出的 1 金来自赫尔墨斯的钱袋。短片保留前半段悬念，长版揭示全部来源。",
]
write("research.md", research)
script = [
    "# 解说词",
    "",
    "下列时间取自解说版。加粗的镜号也用于短片。数字读法单独保留在 [制作数据](project.json) 的 `spoken_text` 字段。",
]
story = [
    "# 实机分镜",
    "",
    "起点格式为分、秒、帧，每秒 30 帧。按镜号查阅 [台词](script.md)、[依据](research.md) 及 [演示操作](src/matches.mjs)。",
    "",
    "| 镜号 | 解说版 | 短片 | 场景 | 画面动作 | 观看重点 | 手册位置 |",
    "| --- | --- | --- | --- | --- | --- | --- |",
]
short = {r["id"]: exact(r["begin"]) for r in teaser["shots"]}
previous = None
for r in video["shots"]:
    n = r["id"]
    if previous != r["chapter"]:
        previous = r["chapter"]
        script += ["", f"## {clock(r['begin'])}　{previous}", ""]
    label = f"**{n}**" if n in short else str(n)
    script += [f"- {label}　{r['text']}"]
    story += [
        f"| {n} | {exact(r['begin'])} | {short.get(n, '—')} | {r['key']} | {r['motion']} | {r['focus']} | {r['source']} |"
    ]
write("script.md", script)
write("storyboard.md", story)
pub = [
    "# " + title,
    "",
    description,
    "",
    "　".join("#" + i for i in tags),
    "",
    "## 备选标题",
    "",
] + ["- " + a for a in alternatives]
for name, movie, slug in [("宣传片", teaser, "teaser"), ("实机解说", video, "video")]:
    pub += ["", f"## [{name}]({slug}.mp4) · {clock(movie['frames'])}", ""] + [
        f"- {c['time']}　{c['name']}" for c in movie["chapters"]
    ]
pub += [
    "",
    "## 参考资料",
    "",
    " · ".join(
        link(i, "../") for i in ("manual", "cards", "augments", "games", "tests")
    ),
    "",
    "[资料与裁定说明](../research.md) · [工程索引](../README.md)",
]
write("output/publication.md", pub)
