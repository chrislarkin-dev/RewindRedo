# RewindRedo local commands

v3.4.2 · Build 9BB3A220.047

The signed local Dev edition accepts commands through its executable. The standard distribution remains on hold. CLI commands run without opening a window and report failures with a nonzero exit code. Keep the output private since it can include paths and display identifiers.

## Check before changing anything

```sh
rr="$HOME/Applications/RewindRedoDev.app/Contents/MacOS/RewindRedo"
"$rr" cli help
"$rr" cli status
"$rr" cli displays
"$rr" cli settings
"$rr" cli check
```

Status reports the process, current storage path, resume marker, login registration and available engine health. Check validates the saved capture options against active displays. Neither proves that media was persisted. Settings reads the saved rules. The engine uses the plan frozen at startup.

## Choose a display

Preview the plan first. Replace the example drive path with a mounted history folder.

```sh
"$rr" cli plan --display dock --audio both --history "/Volumes/Example/RewindHistory" --fallback off
```

Use `configure` in place of `plan` to save while stopped. The target folder supplies the initial settings. A new folder starts with default capture rules, so specify the desired scope explicitly. Reopen the settings view to refresh after external edits. Use the same options with either command.

| Option | Values |
|---|---|
| --display | dock, main, all, or a comma-separated list of connected UUIDs |
| --audio | off, both, mic-only, playback-only |
| --model | standard, turbo (audio-only) |
| --block | Comma-separated app names. Use an empty string to clear |
| --hours | off or a local range such as 09:00-17:00 |
| --days | Comma-separated weekday numbers, Sunday 1 through Saturday 7 |
| --history | Absolute path to a dedicated history folder |
| --fallback | on or off. Keep off for a fixed external drive |

Dock detection uses reserved screen space and requires a unique match. If the Dock is hidden, use the explicit UUID. The selection stays pinned when the Dock moves. Both includes microphone and whole-Mac playback, including apps on other displays. Audio-only plans require display scope all and capture no screens. Block and schedule rules require audio off. App-isolated recording is unavailable in this build.

## Control a session

Run `cli start` only when ready to capture, with consent. Use `cli browse` to access history without capture, `cli stop` to stop the engine, and `cli emergency` for the watchdog stop. Check status after launch and after shutdown. A process can start before permissions or audio are ready.

While recording, `cli resume on` registers the app at macOS login and remembers the exact volume, folder and saved plan. This requires local fallback off. Reopening the app attempts to resume only when the engine is stopped, the selected displays and storage are available, the plan still matches and there is no recorded safety stop. The app does not repeatedly restart a failed recorder. Review Health after a safety stop. Explicit stop, pause, emergency and browse commands disarm resume. Use `cli resume off` to clear the marker and unregister login launch. On launch, an approved external drive can arrive during 15 two-second waits. Only drive discovery retries. If the drive is still unavailable, reconnect it and restart manually.

## AppleScript and Shortcuts

Use the CLI from AppleScript with quoted arguments. The app has no dedicated AppleScript dictionary or MCP server. This example only checks status.

```applescript
set rr to (POSIX path of (path to home folder)) & "Applications/RewindRedoDev.app/Contents/MacOS/RewindRedo"
return do shell script (quoted form of rr) & " cli status"
```

## Practice

Choose Guide → Practice studio to work through six fictional tasks. The reference guide remains in the second tab. Help in the main window or capture settings enables short explanations on covered controls. The practice studio has its own Help toggle and keyboard hints.

If `cli stop` cannot confirm shutdown or finds a resume setting still present when the engine replies, it exits with an error. Retry `cli stop` and check `cli status`. A status refresh alone leaves the app’s Retry stop warning in place. Use Retry stop in the app to confirm shutdown and clear that warning.

Only one `cli resume on` request can validate at a time. Stop or `cli resume off` can cancel pending approval. If an enable request fails, check `cli status` before retrying. Login registration and approval to record are separate settings.

`cli resume off` revokes pending approval first, then waits up to three seconds for the login lock. If the CLI reports another login change pending after three seconds, check `cli status` and retry `cli resume off`. This command does not stop a running engine.

The `settingsSave` field in `cli status` reports `review-required` when the save marker exists or cannot be checked. Review and save the destination and capture rules together before starting. `no-pending-save` only confirms marker absence. Isolated folders report `isolated`.
