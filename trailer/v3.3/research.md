# 本地资料与实机依据

核对日期为 2026 年 12 月 19 日。采用项目中的 v3.3.0 设计、规则手册与修订后的引擎。片中局面由固定牌序复现。规则手册第 4.3 节 Q3、Q5 与第 4.4 节列出了锁伤、反伤与穿透的边界。

## battle

锁伤限制实际扣防，连续穿透按未封顶的攻击与原剩余防御之差递减。雷霆矛每次击破给雷荷，金币单战最多 2 枚。天雷先于交战，受反伤离场即打断剩余步骤。

[诸神轮转版规则手册](../../雅典篇规则手册.md) · [角色与神器](../../design/athens_cards.json) · [神谕设计](../../design/athens_hextech.json) · [擂台引擎](../../engine/battle.mjs) · [演示牌序与操作](src/matches.mjs) · [连锁回归测试](../../tests/effects.test.mjs)

## rules

守方先登场。牌库空后仍能战斗，直到需要再翻而无牌。

[诸神轮转版规则手册](../../雅典篇规则手册.md) · [擂台引擎](../../engine/battle.mjs) · [演示牌序与操作](src/matches.mjs)

## ocean

克拉肯的潜航和逆流技合计提供 +3/+3。许德拉失败后潜航削防，击破时由己方补翻。

[诸神轮转版规则手册](../../雅典篇规则手册.md) · [角色与神器](../../design/athens_cards.json) · [擂台引擎](../../engine/battle.mjs) · [连锁回归测试](../../tests/effects.test.mjs) · [演示牌序与操作](src/matches.mjs)

## forge

原始器灵面板 7/4，铸灵与器灵主宰各加 2/2。归手技叠 2 次，独眼巨人的攻击加 6。

[诸神轮转版规则手册](../../雅典篇规则手册.md) · [角色与神器](../../design/athens_cards.json) · [神谕设计](../../design/athens_hextech.json) · [擂台引擎](../../engine/battle.mjs) · [演示牌序与操作](src/matches.mjs)

## hex

深海鱼雷舱触发换守时打断原角色的剩余逆流。美杜莎石化触发石像馆，12 点永久防御产生 6 点重装，石化再加 1 点伤害。

[诸神轮转版规则手册](../../雅典篇规则手册.md) · [神谕设计](../../design/athens_hextech.json) · [擂台引擎](../../engine/battle.mjs) · [演示牌序与操作](src/matches.mjs) · [连锁回归测试](../../tests/effects.test.mjs)

## league

6 位契约者、6 张启程包、5 槽商店、3 次神谕选秀、12 场常规赛及四强锁牌。

[诸神轮转版规则手册](../../雅典篇规则手册.md) · [契约者与专属神器](../../design/athens_players.json) · [商店与库存](../../design/athens_shop_pool.json) · [赛程与积分](../../design/athens_tournament_rules.json) · [赛程引擎](../../engine/game.mjs) · [备战与选秀](../../engine/market.mjs) · [演示牌序与操作](src/matches.mjs)

## 画面与例外

[游戏原画与卡框](../../public/art/)由游戏页面与影片合成程序读取。实机擂台精简了顶栏，标题、数值圆盘、战术示意和字幕在剪辑中加入。商店与选秀画面来自独立演示房间。

开场是已交战 3 次后的局面。巨人 13 防先后降到 9、5 和 4。雷霆矛装备先给 2 层雷荷，3 次击破再给 3 层。最终战报多出的 1 金来自赫尔墨斯的钱袋。短片保留前半段悬念，长版揭示全部来源。
