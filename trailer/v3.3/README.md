# 只剩宙斯，9 攻怎么连破 3 张？

[![雅典篇 · 宙斯 9 攻，连破 3 张](output/poster.jpg)](output/teaser.mp4)

| 影片 | 长度 | 声音与字幕 |
| --- | --- | --- |
| [实机宣传片](output/teaser.mp4) | 01:11.200 | [短片 SRT](output/teaser.zh-CN.srt) |
| [实机解说](output/video.mp4) | 05:27.433 | [解说 SRT](output/video.zh-CN.srt) · [纯旁白 WAV](output/narration.wav) |

两版均为 1920×1080、30 fps、H.264、AAC 双声道，已烧录中文字幕。主菜单底部的播放按钮可以切换版本。旁白使用 Edge 语音服务的普通话云健音色，配乐与动作音效由项目中的合成程序生成。

[16:9 封面](output/cover-16x9.png) · [4:3 封面](output/cover-4x3.png) · [3:4 竖版](output/cover-xiaohongshu.png) · [标题、简介与章节](output/publication.md)

## 制作记录

[资料与裁定](research.md) · [口播稿](script.md) · [逐镜时间表](storyboard.md) · [制作数据](project.json) · [画面与声音复核](qa-review.md) · [自动检查及文件指纹](qa.json)

[实机操作](src/matches.mjs)使用[预设牌序](../../scripts/duel.mjs)演示特定局面，牌库经过缩短，跳过了完整的备战过程。擂台内的决策、伤害、离场和补翻由游戏引擎执行。演示房间独立于玩家存档。实机动作播放后会停留在结算画面，便于阅读数值。角色特写、卡牌队列、对阵图、数字圆盘与章节字幕由影片程序绘制。录制时主菜单尚未加入本片入口。

## 重新制作

在 macOS 上使用 Python 3.12、Node.js 20 或更新版本、可被 Node.js 加载的 Playwright、Chrome 和系统字体 Songti SC、STHeiti。仅播放无需这些制作依赖。先在仓库根目录启动独立的本机服务。

```sh
HOST=127.0.0.1 PORT=4493 ROOMS_DIR="$(mktemp -d)" node server.mjs
```

另开一个终端，在仓库根目录运行下列命令。已有环境可以复用。更换端口时用环境变量 `BASE` 指定对应地址。重制会覆盖本目录同名成片与字幕，请先保存需要保留的版本。

```sh
cd trailer
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
cd v3.3
mkdir -p work output
export PY=../.venv/bin/python
node src/matches.mjs
node src/cards.cjs
node src/capture.cjs
node src/covers.cjs
"$PY" src/voices.py
"$PY" src/cut.py
"$PY" src/book.py
for cut in teaser video; do
  "$PY" src/sound.py "$cut"
  bash src/export.sh "$cut"
done
"$PY" src/verify.py
```

编辑 [lines.txt](src/lines.txt) 时，每行依次填写场景、标题、字幕、发音稿和语速偏移，使用竖线分隔。每章首行用井号标出章节、依据编号和手册位置。短片选择的镜号见 [cut.py](src/cut.py)。[voices.py](src/voices.py) 只为缺少缓存的口播句子联网调用语音合成。重做配音后需要重新对齐、混音和编码。

工作帧及语音缓存在忽略的 `work/` 中。卡面更新时先把 `work/cards/` 移到备份位置再运行截取程序。用 `"$PY" src/film.py video draft` 和 `"$PY" src/review.py video draft` 检查粗剪。最终 [verify.py](src/verify.py) 检查解码、帧时间、字幕、响度、封面尺寸，每镜比较一张还原画面并写入 SHA-256 指纹。浏览器和语音版本变化会影响重新生成的文件。
