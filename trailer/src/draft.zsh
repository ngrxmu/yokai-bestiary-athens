set -eo pipefail
export HQ=1
export FF=${FF:-$(.venv/bin/python -c 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())')}
.venv/bin/python src/render.py 0 8700 960 2 2>work/draft.log | "$FF" -loglevel error -y -f rawvideo -pix_fmt bgr24 -s 960x540 -r 15 -i - -i work/mix.wav -t 290 -c:v libx264 -crf 18 -preset veryfast -pix_fmt yuv420p -c:a aac work/rough.mp4
"$FF" -loglevel error -y -i work/rough.mp4 -vf 'fps=1/2,scale=328:184,tile=4x5:padding=2' -q:v 2 work/r%02d.jpg
