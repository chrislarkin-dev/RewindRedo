# RewindRedo • Which blue?

v1.4.0 · Build 9BB24794.005

[Watch the 30-second intro](RewindRedo.mp4). The studio remembers one word from a design review and uses it to find the approved blue. The same sculpture appears on the recovered cover.

The web client runs in standalone headless Chromium. Playwright types the query, selects the artwork, adds two sources to a draft and opens the review dialog. The film combines those screenshots with animated camera moves, a composited cursor, and click rings. All records are fictional. The intercepted API supplies only generated content, including an unplayed silent audio placeholder. No personal recordings or live capture service are used. The draft remains editable and no task is executed.

The opening and closing shots render an original trefoil from 2,880 tetrahedra and 560 orbiting crystals. The Metal pipeline uses studio reflections, 4× multisampling and two shutter samples per video frame. The stereo score, reverse sweeps, clock, and key sounds are synthesized locally.

## Render again

On a Metal-capable Mac with Apple command line tools, Node, the web project's Playwright dependency, standalone `chrome-headless --path`, FFmpeg with libx264 and FFprobe, and Python 3 with Pillow and NumPy, run `bash screenpipeos/film/make.sh` from the repo root. The script prints the temporary output path and leaves the shipped video untouched. UI changes may require reframing in `camera.py`. The renderer needs access to the GPU, and the headless shell needs permission to start. Neither opens a desktop window.

## Native Mac walkthroughs

- [Find a moment](RewindRedo-Find.mp4) follows the word Glacier from a meeting transcript to a speaker group and the original cover.
- [Reconstruct a task](RewindRedo-Redo.mp4) shows the ten-minute draft, source references, edits and text export.

Each guide runs 20 seconds at 1080p and 24 fps. The six [source screenshots](native/) came from offscreen SwiftUI views connected to a disposable synthetic history. The camera moves over captured states. These are separate from the live UTM verification. The sample path replaces the storage location on screen. No host or guest desktop footage, personal recordings or Apple webpage captures appear in the films.

To render these guides again, set RENDER to the output directory from make.sh, then run from the checkout root.

```sh
mkdir -p "$RENDER/native"
cp screenpipeos/film/native/*.png "$RENDER/native/"
zsh screenpipeos/film/walkthroughs.sh "$RENDER/native" "$RENDER/score.wav"
```
