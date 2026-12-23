# RewindRedo for Mac · source beta

**v3.4.2 safety candidate.** Browse only. The managed build blocks live recording. Capture instructions below describe prior behavior or future acceptance work. Review the [staged recovery plan](ROADMAP.md) before any future hardware testing.

v3.4.2 · Build 9BB37974.043

This source edition is for people building from source on Apple Silicon running macOS 14 or later. We publish source only. Keep compiled builds local. Personal use is intended to stay free. [MIT](../../LICENSE.md) permits commercial use of the covered code. Future paid business tools and support are separate plans.

## A five-minute test with capture off

1. Use the [build instructions](../../README.md#build-on-macos) and keep just one app edition running. Launch your own build from your home Applications folder.
2. Leave the engine stopped. Try the fictional design review. View the source for the first step. The example describes a blue cover.
3. Choose Review playbook. Enter green. The preview changes while the original example stays blue. Clear the input before saving a revision. To test document creation, choose a disposable folder, check the file preview and create a checklist. Verify the text. From that same preview, move the unchanged file to Trash.
4. Clear the fictional draft and reopen a saved revision. Only the instructions and reference IDs survive, without the underlying recording. Open Capture settings → Health to review the support summary.
5. [Share feedback](https://github.com/chrislarkin-dev/RewindRedo/issues/new/choose) using invented examples. Respect [contribution privacy](../../.github/CONTRIBUTING.md).

## Window and track acceptance

Keep live recording off during the freeze investigation. These future checks require a separate authorized Mac with disposable history and fictional content.

1. Use a selected app with two overlapping windows. Cover both with a different app. Confirm two independent frames, each labeled and searchable only for text visible in its own window. Verify covered content with permission.
2. Move a selected window across the boundary of an unselected display. Check that it stops qualifying. Repeat with a blocked app, missing display, empty selection, no matching windows and outside the schedule. Check that no full screens are substituted.
3. With two eligible apps and no schedule or blocks, opt into separate audio. Play distinct synthetic phrases and a third unselected tone. Verify independent playback files, transcripts, bundle IDs, simultaneous identical speech and no microphone or third source. Repeat with two windows of the same app and expect one playback source. Check source loss, browser helper behavior, sleep, stop and the final short clip.
4. Compare CPU, memory, temperatures, latency, dropped chunks and storage against unrestricted capture before release.

## Checking the workspace candidate

With a test image open, pinch to enlarge it. Move two fingers diagonally across the trackpad without clicking. Reverse direction and reach all four corners. Check that search highlights move with the image. Dragging still works. At Fit, scrolling should move the page. Repeat in the browser companion.

**On hold.** The following future checks require an approved build with app audio re-enabled. Keep recording off during investigation. Only test live audio in a separate disposable history with permission and no other recording in progress. Use fictional speech and two different playback apps.

1. Play a lesson in one app and a different, unmistakable phrase in the other. Under Capture settings → Hours & audio choose Training Mode, refresh apps, select the lesson source and save. Check the app identifier before starting.
2. Verify that only lesson audio is audible on replay and searchable. Check for zero new screen and microphone records. Close the lesson app while the other keeps playing. Check the warning and verify that no other audio is recorded, including after an output device change. Stop the engine.
3. In a separate App + mic test use headphones. Read a fictional phrase that is also in the lesson. Check both sources independently, including the original audio, timestamps and searchable text. Check the selected display scope. Stop the engine.
4. In Browse only, review missing transcripts in Health. Retry an individual test clip with known speech. Verify the result in both clients and confirm the source and recording time are unchanged.

## What stays on the Mac

The history folder holds sensitive data. It may contain screen images and text, audio, transcripts, timestamps, application and window names, speaker labels and local settings. Confirm the path under Capture settings → Storage & login. The default is `~/Library/Application Support/RewindRedo/RewindHistory`. Retention is indefinite by default. Do not assume the history folder is encrypted by this app. Use account access controls and encrypted storage.

The local browser companion and the Mac app share one engine. The browser companion listens on loopback. First builds and speech models can require downloads. This beta has file-based calendar and Zoom import. No provider sign-in is required. The local Ask mode retrieves evidence. Agent prompts are text you review and export yourself. Review every export for private details before sharing. A folder synced by another service may upload files automatically.

Recording requires a separate decision. Without an app filter a selected display includes unrelated visible windows. Whole-Mac audio is separate from display scope. Rules and automatic masking can miss sensitive information. Obtain permission before recording. Stop the engine before quitting, upgrading, backing up or disconnecting a drive. See the [offline guide](Guide.html#maintenance).

## After a restart

Reconnect your history drive and select Browse only. On macOS the controller checks for an abandoned action marker and clears it only when the marker is a regular, empty file owned by you and no process has it open. Active controllers and unexpected files block the action. The small engine-control.guard file can remain in place between sessions. The operating system releases its lock on process exit. No recovery action starts capture automatically.

## Updates and support

There is no automatic updater. Check [source history](https://github.com/chrislarkin-dev/RewindRedo/commits/main/), back up with the engine stopped and rebuild the version you choose. Keep a known-good backup before opening older software against a newer store. Do not bypass macOS protections. Community support is via public issues and carries no response-time commitment.

## Restore a copy to another folder

Media paths in the database can be absolute. Follow these steps only for your own trusted backup. Keep the original unchanged and closed. Never run path repair on a live database.

1. Stop the browser companion and engine. Quit the app and any database tools. Copy the complete history folder to a separate private destination. Keep that copy out of the active settings until verification.
2. From the repository root, replace both quoted example paths with the full absolute paths of the original history and new copy. Start with a preview.

~~~sh
python3 screenpipeos/scripts/relocate.py "/path/to/original/RewindHistory" "/path/to/copy/RewindHistory"
~~~

3. Check the number of frame, video and audio references. If anything is missing or redirected, stop and restore a complete copy. If the paths and counts are correct, run the same command with the --apply flag. It backs up the destination database first, then updates matching media path prefixes in a transaction. It leaves files and the original folder in place. Protect the database backup as carefully as the full history.
4. Choose the copied folder under Capture settings → Storage & login. Review rules and audio settings. Start Browse only and check several known media items, search results and labels before using the copy for recording. If checks fail, stop the engine and switch back to the unchanged original.

Relocation stops before updating a copy with unresolved audio journals, pending audio deletions or linked media. Keep both folders intact. If the original is available, finish recovery and cleanup there before making a fresh independent copy. Keep journal files with their history. The tool updates audio lookup paths, including expired entries. For audio with a recorded file identity, it checks the available original against that identity and compares the copy byte for byte before updating the copy’s identity. A mismatch stops the move. Large libraries can take time to verify. If the original is unavailable, relocation keeps the old identity. Automatic expiry and merge cleanup will leave mismatched files in place. Explicit deletion can remove a database entry while the unverified file remains on disk. Review blocked cleanup before relying on deletion.

This tool cannot recover media already missing from the backup. The synthetic regression test checks all three path types, search, retrieved audio bytes and decoded snapshot and video colors with the original folder unavailable. Physical drive disconnection and recovery still require testing.

## Repeat the workspace tests

From the checkout root, build the engine and Mac app first. The suite needs a current Python 3 with NumPy and Pillow, the macOS Samantha voice, a working local Whisper Tiny setup and the Mac build dependencies. Run the browser tests with Node.js 22 or newer, Playwright from the web lockfile and a chrome-headless command whose --path flag returns the standalone chrome-headless-shell executable.

~~~sh
npm ci --prefix screenpipeos/web
screenpipeos/scripts/verify-beta.sh
~~~

The script checks the workspace app and uses isolated temporary data. It checks the connected display and window owners for rule evaluation without storing pictures. It synthesizes audio into files without starting a live recording. Allow time for local models on first use. If a clean build reports an empty ONNX library search path, check whether CARGO_NET_OFFLINE is forcing the native library setup to skip initialization.

## Independent checks and deferred binary distribution

| Area | Acceptance needed |
| --- | --- |
| Recording and permissions | On a clean Mac, verify deny, allow and revoke for each permission. Test the recording indicator, pause, resume, quit warning and stop from the menu bar. |
| Recovery | Verify an upgrade and full history restore in a disposable store. Test a physical drive disconnect, low disk space, crash recovery and device changes. |
| Privacy | Check every display mode, rule conflict, unapproved data path, deletion and background behavior. Collect no real content in issue reports. |
| Distribution | Review model, runtime, codec and library licenses, notices and source obligations. Verify hardened code, Developer ID and the exact notarized, stapled download on an independent Mac. |
| Release decision | Record remaining issues and get explicit approval for the binary release. A successful local build alone is insufficient. |

Live provider synchronization, automatic speaker identity, song-title matching and arbitrary workflow execution are outside this beta.
