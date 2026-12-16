# RewindRedo

**Find the moment. Hear it again. Turn it into steps you can repeat.**

RewindRedo is a local history app for Apple Silicon Macs. Search the words you remember from a screen or a conversation, open the original source, and save an editable checklist.

https://github.com/user-attachments/assets/aa53c521-e526-4dd4-b0b2-e6bda99c6e1a

*Which blue did we pick?* · 30 seconds · Fictional demo data · [Watch in 1080p](https://raw.githubusercontent.com/chrislarkin-dev/RewindRedo/main/screenpipeos/film/RewindRedo.mp4)

[Find a moment](https://raw.githubusercontent.com/chrislarkin-dev/RewindRedo/main/screenpipeos/film/RewindRedo-Find.mp4) · [Reconstruct a task](https://raw.githubusercontent.com/chrislarkin-dev/RewindRedo/main/screenpipeos/film/RewindRedo-Redo.mp4) · [How we made the films](screenpipeos/film/README.md)

## Try it

1. **Rewind.** Search for a phrase such as `Glacier`. Filter by date, screen text, or transcript. Open the screenshot to check the exact color code.
2. **Replay.** Listen to the excerpt that mentioned the color. Label a detected speaker group and find other moments from that group.
3. **Redo.** Select the last screen from the task. On Mac, choose **Draft the preceding 10 minutes** to collect nearby screens and transcripts in order. Edit the steps, check each source, then copy or save the result.

The browser companion shares the same history. Both clients let you add individual sources to a draft. Drafts live in memory, so save the text before quitting. RewindRedo never executes a draft.

## Build on macOS

**v1.4.0 · Build 9BB24794.005** · Apple Silicon · macOS 14 or later

This is a source build with an ad hoc signature. It requires Xcode Command Line Tools, Rust 1.93.1 via rustup, CMake, FFmpeg, and Node.js 22 or newer in `/opt/homebrew/bin` or `/usr/local/bin`. The first build and model downloads require internet access.

```sh
git clone https://github.com/chrislarkin-dev/RewindRedo.git
cd RewindRedo
rustup toolchain install 1.93.1 --profile minimal
cargo +1.93.1 build --locked -p screenpipe-engine --bin screenpipe \
  --no-default-features --features metal,redact-onnx-cpu
screenpipeos/scripts/build-swift.sh
node screenpipeos/web/build.mjs
```

In Finder, double-click **`screenpipeos/dist/RewindRedo.app`**. Keep the checkout in place after building. The app uses the local engine and scripts there. For the optional browser companion, run `screenpipeos/scripts/web.sh` and visit [127.0.0.1:3035](http://127.0.0.1:3035).

## Recording and privacy

- **Browse only** opens saved history without recording. A new store starts empty. The movie uses sample records.
- **Start recording** asks for confirmation. Screen, microphone and system audio capture depend on macOS permissions. Record only where you have permission to do so.
- **Stop engine** ends recording. Closing the app or browser leaves the engine running. Stop it before disconnecting an external drive.
- History defaults to `.screenpipeos-data/` in your checkout. Retention is indefinite by default. Keep the store private and monitor disk space. The optional one-hour audio loop starts off.

### Verification and limits

The Mac and browser clients opened the same old and new records. A short hardware test saved screen frames and microphone audio. Local Whisper Tiny transcribed a generated speech clip. Continuous live transcription and system audio capture still need verification.

## Source and license

RewindRedo is an independent project built on the [MIT-licensed Screenpipe revision](https://github.com/screenpipe/screenpipe/tree/892199f742e46d0c5d9e8c06687b35ca7c2b6547). This snapshot excludes the separately licensed enterprise directory. Earlier internal paths retain the name `screenpipeos`.

[MIT license](LICENSE.md) · [Source notes](screenpipeos/docs/UPSTREAM.md) · [Dependency inventory](screenpipeos/docs/THIRD_PARTY.json) · [History API](screenpipeos/docs/API.md)
