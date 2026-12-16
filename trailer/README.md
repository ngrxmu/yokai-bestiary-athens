# 妖怪图鉴 · 雅典篇　《最后一张》

[完整宣传片](output/video-share.mp4)　·　[简体中文字幕](output/video.zh-CN.srt)　·　[发布文案](output/publication.md)

全片 4 分 50 秒，普通话配音，简体中文字幕，11 个章节。仓库提供 720p 成片。GitHub 首页的内嵌播放器使用同一剪辑的 396p 轻量版。重新制作可生成 1080p 母版、配音干声和独立配乐。

[脚本](script.md)　[分镜](storyboard.md)　[素材与规则依据](research.md)　[五组连招复盘](rotations.md)　[主对局](main-match.txt)　[工程清单](project.json)　[制作复核](qa-review.md)

[横版海报](output/cover-16x9.png)　[4∶3 海报](output/cover-4x3.png)　[竖版海报](output/cover-xiaohongshu.png)

## 实机与牌序

片头与结尾来自同一场「神王雷霆」对「深海逆流」。联赛、商店和手册示例单独录制。中段按[手册第 2.3 节](../雅典篇规则手册.md)安排五组起始牌序，交给游戏引擎结算。卡牌移动示意与客户端录屏交替展示。

| 时间 | 涉及的区域 | 这次怎么打 |
| --- | --- | --- |
| 01:21 | 牌顶、牌底 | 凡人水手拉回潜航的克拉肯，9 攻打出 5 点穿透。 |
| 01:57 | 手牌、失灵区、牌顶 | 雷刃归手两次，独眼巨人得到 6 攻，再把雷刃铸成器灵。 |
| 02:30 | 结界、退场区、牌顶 | 林地精灵和宁芙依次救回新兵与猎手，三棵树精为两人加攻防。 |
| 02:58 | 双方结界、擂台 | 雷鸟换出美杜莎。两位姐姐留在原席，巨龙在对方结界变成石像。 |
| 03:16 | 退场区、本战移除、牌顶 | 同一局面分别选合体和跳过，看骨魔与判官两条出牌路线。 |

## 从游戏重新录制

在 macOS 上使用 Python 3.12、Node.js 20 或更高版本和 Chrome。中文字体使用 macOS 自带的 Songti SC 和 STHeiti，数字使用 Times New Roman。下列命令在 `trailer` 目录运行。先在另一个终端从仓库根目录运行 `PORT=4174 node server.mjs`。可用 `BASE` 指定其他本地地址。

```sh
mkdir -p output work
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
npm install --prefix ./work --no-save playwright@1.62.1
export NODE_PATH="$PWD/work/node_modules"
node src/scout.mjs 0 1 267
node src/cards.cjs
zsh src/record.zsh menus first kronos league tide forge forest swap merge crypt rush end strike win
zsh src/pack.zsh
```

录制使用独立浏览器会话和内存中的房间，不写入正式存档。14 段实机素材为 2880×1620，点击帧和坐标保存在相邻的 JSON 中。新增的五段录制把每步区域变化写入 `work/*-actions.json`。原始帧在 `work/hi`，镜头缓存保存在 `work/takes`。已有缓存时可用 `zsh src/unpack.zsh` 恢复缺少的帧目录，重新压缩会产生轻微像素差异。录制新牌序时先归档同名旧缓存。

## 合成与验收

```sh
.venv/bin/python src/voice.py
.venv/bin/python src/align.py
.venv/bin/python src/score.py
.venv/bin/python src/mix.py
.venv/bin/python src/covers.py
.venv/bin/python src/book.py
zsh src/draft.zsh
zsh src/encode.zsh
zsh src/mux.zsh
zsh src/share.zsh
zsh src/compact.zsh
.venv/bin/python src/verify.py
```

- 编辑 `src/lines.json` 可调整每句起点、语速、音高、字幕与实际读音。缺少本地配音缓存时，`voice.py` 会把对应的句子发给 Edge 语音服务。`align.py` 处理重音与字幕。
- `src/picture.py` 控制剪辑与运镜，`src/routes.py` 绘制区域间的卡牌移动，`src/cinema.py` 负责投影、光效和字体。`src/book.py` 与 `src/chapters.txt` 记录分镜和章节。
- `src/score.py` 生成配乐和音效，`src/mix.py` 生成立体声混音。三个文件依次为 `work/score.wav`、`work/fx.wav`、`work/mix.wav`。
- 1080p 母版 `output/video.mp4`、独立旁白 `output/narration.wav`、本机校验清单 `qa.json` 和缓存不随仓库分发。网页播放文件由 `src/compact.zsh` 生成在 `work/athens-trailer.mp4`。`src/verify.py` 对三个版本做全长解码，检查帧数、响度、音轨、字幕和封面尺寸。
