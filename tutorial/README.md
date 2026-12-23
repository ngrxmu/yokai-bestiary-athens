# 雅典篇新手教学

[![还剩10张牌，怎么就输了？](output/poster.jpg)](output/video.mp4)

[观看成片](output/video.mp4)　[中文字幕](output/video.zh-CN.srt)　[纯旁白](output/narration.wav)　[逐段讲稿](script.md)　[分镜表](storyboard.md)

片长 14 分 39 秒，适用于 v5.0.0 的牌组和界面。游戏主菜单「游戏教程」有 7 章和 74 个按词条与操作分组的跳转点。第一次玩可以跟着前 2 章打完一次攻防，再做「单人试炼 → 战术练习 → 满席自救」。

| 播放位置 | 这段解决的问题 |
| --- | --- |
| [00:00](output/video.mp4#t=0) | 有 10 张牌怎么会先输？从选择预组到第一轮换边 |
| [02:40](output/video.mp4#t=159.634) | 雏鹰和侍女移走哪张？离席后怎样继续造成伤害？ |
| [04:49](output/video.mp4#t=288.667) | 为什么要把最强的角色送到牌底？ |
| [06:33](output/video.mp4#t=393.167) | 天雷、穿透、重装和锁伤按什么顺序算？ |
| [08:39](output/video.mp4#t=519.267) | 神器为什么消失？器灵怎么回手？谁接下一棒？ |
| [10:46](output/video.mp4#t=645.967) | 如何开一局联赛、拆启程包、刷新商店和锻造神器？ |
| [12:55](output/video.mp4#t=774.534) | 如何拿分、选秀和备战四强？排名怎样影响决赛？ |

[横版封面](output/cover-16x9.png)　[4∶3 封面](output/cover-4x3.png)　[竖版封面](output/cover-xiaohongshu.png)　[标题与简介](output/publication.md)

## 制作与验证

[依据与素材](research.md)记录可重现的示例和适用范围。[复核记录](qa-review.md)包含听感、转场、画面和移动端检查。[自动报告](qa.json)包含实际成片的时长、章节起点、字幕核验与文件指纹。

生产环境为 macOS、Python 3.12、Node.js 24 和 Chrome。需要系统的宋体、黑体与 DIN Alternate 字体，以及可由 Node.js 加载的 Playwright。仅重新制作时需要这些工具。游戏服务器只公开成片和海报两项媒体文件，章节和词条随公共脚本加载。

在仓库根目录启动独立的本地测试服。

```sh
HOST=127.0.0.1 PORT=49817 ROOMS_DIR="$PWD/tutorial/work/rooms" node server.mjs
```

另开终端，在仓库根目录执行下列命令。已有制作环境时可以复用依赖。首次合成普通话需要连接 Edge 语音服务，缓存按声线、语速和实际朗读内容复用。

```sh
cd tutorial
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
npm install --prefix work/tools --no-save playwright@1.62.1
export NODE_PATH="$PWD/work/tools/node_modules"
export BASE=http://127.0.0.1:49817
node src/matches.mjs
node src/cdp-render.mjs cards
node src/capture.cjs
.venv/bin/python src/voices.py
.venv/bin/python src/cut.py
.venv/bin/python src/film.py --preview-shots 4
.venv/bin/python src/film.py --draft
```

先看 `work/v5.0.0/preview.mp4` 和 `work/v5.0.0/draft.mp4`。检查词语、对局状态和高亮框后，再输出正式版本。

```sh
.venv/bin/python src/film.py
.venv/bin/python src/covers.py
.venv/bin/python src/notes.py
.venv/bin/python src/review.py --stage
```

`src/lines.txt` 每行对应 1 个画面段落。`~` 分隔字幕意群，`>` 分隔依次强调的内容。`src/targets.py` 的坐标按 352 单位宽的界面计算。修改镜头顺序后，请同步维护 `src/notes.py` 的词条定位。卡面有变化时，可用 `node src/cdp-render.mjs cards 23 33` 重新生成指定卡图。

新文件在 `work/v5.0.0/dist`。确认后，以下命令先检查全片，再将该版本替换到 `output` 并更新文稿、检查报告和 `public/tutorial.js`。最后一条命令会在测试服创建测试房间。

```sh
.venv/bin/python src/review.py --install
cd ..
node --test
ATHENS_BASE_URL="$BASE" node scripts/check-browser.cjs
```
