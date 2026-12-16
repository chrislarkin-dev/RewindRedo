#!/bin/zsh
set -euo pipefail
cd "${0:A:h}"
dir=$1
score=$2
swiftc -module-cache-path "$dir/cache" -O Walkthrough.swift -o "$dir/Walkthrough"
for mode in find redo; do
    "$dir/Walkthrough" "$dir" "$mode" | ffmpeg -loglevel error -y -f rawvideo -s 1920x1080 -r 24 -pix_fmt rgba -i - -i "$score" -af 'volume=0.55,afade=t=out:st=18:d=2' -c:v libx264 -threads 6 -crf 16 -preset fast -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart -t 20 -metadata title="RewindRedo · $mode · Native walkthrough" "$dir/$mode.mp4"
done
