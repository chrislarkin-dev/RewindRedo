# Local diagnostics

v3.4.1 · Build 9BB2DB63.038

**Keep recording off during the freeze investigation.** Training Mode and App + mic are on hold. The cause of the freeze is unknown. Existing rules stay on disk. Starting a session with a held mode fails before opening the audio source. The separate ScreenCaptureKit track option is experimental and starts off. A different app or a global audio mix is never substituted for that selection.

## Investigation status · 3.4.1

A Mac required a forced restart during isolated Training Mode testing. Available evidence does not establish tap startup, callback delivery or a cause. Keep live capture off pending investigation.

The guard introduced after the incident could miss a device start that crossed 20 seconds and returned between one-second polls. It now checks both directions before another attempt and checks pending timestamps before clearing them on completion or cancellation. Managed starts check for faults after enumeration and before registering the stream. The first fault remains latched. This fix cannot interrupt a blocked driver call or establish why the original freeze occurred.

Next, correlate retained system evidence with the boot boundary if access becomes available. Keep all live recording off until the cause is understood.

### What source review established

The earlier tap callback performed mono conversion, telemetry and broadcast delivery on the audio thread. The current held backend uses a bounded sample ring and drains it off the callback thread. A normal owner exit could race the consumer and be reported as a stall. The consumer now checks the disconnect signal and owner result. Invalid buffers, overflow and missing callbacks still fail closed. Idle ScreenCaptureKit playback can legitimately deliver no samples.

The recording manager could clear its running flag before asking the device manager to stop. That made cleanup return early even with a stream still registered. Cleanup now removes the stream before awaiting its stop and does not hold a device map lock across that wait. A managed stop acknowledgement has a two-second deadline. A delayed audio start is cancelled on engine exit. Failed application-track delivery requests native cleanup without flushing into a failed queue.

These are source findings and synthetic regression results. We have no evidence that any specific path ran at the moment of the freeze.

### Managed overload protection

The monitoring worker runs separately from the async runtime in a managed recording session. Browse only does not start it. These initial thresholds are engineering choices pending validation.

| Journal event | Trigger |
| --- | --- |
| MemoryPressure | macOS reports critical pressure for 5 seconds or warning/critical for 20 seconds. Normal or unknown readings and gaps over 3 seconds reset the streak. |
| PressureUnavailable | The macOS pressure reading is unavailable or unrecognized. Report once and continue the other checks. This event alone does not request shutdown. |
| RuntimeStalled | No engine runtime heartbeat for 10 seconds. The pulse queue holds at most one timestamp. |
| MonitorFailed | The monitor channel closed unexpectedly. |
| AudioOverloaded | A managed transcription queue stays full for 5 seconds or the separate application track queue reaches its eight-packet admission limit. |
| WindowFailed | Three consecutive isolated-window sampling errors on a display. A successful poll, including no eligible window, clears its streak. |
| TeardownTimeout | A managed device failed to acknowledge stop in time or its worker did not finish within the teardown allowance. |

Shutdown uses the existing engine exit path. An interruption requires manual restart. A stopped Mac or browser controller reads only recognized event names from bounded private journal files and displays a fixed reason. A newer BrowseStart or CaptureStart ends that lookup. The notice is best effort if journal access or writes fail. The monitor does not kill the process or reset hardware. A completely wedged runtime cannot execute its shutdown path until it can run again. A stuck driver, an OS freeze or a stalled journal volume may prevent clean exit or diagnostic persistence.

### Focused offline checks

These commands run unit tests and fixture checks without starting the app or opening a device.

```sh
cargo +1.93.1 test --offline --locked -p screenpipe-audio --lib -- teardown_tests overload_tests core::session_guard::tests core::process_tap::callback_tests
cargo +1.93.1 test --offline --locked -p screenpipe-engine --no-default-features --features metal,redact-onnx-cpu --lib -- rewind_overload:: rewind_diagnostics:: rewind_rules::
node screenpipeos/web/tests/overload.mjs
python3 screenpipeos/scripts/verify-incident.py
```

## Check a past incident

From the repository root, use Terminal on the affected Mac. Use local time and a window of up to 30 minutes on one day. Replace the example times with the interval of interest.

```sh
python3 screenpipeos/scripts/incident-summary.py 2026-01-15 09:00 09:15
```

This reads retained system log events and lists matching diagnostic report types by modification time. It prints only counts, minute buckets, allowlisted processes, report types, predefined categories and query status. An event may match several categories. An empty result cannot rule out a crash. The script does not open reports, collect recordings, save raw messages or send anything. Review the summary before sharing.

Unified log queries and report folder checks are independent. A sandbox restriction, a permission denial and an unreadable log archive have different status messages. An archive error alone cannot establish disk damage. Keep the logs intact. A ResetCounter entry records a reset and may appear after a forced power-off. It does not identify the process that caused a freeze. Compare the report's internal timestamp with the incident before drawing conclusions from file times.

For a narrow review, an authorized Mac administrator can run the following in Terminal. The command only queries error-level events from the screenpipe process. It groups each entry once by sender and predefined phrases, omits other reports and never prints message text. Phrases are clues. A framework can emit errors inside the engine process. A group count alone cannot identify a crash cause.

```sh
python3 screenpipeos/scripts/incident-summary.py 2026-01-15 09:00 09:15 --engine-errors
```

If access is unavailable, use [Console reports](https://support.apple.com/guide/console/cnsl664be99a/mac) to check Crash Reports, Spin Reports and Diagnostic Reports around the incident and subsequent boot. Look for RewindRedo, screenpipe, coreaudiod, WindowServer or a kernel panic. A hard power loss may leave no report. Start with the timestamp, process name and exception or termination type. Omit identifiers, user names, paths, addresses and private data. Keep complete reports, histories and log archives private.

## Engine journal

The managed Mac engine writes a private file named `rewind-health.log` at the history root. Each line records UTC milliseconds since the Unix epoch, build ID and a fixed event. The engine syncs each marker and rotates at 64 KiB with one previous file. The journal can survive a forced restart when its history directory is persistent. Deleting a disposable test directory also deletes its journal. Retain the small journal separately when testing with a disposable library.

Look for BrowseStart or CaptureStart, ServerStarting, StopRequested and Stopped. AudioReady means manager startup returned successfully. It cannot establish that a stream delivered samples. Panic omits the panic payload. A missing stop marker can narrow the interval but cannot establish the cause. No raw tracing or decoder output is routed to Console or the launch log by the managed engine. macOS may generate its own diagnostics.

Older builds can retain speech fragments in `logs/engine-launch.log`, including in backups. The update preserves existing files. Keep them private. Never attach a raw history or log archive to a public issue.

## Safety checks

A direction gets at most three device starts in a rolling minute. A start outstanding for 20 seconds or a fourth attempt latches a fault for that engine session. The engine requests shutdown. A session fault cannot be cleared by a device monitor. For the held Core Audio backend, a 10-second startup or callback timeout, invalid audio or queue overflow stops the stream. Zero-valued samples count as valid callback delivery. A native OS call stuck inside a driver can still require system intervention. Verify any future re-enablement on a separate, authorized test machine.

The beta suite uses generated speech, disposable Browse-only histories and offscreen views. Run `python3 screenpipeos/scripts/verify-incident.py` to test message filtering with fictional input.
