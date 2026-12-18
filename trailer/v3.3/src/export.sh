#!/bin/bash
set -eu
PY=${PY:-../.venv/bin/python}
FF=$("$PY" -c 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())')
"$PY" src/film.py "$1" master
"$FF" -v error -y -i "work/$1-master.mp4" -i "work/$1-mix.wav" -c:v copy -c:a aac -b:a 160k -ar 48000 -movflags +faststart "output/$1.mp4"
"$PY" src/review.py "$1"
