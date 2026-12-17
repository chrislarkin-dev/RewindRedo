# RewindRedo

**Find the moment. Hear it again. Turn it into steps you can repeat.**

RewindRedo is a local history app for Apple Silicon Macs. Search the words you remember from a screen or a conversation, open the original source, and save an editable checklist.

https://github.com/user-attachments/assets/aa53c521-e526-4dd4-b0b2-e6bda99c6e1a

*Which blue did we pick?* · 30 seconds · Fictional demo data · [Watch in 1080p](https://raw.githubusercontent.com/chrislarkin-dev/RewindRedo/main/screenpipeos/film/RewindRedo.mp4)

[Find a moment](https://raw.githubusercontent.com/chrislarkin-dev/RewindRedo/main/screenpipeos/film/RewindRedo-Find.mp4) · [Reconstruct a task](https://raw.githubusercontent.com/chrislarkin-dev/RewindRedo/main/screenpipeos/film/RewindRedo-Redo.mp4) · [How we made the films](screenpipeos/film/README.md)

**Our goal is to keep RewindRedo free forever for personal use.** The public code is available under the [MIT license](LICENSE.md), including for commercial use. We plan to fund development through optional business products and support. No purchase or account is required for local use.

[Try a fictional playbook without recording](.github/CONTRIBUTING.md) · [Share feedback](https://github.com/chrislarkin-dev/RewindRedo/issues/new/choose) · [Contribute](.github/CONTRIBUTING.md#send-a-change)

## Try it

On the welcome screen choose **Try a fictional design review**. Choose **View source** to see why the team picked blue. In **Review playbook**, enter green to see the revised checklist. Close the preview and clear the example before working with your own history. You can do this with the engine stopped.

1. **Rewind.** Search for a phrase such as `Glacier`. Filter by date, screen text, or transcript. Open the screenshot to check the exact color code.
2. **Replay.** Listen to the excerpt that mentioned the color. Label a detected speaker group and find other moments from that group.
3. **Redo.** Select the last screen from the task. On Mac, choose **Draft the preceding 10 minutes** to collect nearby screens and transcripts in order. Edit the steps, check each source, then copy or save the result.

The browser companion shares the same history. Both clients let you add individual sources to a draft. Drafts live in memory, so save the text before quitting. RewindRedo never executes a draft.

## Build on macOS

**v2.8.0 · Build 9BB26ECC.020** · Apple Silicon · macOS 14 or later

This is a source build with an ad hoc signature. The build runs a [local component audit](screenpipeos/docs/DISTRIBUTION.md#local-build-audit). It requires Xcode Command Line Tools, Rust 1.93.1 via rustup, CMake, FFmpeg, and Node.js 22 or newer in `/opt/homebrew/bin` or `/usr/local/bin`. The first build and model downloads require internet access.

```sh
git clone https://github.com/chrislarkin-dev/RewindRedo.git
cd RewindRedo
rustup toolchain install 1.93.1 --profile minimal
cargo +1.93.1 build --locked -p screenpipe-engine --bin screenpipe \
  --no-default-features --features metal,redact-onnx-cpu
screenpipeos/scripts/build-swift.sh
screenpipeos/scripts/package-mac.sh
```

To check the destination without installing, run `screenpipeos/scripts/install-dev.sh --destination`. For a per-user development build run `screenpipeos/scripts/install-dev.sh` after building. It installs `~/Applications/RewindRedoDev.app` without administrator access. Quit Dev and stop its engine before updating. The disk image is for the standard edition. In Finder press Shift-Command-H and drag the app into the Applications folder in your home directory (create it if missing). Both use the same history location and ports, so run only one edition at a time. The app includes the engine, display rules, media tools and browser runtime. Choose **Start browser companion** and visit [127.0.0.1:3035](http://127.0.0.1:3035).

[Interactive offline guide](screenpipeos/docs/Guide.html) · [Distribution checklist](screenpipeos/docs/DISTRIBUTION.md) · [Roadmap through 3.0](screenpipeos/docs/ROADMAP.md)

## Recording and privacy

- **Browse only** opens saved history without recording. A new store starts empty. The movie uses sample records.
- **Start recording** asks for confirmation. Screen, microphone and system audio capture depend on macOS permissions. Record only where you have permission to do so.
- **Stop engine** ends recording. Closing the app or browser leaves the engine running. Stop it before disconnecting an external drive.
- **Capture settings** supports all displays, specific displays or displays with matching apps. A qualifying display includes other visible content. Blocked apps and time limits take priority. Audio starts off and stays off under app conditions, blocks or schedules.
- History defaults to `~/Library/Application Support/RewindRedo/RewindHistory`. Choose another folder under Storage & login. Retention is indefinite by default. Keep the store private and monitor disk space. The optional one-hour audio loop starts off.

### Verification and limits

A 44-second v1.7 hardware check saved three files per direction and indexed 11 microphone rows and one playback row. Playback matched the generated speech check. No screen frames were recorded. The disposable store was deleted. Long sessions, device reconnects and real meeting alignment still need testing. To retry a clip use Browse only → Capture settings → Health.

Enable **Ask** in the Mac or browser search and try `source:playback "blue cover" yesterday`. Check the matching excerpt against its original record. See [automatic sync setup](screenpipeos/docs/SYNC.md) for planned Google Calendar and Zoom access.

In Browse only, choose Meetings and import a Google Calendar ICS file, Google events JSON or Zoom recordings JSON. Link a calendar occurrence to a Zoom recording after checking its time, or unlink it. Links live only in this inbox session. Select a local transcript in the event window to match a Zoom VTT. Review and confirm names per segment. A task draft can export an editable agent prompt. For a short recording, open an empty **Steps** draft → **Import screen recording**. A local MOV, MP4 or M4V up to five minutes long becomes a list of text observations with time offsets. Check each one against the movie. Replace sensitive values and correct missed actions before sharing. In **Steps**, replace a value such as “blue” with {{input}}. Select **Review playbook** and try “green”. Clear the test value to save the template as versioned JSON. Open it from an empty draft, edit one instruction and save the next revision to a new file. Review for sensitive information before sharing. Choose Checklist or Handoff to preview a plain text document in a selected folder. Existing files are protected. In an audio result, choose **Check clip for speech or music** to run a local sound classifier on the entire audio file. Starting a new recording checks for 1 GB free and verifies the external mount. Capture settings → Health → Check setup & review report gives you a local troubleshooting summary. Connected accounts remain future work. See the [roadmap through v3.0](screenpipeos/docs/ROADMAP.md).

## Source and license

RewindRedo is an independent project built on the [MIT-licensed Screenpipe revision](https://github.com/screenpipe/screenpipe/tree/892199f742e46d0c5d9e8c06687b35ca7c2b6547). This snapshot excludes the separately licensed enterprise directory. Earlier internal paths retain the name `screenpipeos`.

[MIT license](LICENSE.md) · [Source notes](screenpipeos/docs/UPSTREAM.md) · [Dependency inventory](screenpipeos/docs/THIRD_PARTY.json) · [History API](screenpipeos/docs/API.md)
