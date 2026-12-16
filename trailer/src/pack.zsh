#!/bin/zsh
set -euo pipefail
export FF=${FF:-$(.venv/bin/python -c 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())')}
mkdir -p work/takes
for n in menus first kronos league tide forge forest swap crypt merge rush end strike win; do
 if [ ! -f work/takes/$n.mp4 ]; then
  "$FF" -loglevel error -y -framerate 30 -i work/hi/$n/%d.jpg -vf scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:v libx264 -preset veryfast -threads 5 -crf 15 -g 60 -movflags +faststart work/takes/tmp-$n.mp4
  mv work/takes/tmp-$n.mp4 work/takes/$n.mp4
 fi
 cp work/hi/$n/clicks.json work/takes/$n.json
 echo $n
done
