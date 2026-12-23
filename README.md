# RewindRedo

**v3.4.2 · Build 9BB37974.043 · Source candidate.** Use Browse only. Keep live recording off while we investigate a Mac freeze. See [diagnostics and limitations](screenpipeos/docs/DIAGNOSTICS.md).

**Find the moment. Hear it again. Turn it into steps you can repeat.**

RewindRedo is a local history app for Apple Silicon Macs. Search the words you remember from a screen or a conversation, open the original source, and save an editable checklist.

https://github.com/user-attachments/assets/aa53c521-e526-4dd4-b0b2-e6bda99c6e1a

*Which blue did we pick?* · 30 seconds · Fictional demo data · [Watch in 1080p](https://raw.githubusercontent.com/chrislarkin-dev/RewindRedo/main/screenpipeos/film/RewindRedo.mp4)

[Find a moment](https://raw.githubusercontent.com/chrislarkin-dev/RewindRedo/main/screenpipeos/film/RewindRedo-Find.mp4) · [Reconstruct a task](https://raw.githubusercontent.com/chrislarkin-dev/RewindRedo/main/screenpipeos/film/RewindRedo-Redo.mp4) · [How we made the films](screenpipeos/film/README.md)

**Our goal is to keep RewindRedo free forever for personal use.** The public code is available under the [MIT license](LICENSE.md), including for commercial use. We plan to fund development through optional business products and support. No purchase or account is required for local use.

[Try a fictional playbook without recording](.github/CONTRIBUTING.md) · [Share feedback](https://github.com/chrislarkin-dev/RewindRedo/issues/new/choose) · [Contribute](.github/CONTRIBUTING.md#send-a-change)

## 3.0 source edition

The Mac launcher starts local history without the upstream agent installer, scheduled workflows or account connections. Drafts require human review. The Mac media helper uses Apple frameworks. Voice activity detection and transcription still use Silero and Whisper, with [pinned model checks and limitations](screenpipeos/docs/DISTRIBUTION.md#model-integrity).

This hobbyist edition has been tested locally. Independent clean-Mac acceptance is still open. The [offline guide](screenpipeos/docs/Guide.html) is included with your build.

[Try the five-minute walkthrough](screenpipeos/docs/BETA.md) · [Read about privacy and updates](screenpipeos/docs/BETA.md#what-stays-on-the-mac) · [Check release readiness](screenpipeos/docs/BETA.md#checks-before-a-public-download)

Build from source on Apple Silicon. We publish source only. Build locally and keep your recordings private. Only capture material you have permission to record. Check the terms of each meeting, streaming service and workplace before capture. Never bypass content protections.

## Try it

On the welcome screen choose **Try a fictional design review**. Choose **View source** to see why the team picked blue. In **Review playbook**, enter green to see the revised checklist. Close the preview and clear the example before working with your own history. You can do this with the engine stopped.

1. **Rewind.** Search for a phrase such as `Glacier`. Filter by date, screen text, or transcript. Open the screenshot to check the exact color code.
2. **Replay.** Listen to the excerpt that mentioned the color. Review a Zoom transcript and confirm a name for one segment. New Mac recordings do not create voice profiles.
3. **Redo.** Select the last screen from the task. On Mac, choose **Draft the preceding 10 minutes** to collect nearby screens and transcripts in order. Edit the steps, check each source, then copy or save the result.

The browser companion shares the same history. Both clients let you add individual sources to a draft. Drafts live in memory, so save the text before quitting. RewindRedo never executes a draft.

## Build on macOS

**v3.4.2 · Build 9BB37974.043** · Apple Silicon · macOS 14 or later

Choose **Browse only** for the Hybrid workspace. Scrub thumbnails or use Play to advance through loaded captures every two seconds. Pin moments until you disconnect or quit. Intelligence (⌥⌘I) searches local evidence and links each result to its source. Use Filters for dates, order and capture type.

Open [the four interactive designs](screenpipeos/docs/Concepts.html) locally in a browser to compare them using fictional history. In the app, pinch to zoom a screenshot or double-click to enlarge and fit it. Use **Capture settings → Health → Request screen access** for initial setup. Start and resume check screen access passively.

The default build uses ad hoc signing. To maintain a stable identity, export `REWINDREDO_SIGN_IDENTITY` with your Apple Development certificate fingerprint before building and installing. The installer refuses to replace a team-signed Dev copy with an ad hoc or different-team build. The build runs a [local component audit](screenpipeos/docs/DISTRIBUTION.md#local-build-audit). It requires Xcode Command Line Tools, Rust 1.93.1 via rustup, CMake and Node.js 22 or newer in `/opt/homebrew/bin` or `/usr/local/bin`. The first build and model downloads require internet access.

```sh
git clone https://github.com/chrislarkin-dev/RewindRedo.git
cd RewindRedo
rustup toolchain install 1.93.1 --profile minimal
cargo +1.93.1 build --locked -p screenpipe-engine --bin screenpipe \
  --no-default-features --features metal,redact-onnx-cpu
screenpipeos/scripts/build-swift.sh
```

To check the destination without installing, run `screenpipeos/scripts/install-dev.sh --destination`. For a per-user development build run `screenpipeos/scripts/install-dev.sh` after building. It installs `~/Applications/RewindRedoDev.app` without administrator access. Quit Dev and stop its engine before updating. Keep only one edition running at a time. The app includes the engine, display rules, a native Apple media helper and the browser runtime. Choose **Start browser companion** and visit [127.0.0.1:3035](http://127.0.0.1:3035).

[Interactive offline guide](screenpipeos/docs/Guide.html) · [Distribution checklist](screenpipeos/docs/DISTRIBUTION.md) · [Roadmap](screenpipeos/docs/ROADMAP.md) · [Audio roadmap](screenpipeos/docs/AUDIO.md)

## Recording and privacy

- **Browse only** opens saved history without recording. A new store starts empty. The movie uses sample records.
- **Start recording** asks for confirmation. Screen, microphone and system audio capture depend on macOS permissions. Record only where you have permission to do so.
- **Stop engine** ends recording. Closing the app or browser leaves the engine running. Stop it before disconnecting an external drive.
- **Capture settings** combines all or selected displays with an optional app list. Each permitted window is saved separately, including its covered content. Audio defaults to off when you select apps. Up to four separate app playback tracks are experimental. Schedules and app blocks keep audio off.
- History defaults to `~/Library/Application Support/RewindRedo/RewindHistory`. Choose another folder under Storage & login. For external drives, you can opt into local Application Support at launch when the drive is absent. Each folder keeps separate history and rules. Stop the engine and browser companion and relaunch after reconnecting. No automatic merge or restart occurs. Retention is indefinite by default. Keep the store private and monitor disk space. The optional one-hour audio loop starts off.

For a full store copied to another location, follow the [recovery guide](screenpipeos/docs/BETA.md#restore-a-copy-to-another-folder) before switching history folders.

Search highlights appear in result snippets, screen text, transcripts and Ask quotes. On Mac, Apple Vision looks for the words in the selected screenshot and outlines them locally. Some indexed text may have no visible match.

### Audio safety hold and diagnostics

This candidate blocks Training Mode and App + mic while investigating a freeze. Saved rules for these two modes cannot start a session. Use Browse only during investigation. The [diagnostics guide](screenpipeos/docs/DIAGNOSTICS.md) covers the local journal and collecting a filtered incident summary. Treat old engine logs as private recordings.

New local sessions preserve a searchable transcript per clip when speech is recognized, even if both tracks contain the same words. Filter on **Mac playback** or **Microphone** to separate them. In Browse only, Health lists recent clips missing text for individual local retry. Earlier histories are unchanged until you choose a retry.

### Verification and limits

A 44-second v1.7 hardware check saved three files per direction and indexed 11 microphone rows and one playback row. Playback matched the generated speech check. No screen frames were recorded. The disposable store was deleted. Long sessions, device reconnects and real meeting alignment still need testing. To retry a clip use Browse only → Capture settings → Health.

Enable **Ask** in the Mac or browser search and try `source:playback "blue cover" yesterday`. Check the matching excerpt against its original record. See [automatic sync setup](screenpipeos/docs/SYNC.md) for planned Google Calendar and Zoom access.

| Task | How to start |
| --- | --- |
| Compare a meeting | In Browse only, open Meetings and import individual ICS events or complete Google Calendar and Zoom JSON lists. Check overlapping times before linking. Links last for the session. Automatic account sync is pending. |
| Review a speaker | Select a local transcript in the meeting window and compare an authorized Zoom VTT. Confirm or remove names per segment. |
| Check sound | Choose Check clip for speech or music. It analyzes the whole file, including nearby segments. |
| Teach a workflow | Open an empty Steps draft and import a MOV, MP4 or M4V up to five minutes long. Check two-second text samples against the original video. Replace sensitive values and correct missed actions. |
| Reuse the steps | In Steps, use {{input}} for a variable. Review playbook previews a different value. Clear it to save a template. Save each revision in a new file. |
| Prepare a document | Preview a Checklist or Handoff in a selected folder. The app refuses to overwrite an existing file. Review every export, including agent prompts, before sharing. |
| Troubleshoot | Capture settings → Health → Check setup & review report. New recording starts check for 1 GB free and verify the external mount. |

## Source and license

RewindRedo is an independent project built on the [MIT-licensed Screenpipe revision](https://github.com/screenpipe/screenpipe/tree/892199f742e46d0c5d9e8c06687b35ca7c2b6547). This snapshot excludes the separately licensed enterprise directory. Earlier internal paths retain the name `screenpipeos`.

[MIT license](LICENSE.md) · [Source notes](screenpipeos/docs/UPSTREAM.md) · [Dependency inventory](screenpipeos/docs/THIRD_PARTY.json) · [History API](screenpipeos/docs/API.md)
