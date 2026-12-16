#!/bin/zsh
set -euo pipefail
export HQ=1
export FF=${FF:-$(.venv/bin/python -c 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())')}
.venv/bin/python src/render.py 0 6480 1920 1 2>work/render.log | "$FF" -hide_banner -loglevel error -y -f rawvideo -pix_fmt bgr24 -s:v 1920x1080 -r 30 -i pipe:0 -vf 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p' -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:v libx264 -crf 18 -preset medium -threads 8 -g 60 -movflags faststart -an work/visual.mp4
