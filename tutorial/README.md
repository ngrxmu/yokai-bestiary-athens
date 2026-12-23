# 牌库空了还能赢吗？

[播放实战教程](output/video.mp4) · [章节与发布文案](output/publication.md) · [逐字稿](script.md) · [分镜](storyboard.md) · [规则依据](research.md) · [复核记录](qa-review.md)

成片长 9 分 19 秒，1080p、30 帧，含普通话配音与画面内中文字幕。独立[字幕](output/video.zh-CN.srt)和[纯旁白](output/narration.wav)可用于剪辑。[横屏](output/cover-16x9.png)、[标准](output/cover-4x3.png)和[竖版](output/cover-xiaohongshu.png)封面分别排版。

## 游戏内播放

运行游戏无需视频制作环境。只需把 `output/video.mp4` 和 `output/poster.jpg` 放在本目录下相应位置，再启动游戏。主菜单「游戏教程」支持按章节跳转。服务器只公开成片和海报，支持 HTTP 字节范围请求。

## 重新制作

制作环境为 macOS、Node.js 24、Chrome、Playwright 与 Python 3.12。需能通过 Node.js 加载 Playwright。排版读取系统宋体与黑体，字体路径见 [assets.py](src/assets.py)。更改字体后重新检查行宽。配音需要联网访问 Edge 语音服务，缓存放在本机 `work/voice/`。新合成的读速或声线可能随服务变化。

先在仓库根目录运行以下命令，保持本地测试服运行。

```sh
HOST=127.0.0.1 PORT=4493 ROOMS_DIR="$(mktemp -d)" node server.mjs
```

在另一终端进入本目录。新建虚拟环境后，按下列顺序制作。若使用别的测试地址，请在运行 Node.js 脚本前设置环境变量 `BASE`。

```sh
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
mkdir -p work output
node src/matches.mjs
node src/cards.cjs
node src/capture.cjs
python src/voices.py
python src/cut.py
python src/notes.py
python src/film.py --preview-shots
python src/film.py --draft
python src/review.py --draft
python src/covers.py
python src/film.py
python src/review.py
```

- [对局脚本](src/matches.mjs)固定演示牌序和选择，调用正式擂台与联赛引擎。录制脚本在 Chrome 中加载游戏页面，逐步复现界面与动作。修改卡面后移走对应的 `work/cards/编号.png` 再取图。可用 `node src/capture.cjs miss found fetch equip` 重录指定场景。
- [旁白原稿](src/lines.txt)逐句记录镜头、标题、字幕、可选读音与速度。[时间线](src/cut.py)按实测有效音频的起止点排帧，生成纯旁白、章节提示音与独立字幕。试片使用开头 5 个镜头，粗剪按 3 帧每秒检查全片。
- [工程清单](project.json)记录来源、关键裁定、每个镜头的帧区间与实际口播时间。`notes.py` 从实测时间线重新生成清单、脚本、分镜与发布文案。改动时长后同步检查游戏内章节位置和根目录 README。
- [核验脚本](src/review.py)逐帧解码，核对字幕、音频和封面，生成顺序抽帧与 [SHA-256 清单](qa.json)。录制帧、临时配音和渲染中间件仅留本地。
