#!/bin/zsh
set -euo pipefail
export FF=${FF:-$(.venv/bin/python -c 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())')}
"$FF" -loglevel error -y -i work/visual.mp4 -i work/mix.wav -i src/chapters.txt -map 0:v:0 -map 1:a:0 -map_chapters 2 -c:v copy -c:a aac -b:a 256k -ar 48000 -metadata:s:a:0 language=zho -metadata title="妖怪图鉴 · 雅典篇 ｜ 最后一张" -metadata comment="诸神轮转版 · 实机宣传片" -movflags +faststart output/video.mp4
