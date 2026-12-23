# 从零上手《妖怪图鉴·雅典篇》

[播放完整新手教程](output/video.mp4) · [章节与发布文案](output/publication.md) · [逐字稿](script.md) · [分镜](storyboard.md) · [规则依据](research.md) · [复核记录](qa-review.md)

成片长 9 分 07 秒，1080p、30 帧，含普通话配音与画面内中文字幕，严格对齐 v4.0.0-r4 规则与实机画面。独立[字幕](output/video.zh-CN.srt)和[纯旁白](output/narration.wav)可用于剪辑。[横屏](output/cover-16x9.png)、[标准](output/cover-4x3.png)和[竖版](output/cover-xiaohongshu.png)封面分别排版。

## 教程结构（由浅入深 7 章）

1. **00:00 认识擂台与胜负**：攻守翻牌、剑盾计算、残防保留、牌库耗尽、结界 9 席爆库、叠席与官兵共席。
2. **01:52 五区地图与结算顺序**：五区咬合结构图、一次交战七步结算顺序图、驻场与换防。
3. **02:28 牌库调度与移动**：检视、检索、洗切、潜航/逆流（克拉肯 3/6→6/9 实战）、永久强化、潮汐与疾闪。
4. **03:44 结界清理与退场区**：摆渡腾席、摆渡技、归冥与冥响、遗言与技能直伤区分、自然回春、焚毁与本战移除。
5. **04:46 交战词条与神明规则**：穿透、雷荷天雷、重装与全额重装、免疫与锁伤、石化/纯金雕像/沉默/泥沼、神明属性、复制四家族与神力溢流。
6. **06:09 神器三态与器灵轮转**：手牌装备、失灵、充能、铸灵、器灵归手技、接力印记与太阳信徒检视召回。
7. **07:32 六人联赛与夺冠之路**：契约者、三阶神谕、SP 召唤、启程包、无锁槽商店与天命保底、定价/晋升/铸造/30 张牌库上限、6~21 分曲线、R2/R4 逆序选秀与四强 +30 金高种子排顶特权。

## 游戏内播放

运行游戏无需视频制作环境。只需把 `output/video.mp4` 和 `output/poster.jpg` 放在本目录下相应位置，再启动游戏。主菜单「游戏教程」支持按 7 个章节跳转。服务器只公开成片和海报，支持 HTTP 字节范围请求。

## 重新制作

制作环境为 macOS、Node.js 24、Chrome 与 Python 3.12（`src/cdp-render.mjs` 直接通过 Chrome CDP 录制，无需额外安装 Playwright）。

先在仓库根目录启动本地测试服，再在 `tutorial/` 目录下执行：

```sh
node src/matches.mjs
node src/cdp-render.mjs all
.venv/bin/python src/voices.py
.venv/bin/python src/cut.py
.venv/bin/python src/notes.py
.venv/bin/python src/covers.py
.venv/bin/python src/film.py
.venv/bin/python src/review.py
```
