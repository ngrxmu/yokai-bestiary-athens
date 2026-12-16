#!/bin/zsh
set -euo pipefail
export FF=${FF:-$(.venv/bin/python -c 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())')}
# Keep the 290 s release under 50 MiB without cutting the stereo soundtrack.
common=(-hide_banner -loglevel error -y -i output/video.mp4 -map 0:v:0
        -vf scale=1280:720:flags=lanczos,format=yuv420p -color_primaries bt709
        -color_trc bt709 -colorspace bt709 -c:v libx264 -preset slow -threads 7
        -b:v 1230k -g 90 -passlogfile work/share)
"$FF" "${common[@]}" -pass 1 -an -f null /dev/null
"$FF" "${common[@]}" -pass 2 -map 0:a:0 -map_chapters 0 -af volume=-1dB -c:a aac -b:a 160k -movflags +faststart output/video-share.mp4
