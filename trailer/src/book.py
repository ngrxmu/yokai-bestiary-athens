# Keep the press kit and shot breakdown in sync with the recorded timecodes.
import json
from pathlib import Path

from timeline import DURATION, FPS


def dump(obj, p):
    Path(p).write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n")


title = "只剩 1 张牌，怎么打穿对面 4 张？《妖怪图鉴·雅典篇》实机宣传片"
alts = [
    "3 枚金币，3 道天雷。《妖怪图鉴·雅典篇》的第 22 回合",
    "巨兽沉到了牌底，救场的却是个凡人｜《妖怪图鉴·雅典篇》",
]
description = "冥王倒下，海妖只剩 1 防。你还可以押上 3 枚金币，牌库只剩最后 1 张。回到第 22 回合之前，先来组一套自己的牌。让雷霆天马和凡人共席，或是派一名水手，去牌底捞回一头巨兽。换上海妖，下一击又会怎样？"
tags = ["妖怪图鉴", "雅典篇", "卡牌游戏", "独立游戏", "实机演示"]
parts = [
    (
        0,
        "最后的底牌",
        "end",
        "先打出 7 对 8 的一击，近景依次给到剩余防御、对方牌库、己方最后一张。心跳和撞击声收住。",
        "duel",
    ),
    (12, "雅典篇", "logo", "游戏原版题字与雅典娜主视觉。弦乐和铜管引出主旋律。", "brand"),
    (17, "快速对决", "menus first", "六位契约者轮换，选神王雷霆，掷骰先守，再窥视敌方牌顶。", "quick"),
    (32, "泰坦破阵", "kronos", "狮鹫装备星穹雷刃，打出 8 点。泰坦剩 6 防，雷鸣祭司接雷霆矛击破。", "duel"),
    (
        51.5,
        "六人联赛",
        "portraits league",
        "六张契约者原画依次入场。另开联赛，选德尔斐低语，翻 6 留 4。",
        "league",
    ),
    (
        65.1,
        "商店整备",
        "league cards",
        "锁珀尔修斯，用券刷新 2 次，买入珀尔修斯、灶神侍女、天马。卡牌特写呈现共席关系。",
        "shop",
    ),
    (76.5, "诸神图鉴", "cards", "两排卡牌反向移动，展示角色和神器总数。", "deck"),
    (
        81,
        "潜航的两条路线",
        "cards",
        "以塞壬歌姬为起手，双连击和穿透两条路线分别亮起，选择克拉肯。",
        "rotation",
    ),
    (
        87.3,
        "潜航",
        "tide cards",
        "手册牌序实机。歌姬登场，跟随巨兽从牌顶沉向牌底。旋律下行，4/6 经两次加成变成 8/10。",
        "rotation",
    ),
    (
        96.8,
        "凡人与海洋",
        "tide cards",
        "凡人水手触发逆流，音阶转向上行。巨兽回到牌顶，攻防升至 9/11。",
        "rotation",
    ),
    (
        105,
        "穿透下一张",
        "tide",
        "两次攻擂令阿特拉斯只剩 7 防。巨兽将其压到 4 防，9 攻击穿，下一张重装兵受到 5 点伤害。",
        "rotation",
    ),
    (117, "日月锻炉", "fire", "锻造神锤失灵，神匠回炉术铸灵置顶，接着以 8/8 翻出。", "hammer"),
    (125.4, "戈耳工石阵", "stone", "美杜莎让巨龙沉默，击破后对方结界出现独占新席。", "stone"),
    (133, "冥界四季", "cards bones", "3 张骸骨兵聚拢，点选合体。7/3 的穿透骨魔攻擂。", "bone"),
    (
        144.5,
        "重回擂台",
        "versus rush",
        "左侧 1 张牌背，右侧海妖与 3 张牌背。回主局，拉冬击破波塞冬，斯库拉双连击。",
        "duel",
    ),
    (157, "只差 1 点", "end", "第 21 回合接回片头。配乐抽空，留心跳。第 22 回合翻出宙斯。", "duel"),
    (
        168,
        "天穹之王",
        "cards end",
        "第一拍宙斯翻面，吉他和高音弦乐奏响主题。图鉴基础值切回实战面板，点选 3 金。",
        "zeus",
    ),
    (
        177.5,
        "天雷",
        "end strike",
        "旁白逐声报出 3 道雷，依次击中斯库拉、海螺精灵、卡律布狄斯。配乐收起，近景呈现 10 攻对 3 防。",
        "zeus",
    ),
    (
        192.1,
        "穿透",
        "strike end win",
        "重鼓与吉他回归。击破巨怪，溢出 7 点，海马战车仅 4 防，对手最终无牌。实机确认后展示擂台胜利。",
        "duel",
    ),
    (
        205.6,
        "下一场，你怎么组牌",
        "cards logo",
        "牌阵扇形展开，题字落版，显示单人试炼和好友联机。主旋律收束。",
        "brand",
    ),
]


def fmt(t):
    return "%02d:%02d%s" % (int(t // 60), int(t % 60), "" if t % 1 == 0 else ".%d" % round(t % 1 * 10))


sources = [
    ("manual", "雅典篇规则手册", "../雅典篇规则手册.md"),
    ("quick", "快速对决预组", "../engine/quick.mjs"),
    ("play", "战斗及胜负判定", "../engine/battle.mjs"),
    ("art", "项目美术索引", "../docs/art.md"),
    ("cards", "角色及神器设计", "../design/athens_cards.json"),
    ("oracle", "神谕设计", "../design/athens_hextech.json"),
    ("market", "备战及商店", "../engine/market.mjs"),
    ("setup", "玩法与启动", "../README.md"),
    ("test", "手册连招回归测试", "../tests/game.test.mjs"),
    ("tide", "潜航与逆流实机牌序", "src/tide.mjs"),
    ("log", "主对局实际操作记录", "main-match.txt"),
]
claims = [
    ("brand", "单人试炼、邀请好友与雅典篇游戏视觉", "setup art", "开始游玩及美术索引"),
    ("quick", "快速对决可选择 6 套预组", "quick", "quickDecks"),
    (
        "duel",
        "第 22 回合，1 张宙斯连续击破 4 张牌，因对方牌库耗尽获胜。",
        "log play quick",
        "主局动作 108 至 127，battleFinished",
    ),
    ("league", "联赛可六人对战，启程包 6 张退 2 张。", "setup market", "开始游玩、pack"),
    (
        "shop",
        "德尔斐低语提供刷新券，锁定格可跨刷新保留。珀尔修斯和天马可共席。",
        "cards oracle market",
        "角色 10 和 18，神谕德尔斐低语，refresh",
    ),
    ("deck", "100 张角色牌和 22 件神器。", "manual cards", "附录 A、B"),
    (
        "rotation",
        "歌姬使巨兽潜航，凡人水手逆流加成，克拉肯以 9/11 登场，击破后溢出 5 点。斯库拉潜航后攻擂可双连击。",
        "manual cards test tide play log",
        "手册 2.3 ①，角色 5、28、32、33，主局动作 111 至 112",
    ),
    ("hammer", "失灵的神器可借助神匠回炉术铸灵。", "play oracle", "日月锻炉，回放 3 的动作 11 至 15"),
    ("stone", "美杜莎沉默对手，落败者变石像独占一席。", "play cards", "角色 68，戈耳工石阵回放 3"),
    ("bone", "退场区凑齐 3 张冥界骸骨兵可合体为 7/3 穿透骨魔。", "play cards", "角色 81，冥界四季回放 7"),
    (
        "zeus",
        "宙斯可支出至多 3 金，每金造成 3 点天雷直伤，交战可穿透。",
        "cards play log",
        "角色 23，主对局动作 115 至 126",
    ),
]
cues = json.load(open("work/cues.json"))
segments = []
for i, (start, head, visual, note, claim) in enumerate(parts):
    end = parts[i + 1][0] if i + 1 < len(parts) else DURATION
    segments.append(
        dict(start=start, end=end, chapter=head, visual=visual.split(), note=note, claim_id=claim)
    )
for j, row in enumerate(cues):
    p = next(p for p in segments[::-1] if p["start"] <= row["at"] + 0.5)
    row.update(
        id="voice-%02d" % j,
        chapter=p["chapter"],
        spoken_text=row["spoken"],
        visual_note=p["note"],
        visual="output/video.mp4",
        visual_start=row["at"],
        claim_ids=[p["claim_id"]],
    )
project = dict(
    version=2,
    topic="妖怪图鉴·雅典篇，诸神轮转版实机宣传片",
    audience="喜欢希腊神话、策略卡牌与好友对战的观众",
    title=title,
    alternative_titles=alts,
    target_minutes=DURATION / 60,
    description=description,
    tags=tags,
    video=dict(width=1920, height=1080, fps=FPS),
    encoding=dict(preset="medium", crf=18),
    tts=dict(provider="edge", voice="zh-CN-YunjianNeural"),
    narration={"file": "output/narration.wav", "alignment": "work/cues.json"},
    sources=[dict(id=a, title=b, url=c, accessed="2026-12-16 至 2026-12-17") for a, b, c in sources],
    claims=[dict(id=a, text=b, source_ids=c.split(), locator=d, kind="fact") for a, b, c, d in claims],
    shots=cues,
    segments=segments,
    covers={
        k: {"file": "output/cover-" + v + ".png"}
        for k, v in [("16:9", "16x9"), ("4:3", "4x3"), ("3:4", "xiaohongshu")]
    },
)
dump(project, "project.json")
Path("script.md").write_text(
    """# 最后一张

给喜欢神话、卡牌和朋友对战的玩家。无需了解规则，先看懂一件事。海妖还剩 1 防，而你只剩 1 张牌。中段让观众跟着一张牌往返于牌顶和牌底。结尾用天雷的目标切换和穿透的剩余伤害，揭晓宙斯如何连破 4 张。

用前后呼应的残局做标题，疑问由同一场回放解答。两个备选分别强调金币决策和跨神域连招。

## 旁白
\n"""
    + "\n\n".join(f"{fmt(q['at'])}　{q['text']}" for q in cues)
    + "\n"
)
Path("storyboard.md").write_text(
    "# 分镜与声音\n\n"
    + "\n\n".join(
        f"## {fmt(p['start'])}　{p['chapter']}\n\n{p['note']}\n\n素材　{'、'.join(p['visual'])}　·　核对项　{p['claim_id']}"
        for p in segments
    )
    + "\n"
)
Path("output/publication.md").write_text(
    "# "
    + title
    + "\n\n"
    + description
    + "\n\n## 时间轴\n\n"
    + "\n".join(
        "- " + t
        for t in [
            "00:00　只差 1 点",
            "00:17　快速对决，怎么打穿 14 防的泰坦",
            "00:51　六人联赛，神谕与商店",
            "01:21　巨兽潜航，凡人水手逆流",
            "01:57　让神锤上场，让骸骨兵合体",
            "02:24　神王雷霆对决深海逆流",
            "02:48　第 22 回合，最后 1 张牌",
            "03:25　下一场，你怎么组牌",
        ]
    )
    + "\n\n"
    + " ".join("#" + tag for tag in tags)
    + "\n\n## 备选标题\n\n"
    + "\n".join("- " + t for t in alts)
    + "\n\n## 制作参考\n\n[游戏说明](../../README.md)　[规则手册](../../雅典篇规则手册.md)　[卡牌设计](../../design/athens_cards.json)　[对局记录](../main-match.txt)\n"
)
