#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
D="$(mktemp -d "${TMPDIR:-/private/tmp}/RewindRedo.XXXXXXXX")"
echo "Rendering into $D"
bash build.sh "$D"
python3 art.py "$D"
python3 preview.py "$D" -1
python3 art.py "$D" --plates
node capture.mjs "$D"
python3 camera.py "$D"
python3 score.py "$D"
bash encode.sh "$D"
ffprobe -v error -show_entries stream=codec_name,width,height,nb_frames,duration "$D/RewindRedo.mp4"
ffmpeg -v error -xerror -i "$D/RewindRedo.mp4" -f null -
printf 'Finished video is at %s/RewindRedo.mp4\n' "$D"
