#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
D="${1:?Provide a private render directory}"
SHUTTER=1 "$D/render" "$D" 0 719 | \
 ffmpeg -loglevel error -y -f rawvideo -pix_fmt rgba -s 1920x1080 -r 48 -i - -i "$D/score.wav" \
 -vf "format=gbrp,tmix=frames=2,select=mod(n\\,2),setpts=N/(24*TB),scale=out_color_matrix=bt709:flags=lanczos,format=yuv420p" \
 -af 'aresample=192000,volume=1.30,alimiter=limit=0.80:level=false:latency=1,aresample=48000,apad=whole_dur=30' \
 -c:v libx264 -preset fast -threads 8 -crf 18 -maxrate 16M -bufsize 22M -profile:v high -level:v 4.1 -r 24 -t 30 \
 -colorspace bt709 -color_trc bt709 -color_primaries bt709 -c:a aac -b:a 224k -movflags +faststart \
 -metadata title='RewindRedo • Which blue?' -metadata comment='v1.4.0 · Build 9BB24794.005 • Demonstration using sample data' "$D/RewindRedo.mp4"
