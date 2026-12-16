#!/bin/zsh
set -euo pipefail
export FF=${FF:-$(.venv/bin/python -c 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())')}
# Compact full-length playback copy for 10 MB attachment limits.
opts=(-hide_banner -loglevel error -y -i output/video.mp4 -map 0:v:0
      -vf fps=15,scale=704:396:flags=lanczos,format=yuv420p -color_primaries bt709
      -color_trc bt709 -colorspace bt709 -c:v libx264 -preset slower -threads 6
      -b:v 192k -g 75 -passlogfile work/compact)
"$FF" "${opts[@]}" -pass 1 -an -f null /dev/null
"$FF" "${opts[@]}" -pass 2 -map 0:a:0 -map_chapters 0 -af volume=-1.5dB -c:a aac -b:a 74k -movflags +faststart work/athens-trailer.mp4
