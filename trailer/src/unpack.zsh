#!/bin/zsh
set -euo pipefail
export FF=${FF:-$(.venv/bin/python -c 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())')}
for mp4 in work/takes/*.mp4;do
 name=${mp4:t:r}
 mkdir -p "work/hi/$name"
 if [ ! -f "work/hi/$name/0.jpg" ]; then
  "$FF" -loglevel error -i "$mp4" -start_number 0 -q:v 1 "work/hi/$name/%d.jpg"
  cp "work/takes/$name.json" "work/hi/$name/clicks.json"
 fi
done
