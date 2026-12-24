# RewindRedo test log

## v3.4.2 · Build 9BB3077B.039

The full workspace beta suite passed on Apple Silicon. Run `screenpipeos/scripts/verify-beta.sh` against the built app. Coverage includes signed component checks, source rules, synthetic media, restore with the original offline, speech, search, replay, editing, export, layout and security checks. Dummy engines exercised emergency shutdown and forced exit. Simulated samples exercised CPU, memory, missed readings and heartbeat limits.

The managed app remains browse-only. The freeze remains unexplained. No live source, combined capture, per-app tap, long session or second Mac is certified by this run.

## Experimental test engine based on v3.4.2 · Build 9BB3077B.039

The test engine is a separate executable. The app packaging script uses the normal engine. The following commands require an existing workspace app with the matching rules library. Run from the repository root.

```sh
cargo +1.93.1 build --offline --locked -p screenpipe-engine --bin rewind-lab --bin screenpipe --no-default-features --features metal,redact-onnx-cpu,rewind-lab
node screenpipeos/scripts/test-lab.mjs hold
node screenpipeos/scripts/test-lab.mjs reject
```

Ten targeted engine tests and five audio guard tests passed. The standard engine exited before the capture journal opened. The separate engine rejected a microphone request paired with screen rules on three consecutive runs before checking permissions. No temporary lab directories remained. This exercises startup and rejection only.

### Live acceptance pending

Only on a prepared Mac with consent, use `node screenpipeos/scripts/test-lab.mjs screen --live` for the main display with audio disabled. Close sensitive windows and silence notifications. Review the result before separately testing `mic` or `playback` in place of `screen`. Playback can include all Mac audio. Supply a non-sensitive test signal. No per-app audio or automatic chaining.

The runner requests emergency stop after 18 seconds for screen or 52 seconds for audio, measured from launch. The lab engine has a separate 65-second exit timer after validating its temporary root. These safeguards depend on a responsive OS. The runner checks lifecycle events, sampled process CPU and memory, database integrity and frame versus audio row counts. Row counts alone cannot establish content fidelity or distinguish two audio inputs. A force kill, interrupted runner or missing exit confirmation requires checking for remaining processes and temporary data under /private/tmp/rr-live-* before retrying. No production rollout follows automatically.

### First display trial

Fixed the runner’s display lookup to import AppKit after two preflight failures. Main display only reached worker readiness. Emergency stop at 18 seconds logged Stopped, but the watchdog had to force exit after five seconds. **Failed shutdown.** Output checks did not run. Audio trials paused for investigation.

### Display retry

The unchanged runner passed on retry. One frame, zero audio chunks, database quick check OK, emergency stop without forced exit. Sampled peak CPU 101.3% of one core and RSS 186224 KiB. The earlier intermittent exit failure remains unresolved.

### Microphone preflight

First microphone launch ended after rule acceptance and before the permission checkpoint. The lab lacked the required RewindMedia sibling. Updated setup to stage that helper, Whisper Tiny and the voice activity model in disposable storage. Audio tests require both models to be cached locally.

### Microphone safety stop

The corrected microphone-only run reached AudioReady, then stopped automatically for sustained system memory pressure. Peak sampled process CPU 14.5%, RSS 252144 KiB. macOS still reported warning level 2 after exit. No forced exit. This verifies a live safety trip, not audio acceptance or the cause of the historical freeze. Playback deferred until system pressure returns to normal.

### Microphone retry after recovery

The runner now waits up to a minute for ten continuous seconds of normal macOS pressure, then checks again before launch. The hold, rejection and simulated watchdog checks passed. The microphone-only retry passed after recovery. One audio chunk, zero frames, database quick check OK, emergency stop and clean exit. Peak sampled CPU 59.7%, RSS 289472 KiB. Playback trials use a short synthetic voice signal once the audio worker is ready.

### Playback preflight

Two one-minute preflight windows ended without ten consecutive seconds of normal memory pressure. Neither launched the playback engine or played the test signal. Playback capture, extended reliability and production acceptance remain pending. No change to safety thresholds.

### Playback retry after recovery

Playback-only passed after normal memory preflight. Synthetic speech ran, audio reached readiness, one audio chunk and zero frames were recorded, and the database quick check passed. Emergency stop completed without forced exit. Peak sampled CPU 32.5%, RSS 314304 KiB. This verifies the storage path and lifecycle. Audio fidelity and the historical freeze remain unverified.

### Display shutdown baseline

Timed repeat with the original engine passed at 22 ms from watchdog request to exit, including 16 ms after the Stopped marker. The runner now reports both intervals. Source review found that the display worker was detached during teardown. Stopped could be logged before the worker returned. This does not identify the cause of the previous forced exit.

### Managed display shutdown revision

Subscribe before launching the display task so an early stop cannot be missed. Wait up to three seconds for the display supervisor to return successfully before logging DisplayStopped and then Stopped. Preserve the independent five-second watchdog. The runner checks marker order and actual exit separately.

| Display trial | Stop to exit (ms) | Stopped to exit (ms) | Frames | Audio chunks |
| --- | ---: | ---: | ---: | ---: |
| 1 | 538 | 17 | 2 | 0 |
| 2 | 528 | 9 | 3 | 0 |
| 3 | 533 | 11 | 3 | 0 |

All three main-display trials passed with normal memory preflight, correct marker order, successful database quick checks and no forced exit. The existing Mac display shutdown routine allows 500 ms for asynchronous stream cleanup. DisplayStopped confirms that the supervisor returned, not an independent OS acknowledgement for every stream. The previous forced exit did not recur on the instrumented baseline or these three trials. Its cause and any connection to the historical freeze remain unconfirmed.

Both engine binaries built. Eleven focused Rust tests, managed recording hold, source mismatch rejection and synthetic watchdog checks passed. No test histories or running lab engines remained. Production installation and extended sessions remain pending.

### Repeated recording cycles

Two additional 18-second main-display cycles passed in fresh histories. Each saved one frame and zero audio chunks. The stop requests completed in 533 and 538 ms with DisplayStopped before Stopped. Peak sampled RSS was 173680 and 174784 KiB. Database quick checks passed.

### Three-minute test mode

Rebuild the separate lab binary as above. Append `--extended` after `--live` for an explicitly authorized single-source test. This mode requests stop after 180 seconds with an independent 193-second engine cutoff. The default 65-second cutoff remains for short runs. The normal pressure gate, heartbeat, resource ceilings and five-second emergency grace period still apply. The runner checks for output at 90 seconds and additional rows by shutdown, as well as source isolation, exit order and database integrity. An idle display may produce few distinct frames. Counts do not prove content fidelity.

The extended lab compiled. The standard hold, source rejection and synthetic watchdog checks passed.

### Repeated microphone cycles

Both 52-second microphone-only runs passed. Each recorded one audio chunk and zero frames, with database quick check OK. Stop to exit took 346 and 482 ms. Peak sampled RSS was 283984 and 335968 KiB. These are separate processes. Their peaks alone do not establish a memory trend.

### Repeated playback cycles

Cycle one passed, one audio chunk and zero frames, exit in 80 ms. Cycle two logged a normal stop and exited in 1313 ms, but the read-only SQLite command returned status 1. Its error text was discarded and the disposable history was removed. Database integrity and output counts for that run are unknown. No claim of corruption or successful validation. Five of the six initial cycles passed all checks.

### Playback validation retries

Added a three-second SQLite busy timeout, a ten-second query deadline and fixed error categories. A disposable fixture verified counts, refused writes and sanitized errors. Both 52-second playback retries passed, one audio chunk and zero frames each. Exit took 302 and 1320 ms. Neither repeated the earlier database error. The original cause remains unknown.

### Extended display result

The 180-second main-display trial passed. Four frames at 90 seconds, seven at exit, zero audio chunks. Database quick check and display shutdown order passed. Exit took 561 ms including 23 ms after Stopped. Peak sampled CPU 54.4%, RSS 203920 KiB.

### Extended microphone result

The 180-second microphone-only trial passed. Two audio chunks at 90 seconds, five at exit, zero frames. Database quick check passed. Exit took 323 ms including 310 ms after Stopped. Peak sampled CPU 88.1%, RSS 350624 KiB.

### Extended playback validation failure

Two audio chunks were visible at 90 seconds. At 180 seconds the engine stopped and exited in 60 ms. Peak sampled CPU 82%, RSS 315952 KiB. The final read-only SQLite check returned “unable to open” despite the successful midpoint read. This trial failed validation. Production remains on hold.

### Read-only SQLite regression

On this Mac the SQLite CLI reproduced the open error on eight of eight healthy synthetic WAL-format databases after clean close with no sidecars. The same CLI read all eight fixtures with both sidecars. This provides a plausible checker failure mechanism. The files from earlier trials were deleted so those particular failures cannot be attributed conclusively.

After verified engine exit only, use immutable read-only access for a private history without WAL, shared memory or rollback journal files. Use normal read-only access otherwise, including all midpoint reads. Compare a second reader’s integrity result and row counts. Run `node screenpipeos/scripts/test-lab-database.mjs`. All eight fully checkpointed and eight pending-WAL fixtures passed with committed rows visible and writes refused.

### Extended playback follow-up and release decision

The diagnostic repeat using the previous checker saw two chunks at midpoint and a clean exit in 204 ms. Only the main database remained. Both normal read-only opens failed, including the CLI retry after one second. This matches the synthetic missing-sidecar failure. Its final counts are unknown.

The next 180-second playback trial using the revised checker passed. Two chunks at midpoint, five at exit, zero frames. Both readers agreed and quick checks passed. Both sidecars were present on this run, so the no-sidecar branch has synthetic coverage. Exit took 126 ms. Peak sampled CPU 93.4%, RSS 322864 KiB.

Across this campaign, seven of eight short cycles and three of five extended sessions passed all checks. Three playback validations failed after process exit. There were no forced exits. Final holds, source rejection and 16 synthetic database trials passed. Test histories and processes were removed. Production stays on hold. Three-minute single-source trials do not establish all-day reliability, content fidelity, combined-source operation or the cause of the historical freeze.

### Fifteen-minute campaign

Full workspace offline beta suite passed on the packaged v3.4.2 candidate including synthetic speech, media, restore, search, UI, watchdog and security checks. The separate lab engine compiled with a new opt-in `--quarter` flag following `--live`. It requests stop after 900 seconds, with a lab-only 913-second cutoff, minute-level resource peaks and an output check at 450 seconds. Existing production restrictions and watchdog limits remain unchanged.

### Recovery checks and display preflight

Elevated memory pressure blocked the first launch. A later Swift display lookup timed out before capture. The next attempt reached display readiness. Ten focused engine safety tests passed.

The macOS wake handler correctly requested new display and audio streams. A following test failed because the callback test left a shared wake flag set. Serialized access to those flags and restored them after the callback. All seven automatic wake/lock tests then passed with one and four test threads. One manual lock/unlock test remains ignored. The audio suite passed 29 checks including repeated simulated default changes, disconnection, fallback and restart limits. These exercise software behavior and do not constitute a physical sleep or HDMI switch.

### Recovery test setup

The standalone synthetic player completed built-in → HDMI → built-in with each output ID checked at playback completion. The default output stayed unchanged. This is an application-level device switch, not a system-default switch.

For the 15-minute playback run, append `--route-tone` after `--quarter` to repeat the player switch after 455 seconds. For the microphone run, `--simulate-wake` invokes the actual engine sleep handler, then its wake handler six seconds later. This exercises database write pause, wake and stream invalidation without suspending the host. The lab skips the hard-coded port 3030 health request to avoid probing unrelated services. Both trials check audio growth at 450, 570 and 900 seconds. Neither mode is enabled in the installed application.

### Fifteen-minute main-display result

Passed. The session grew from 45 frames at 450 seconds to 91 frames at 900 seconds, with zero audio rows. Both SQLite readers agreed and integrity checks passed. DisplayStopped preceded Stopped. Exit took 531 ms including 12 ms after Stopped. Peak sampled CPU 67.2%, RSS 222000 KiB. No forced exit.

### Fifteen-minute microphone and simulated wake result

Failed shutdown. The engine logged LabSleep, LabWake and LabWritesResumed in order. Audio grew from 14 chunks before the simulated sleep to 17 at 570 seconds. After the 900-second stop request there was no Stopped marker. The watchdog forced exit at 5020 ms. Peak sampled CPU 60.4%, RSS 329376 KiB. Final database validation did not run. This differs from the earlier display failure, which occurred after Stopped. No production rollout.

### Audio shutdown follow-up

Removed recording-map guards across asynchronous task waits, including the wake/restart path. Managed audio now reserves a second of the watchdog window by bounding manager shutdown at four seconds. Incomplete shutdown remains a failure and cannot emit Stopped. New lifecycle markers distinguish entry, completion and release of the local manager reference. The watchdog still forces exit after five seconds. The runner checks marker order. All 32 targeted audio tests passed including a blocked task regression, stream teardown and device fallback. These changes address risks found in review. The earlier forced exit has no confirmed cause.

### Revised fifteen-minute microphone trial

Passed on retry with simulated sleep and wake. Audio chunks grew from 14 at 450 seconds to 17 at 570 seconds and 28 at exit. Zero frames. All three wake markers and the audio teardown markers were in order. Exit took 97 ms including 69 ms after Stopped. Peak sampled CPU 128.4%, RSS 363424 KiB. Both readers verified the fully closed database without WAL or shared memory sidecars. This supplies live coverage for the previously synthetic-only clean-close path. This retry does not explain the earlier forced exit or prove physical sleep recovery.

### Fifteen-minute playback and physical output route

Passed. The test player's built-in → HDMI → built-in route was verified during live playback capture. The macOS default remained unchanged. Audio chunks grew from 14 at 450 seconds to 18 at 570 seconds and 29 at exit. Zero frames. Both database readers passed without sidecars. Audio shutdown checkpoints were in order. Exit took 261 ms including 240 ms after Stopped. Peak sampled CPU 93.5%, RSS 288896 KiB. This checks continued chunk creation across the player transition. It does not prove the signal content, a default-device change or microphone hot-plug.

### Campaign close and physical wake gate

The full offline beta passed again on a disposable, ad hoc signed copy of the workspace bundle with the rebuilt standard engine after audio changes. No production files were replaced. The lab-only physical wake option compiled. Recording hold, rule rejection and 16 SQLite regressions passed. No lab process or disposable history remained.

Actual system suspension and unlock have not been verified. For an attended trial use `node screenpipeos/scripts/test-lab.mjs mic --live --extended --manual-wake`. Wait for the readiness message at 90 seconds, sleep the Mac briefly, wake and unlock it promptly. This mode checks macOS will-sleep and did-wake notifications, resumed writes and new audio after recovery. It does not initiate power changes, schedule wake or accept simulated callbacks as physical recovery.

Keep production on hold. Earlier microphone forced exit remains unexplained. The successful playback test switched the test player's hardware output without changing the macOS default. System-default switching and physical sleep are distinct from the tests completed.

### Attended test preflight

The first physical wake trial was deferred before recording because of sustained macOS memory warnings. Confirmed built-in and HDMI outputs are available. Prepared a new opt-in `playback --live --extended --system-output` test. It waits for recording readiness and midpoint data before briefly switching the Mac default output, verifies the requested device, restores the original output and checks that input stayed unchanged. The default route is not switched by the normal playback test.

### System-wide audio hardware result

The standalone CoreAudio trial switched the Mac default output from built-in speakers to an active HDMI device, verified the HDMI route after five seconds, then restored the original device. The original input and output were verified afterward. This trial did not record. A five-minute wait for normal memory pressure expired before recorder launch. Live continuity is a separate check.

### Physical sleep trial with recording off

The first observation period expired before the sleep command ran. On retry macOS accepted the sleep request, but its power log measured zero seconds asleep and an immediate wake due to HID activity. The engine monitor did not confirm the expected power notifications. This is not a recovery pass. No production deployment.

### Observer lifetime regression

A new non-capturing integration test reproduced a real defect before requesting sleep. The notification thread reported ObserverReady then ObserverExited before the four-second readiness check. No observers remained on that thread. A dormant Core Foundation source now keeps the run loop alive without polling. The revised observer stayed active for the full 12-second check. This is a registration result only.

Run `REWIND_LAB_SOURCE=monitor REWIND_OBSERVER_CHECK_ONLY=1 cargo +1.93.1 test --offline --locked -p screenpipe-engine --no-default-features --features metal,redact-onnx-cpu,rewind-lab --test attended_wake -- --ignored --nocapture` on macOS for the lifetime check. Omit REWIND_OBSERVER_CHECK_ONLY for an attended physical test. The test waits for real notifications, resumed writes, unlocked state and both stream invalidation flags. It never initiates sleep or opens capture devices.

### Physical wake retest and current hold

The second attended sleep command was accepted. The display turned off and on. The kernel reported a 30-second sleep acknowledgement timeout for the test monitor. Only the observer registration marker appeared. The expected MacSleep, MacWake and write-resume sequence was absent. This is a failed physical recovery test. It does not establish the cause of the historical freeze.

Limited the observer lifetime experiment to the non-recording test monitor. Replaced its standard Rust test harness with an explicit main-thread Core Foundation loop and a main-queue responsiveness check. The revised monitor passed the 12-second registration and dispatch preflight. The seven automatic sleep monitor tests passed. The manual screen-lock test was excluded. No further sleep request was issued after the timeout. The lifetime-only command above remains valid. Physical retest with the revised probe remains pending.

A later attempt to check live playback across the system-wide route change was deferred before capture by elevated system memory pressure. The standalone hardware switch passed. Recording continuity and physical recovery remain unverified. Keep production on hold.

### Attended retest with revised monitor

The non-recording observer passed registration and the system sleep command triggered the expected MacSleep, MacWake and LabWritesResumed events. The unlocked state and both stream reset requests were confirmed. No 30-second acknowledgement timeout was observed. The power log showed the display off and on one second apart with no matching sustained system sleep entry. Treat this as a notification-path pass only. No continuous capture across suspended hardware is established.

The playback trial initially stopped before recording when the cached audio model was missing. The exact pinned Whisper Tiny revision was restored and verified against the project SHA-256 before retry.

### Live default-output switch passed

Playback-only recording ran for 180 seconds. Two audio chunks were present at 90 seconds. The helper verified the macOS default output switched to HDMI for five seconds and restored the original built-in output with the input unchanged. At exit both SQLite readers agreed on five chunks and zero frames, with integrity checks OK. All cleanup markers were in order. Exit took 100 ms, including 78 ms after Stopped. Sampled peak CPU 81.1%, RSS 248256 KiB. This establishes continued chunk creation after the transition. It does not measure sample-level gaps or signal fidelity.

### Physical sleep confirmed on second attempt

The system power log recorded one second in sleep followed by HID-triggered wake. The revised non-recording monitor confirmed registration, MacSleep, MacWake, resumed writes, unlocked state and both stream reset requests. The earlier monitor acknowledgement timeout did not recur. The timed wait alone could not distinguish suspension, so the duration comes from the power log. This is a short physical cycle in the standalone probe. Sustained sleep, capture continuity after real suspension and packaged app behavior remain open. No production deployment.

### Extended physical sleep and wake passed in the standalone monitor

Earlier immediate wakes coincided with HID activity. WindowServer logged the internal keyboard or trackpad at the one-second wake and a keyboard event during a subsequent aborted sleep attempt. Input during the sleep transition is the best-supported explanation. The records cannot establish a particular gesture or prove that unlocking caused every wake.

After a 20-second hands-off interval, the Mac logged 315 seconds of uninterrupted sleep. A background wake labeled voice_trigger lasted about ten seconds before another nine seconds of maintenance sleep. The full wake was attributed to Bluetooth user activity. The monitor confirmed MacSleep, MacWake, resumed writes, unlocked state and both audio and display reset requests. No monitor acknowledgement timeout appeared in the kernel power records for this cycle. The earlier 30-second timeout did not recur.

This was the non-recording observer. No media or production history was accessed by the test. Keep production on hold pending packaged integration and a separate attended recording continuity check.

### Integrated microphone wake preparation

Built a disposable macOS bundle for attended microphone-only testing. The native LocalEngine controller uses its bundled Node controller, watchdog, signed media helper, rules library and lab engine. A test entry point substitutes for the interactive window. The main thread services macOS events while the engine works on a separate thread. The installed app, its recording hold and production history are untouched.

The normal engine hold, lab source rejection, 16 SQLite fixture checks and disposable bundle signature verification passed. Memory pressure blocked the first live launch before device access.

### First integrated trial

The disposable app started a single managed microphone session. Its native controller checked the same engine PID before stopping it via the bundled watchdog. Two chunks before sleep, three at the first resumed-write check and four at exit. No frames. Both independent database readers agreed, and shutdown completed in 291 ms with all audio markers in order. MacSleep to MacWake was about 2.5 seconds. This was a short notification cycle, not an extended sleep result.

For attended testing, build the lab as above. Compile the native probe from the workspace root with `swiftc -parse-as-library -D HISTORY_PROBE -D INTEGRATED_WAKE_TEST -target arm64-apple-macosx14.0 -module-cache-path screenpipeos/native/.build/ModuleCache screenpipeos/native/Sources/*.swift screenpipeos/native/VerifyIntegratedWake.swift -o screenpipeos/native/.build/VerifyIntegratedWake`. With the matching workspace app available run `node screenpipeos/scripts/test-lab.mjs mic --live --extended --integrated-wake`. Wait for readiness before initiating physical sleep. This is a test-only native entry point in a temporary signed bundle. It does not drive the interactive window or alter installed recording controls.

### Long sleep exposed a runner deadline defect

The next integrated trial saved two chunks, entered physical sleep, and encountered a background wake about eleven minutes later. The JS test deadline counted suspended time and requested stop before full wake. The runner then reported exit unverified. The watchdog independently confirmed exit, and a read-only database check found two audio chunks, zero frames and integrity OK. Temporary data was removed. There was no opportunity to validate post-wake recovery, so the trial failed continuity.

The integrated runner now samples CLOCK_UPTIME_RAW from the resident native controller, excluding hardware sleep. The emergency timer starts when stop is requested. The independent lab cutoff and watchdog remain in place. The native build and `node screenpipeos/scripts/test-awake-clock.mjs` passed, including stale and regressing sample checks.

### Corrected clock, short notification cycle

The integrated controller verified the same engine at shutdown. Two microphone chunks were present before sleep, three at resumed writes and four at exit. Both database readers agreed on four chunks and zero frames. The process exited in 647 ms. The power log showed simultaneous trackpad activity and display reactivation, with no sustained sleep interval. This is a callback recovery pass only. The integrated runner now requires at least 90 seconds of estimated suspension based on wall time minus fresh native awake-time samples. Cross-check with the power log before accepting a physical test. The clock regression includes a simulated two-minute suspension.

### Awake recording checks · v3.4.2 · Build 9BB3598C.041

Added `--live --awake` to the isolated native runner for screen, mic and playback, one source per run. The signed test copy binds its controller to one temporary home and source. Reject sleep events. Keep production on hold. First display run reached DisplayStopped and Stopped, then required watchdog termination 5,009 ms after the stop request. This is a shutdown failure. It does not establish the cause of a Mac freeze.

### Recording Lab · v3.4.2 · Build 9BB3598C.041

The 52-second microphone and playback runs each wrote one audio chunk and zero frames. Exit took 166 ms and 110 ms respectively. Playback used a generated spoken phrase. These are write checks, not content or transcription accuracy checks. The 18-second screen retry wrote one frame and no audio and exited in 618 ms. Both database readers agreed on all three successful runs. Display shutdown remains intermittent.

After building the workspace beta and the lab engine above, run `screenpipeos/scripts/build-recording-lab.sh <build-id>`. Leave Recording Lab in the workspace dist directory. Choose one source and press Start recording. Stop closes the control pipe. Early stops may produce incomplete results. The runner removes the private history after verified exit. No continuous recording, installation, or sleep test.

### Awake manual stop and offline beta

Closed the same pipe used by the Stop button after 12.5 seconds of native uptime. Both status signals arrived. Exit took 581 ms. One frame, no audio, both readers agreed. Closing the pipe before setup also cancelled before capture. The launcher was compiled and signature-checked, without foreground UI automation. The full workspace verify-beta.sh suite passed including synthetic speech, search, restore, watchdog and overload checks, offscreen native Hybrid and headless replay. The awake checks do not qualify suspended recording or simultaneous sources.

### Offline shutdown acceptance hardening

The watchdog records ErrorExit for a nonzero return and SignalExit for termination by signal, before the final Exited marker. Future live checks reject both even when Stopped was present. The disposable signed copy includes the updated watchdog. No signal names, numeric codes or payloads are logged. Synthetic normal, nonzero, interrupted and forced shutdown tests passed, as did overload and privacy checks. Both held and invalid-rule engines returned the expected error before permissions or workers started. This change improves detection. The intermittent delay still needs investigation.

### Local combined Dev · v3.4.2 · Build 9BB37778.042

An explicitly enabled macOS Dev build accepts an all-display plan with both microphone and whole-Mac playback, the standard model and supervision. The standard distribution retains its hold. Compile the engine, package and install with the same REWINDREDO_LOCAL_DEV=1 opt-in for Dev only. Rebuild without it for the held edition. The installer checks signing continuity. The local session used a separately staged and signed app. Subsequent source changes tighten the build flag and model picker. Packaging scripts passed syntax checks, with full rebuild regression pending.

Combined recording wrote searchable frames across multiple displays and separate input and output audio. Sustained system memory pressure triggered a protective stop. A shutdown timeout was also observed during pressure recovery. After pressure normalized, a manual restart produced new search matches and both audio directions. This confirms initial writes only. Long combined sessions, pressure teardown and physical suspension remain open. No incident attribution.

### Offline pressure and shutdown notices

The status reader now reports the earliest recognized fault in the latest session and a separate cleanup timeout when present. Synthetic pressure followed by shutdown timeout passed both within a file and across rotation. Duplicate timeout, session reset, privacy, watchdog and restart checks passed. This is a reporting change only. The installed Dev session was left alone.

### Bounded shutdown fixtures

Three offline watchdog runs passed. A synthetic child exited normally after a simulated pressure stop. A second child continued sending heartbeats during stuck cleanup and was terminated after the shortened 500 ms grace period. A second stop request preserved the first reason. Notice and restart suites also passed. These fixtures exercise the supervisor only. They do not simulate macOS memory load, validate hardware release or resolve the engine timeout.

### Offline managed audio shutdown budget

The queue drain could wait five seconds after device cleanup, beyond the four-second managed shutdown limit. Managed draining now counts device cleanup against a 3.5-second deadline, reserving up to half a second for remaining cleanup. Pending chunks after cleanup return an error. Ordinary restart retains its five-second drain window. All 11 audio manager tests passed, including three synthetic deadline cases. Watchdog and safety notice tests passed. This identifies a timeout risk. It does not establish the cause of a specific stop or guarantee persistence of the final in-flight chunk. Device teardown and final media checks require attended validation. Installed app unchanged.

### Offline final audio write accounting

A consumer could dequeue the last chunk before the shutdown check and still be writing it. The managed consumer now tracks that interval until file and database registration complete. It yields while idle, and shutdown checks both queued and active writes within its existing budget. A cancelled or unsuccessful write prevents a clean result. The status reader distinguishes cleanup errors from actual timeouts.

All 13 audio manager tests, both private journal tests and the offline watchdog and notice suites passed. The engine entry point was syntax checked. Full engine integration, media recovery and attended device release remain unverified. No installed changes.

### Offline interrupted journal updates

Audio intent publication now creates an exclusive temporary file, retries occupied slots within a fixed limit and refuses records above the reader's size limit. The writer and recovery scan reject linked data or journal directories. A blocked scan records an error while allowing independent expiry work to proceed.

Three isolated Rust fixtures passed using the journal helper and intent serialization code with cached dependencies. They cover abandoned partial files, previous record preservation, writer lease release, oversized updates and linked paths. The integration modules passed syntax checks. Elevated system memory pressure deferred the full engine build and database recovery suite. No installed changes.

### Engine and recovery follow-up

After system pressure normalized, the offline engine library passed all ten audio ring tests, including active leases, abandoned writes, deletion conflicts, restart recovery and expiry. The held workspace engine compiled and its isolated refusal test exited before any capture markers. No live capture, installation or device changes.

### Two-source shutdown and persistence fixtures

Managed shutdown now evaluates queue state, in-flight writes and prior failures under the same accounting lock. The drain loop and tests use the same polling decision. Two synthetic inputs produced distinct SQLite registrations in a disposable store. Replaying either intent preserved its ID. Simulated deadline expiry with queued, in-flight or cancelled work never reported a clean finish.

All 15 audio manager tests passed along with the offline watchdog and safety notice checks. The fixture uses placeholder bytes and simulated elapsed time. It does not exercise an encoder, real devices or physical suspension. The installed app was unchanged.

### Native AAC recovery after interrupted registration

All 11 audio ring fixtures passed on macOS. The new case also passed twice independently. The native helper encoded generated 440 Hz and 880 Hz signals. Recovery skipped both while writer leases were held, then registered each once after simulated cancellation before SQLite insertion. A second pass recovered nothing. Decoding the registered files confirmed duration bounds, finite samples and the correct tone for each source. No audio hardware, playback or installed app changes were involved.

With the workspace RewindMedia helper built, run `cargo +1.93.1 test --offline --locked -j 1 -p screenpipe-engine --lib audio_ring::tests::encoded_pair_survives_interrupted_registration --no-default-features --features metal,redact-onnx-cpu,rewind-lab -- --ignored --exact`.

### Missing and incomplete audio recovery

New ready registrations now require a nonempty regular file. An absent or empty file leaves the journal available for retry without inserting a pending transcription. A synthetic file restored at the expected path registered once and cleared the recovery issue. An incomplete encode with an unfinished intent retained its partial data and was marked failed. Existing registrations and deletion tombstones take precedence over the file check.

All 13 offline audio ring tests passed, including native AAC recovery, replaced symlink protection and the two new cases. The metadata check does not verify decodability or detect every nonempty corrupt file. No installed changes.

### Protect replaced media during recovery

New ready journals retain file identity metadata from encoding. A mismatch blocks a new registration and preserves the journal for retry. Delayed deletion uses the original identity. Legacy journals remain readable and rely on the original database deletion job instead of authorizing deletion of whatever now occupies a path.

All 15 offline audio ring tests passed. Cases covered a same-size replacement, restoration of the original file, delayed deletion with both journal formats and a generated AAC file truncated to nonempty invalid data. This metadata check cannot detect every change that preserves file identity, size and modification time. Older builds may reject journals containing the new field. No installed changes.

### Offline history relocation with audio recovery work

The relocation helper now refuses a copied history with unfinished journal entries, redirected journal folders, pending deletion jobs or hard-linked media. It updates original audio lookup paths during the same transaction as media paths, preserving the empty live paths of expired rows. File identity metadata is left unchanged.

The disposable restore suite passed using the workspace browse-only bundle. It covered legacy databases without journal tables, missing and redirected files, blocked recovery work, unchanged originals, backup creation, search and decoded frames with the original offline. No installed changes or live capture. Verified identity updates for independent copies remain open.

### Verified identities for relocated audio

Relocation now checks the available original against the recorded Unix file metadata, compares bytes in bounded blocks and rechecks open files and paths before updating the copy in the database transaction. Missing originals keep their old identity so an offline restore can proceed without granting fresh deletion authority. Legacy rows without recorded identities remain unchanged.

The disposable restore suite passed with an identical copy, a same-size content mismatch, an identical replacement of the original, and an unavailable original. It also verified expired paths, backup creation, search and media retrieval with the source offline. Both mismatch cases stopped before modifying the database. No personal history or installed software was changed.

### Post-restore expiry and deletion

An expiry or merge could use the current file at a reused path to authorize its own removal. Existing files now require the recorded identity to match. All 17 offline audio ring cases passed. Synthetic copies with stale identities survived expiry, merge and explicit deletion cleanup. After a simulated verified identity update, expiry removed the copy and preserved the original and transcript.

The proxy fixture had expected a general retention endpoint that the local edition excludes. The revised check confirms HTTP 404 and exercises conflicting saved settings through a disposable stopped store. The buffer now refuses a conflicting saved policy even when its cleanup task is inactive. No general deletion route was enabled. The held engine build, startup refusal, web access-control suite and disposable engine/proxy checks passed. Installed Dev unchanged.

### Legacy audio cleanup warning

The history status response now exposes a boolean for blocked audio cleanup or recovery. Native Health and web history show a fixed warning that files can remain on disk after deletion or expiry. The new field carries no stored diagnostic text or paths.

All 18 offline audio ring tests passed. A synthetic legacy row without file identity retained its media across expiry, merge, retry delay and explicit record deletion. The headless web workflow verified the notice. Native sources compiled and the Swift rules and privacy checks passed. Native visual acceptance and the installed app remain separate.

### Cleanup warning through the held engine and web UI

Built the held engine and confirmed recording refusal. The disposable browse-only test at 390 px used the real local proxy and normal status polling. A missing synthetic audio file produced one blocked journal and a visible warning. Restoring the fixture cleared both without reloading or enabling the audio buffer. The status response and warning omitted the fixture filename. The web status region now avoids rewriting unchanged text on each poll.

Run `node screenpipeos/web/tests/audio-loop.mjs --check-warning` with the held workspace engine and standalone headless shell. The policy restart checks, synthetic replay workflow and web security tests also passed. Native visual and assistive technology verification remain open. No installed changes.

### Native cleanup warning presentation

The Health view now groups a warning symbol, heading and guidance in one accessibility element. The wording explains why audio may remain after expiry or deletion. The symbol is decorative and the warning does not rely on color alone.

Swift verification decoded synthetic engine responses and rendered the production warning component offscreen at 320 and 620 points in light and dark modes. The narrower layout expanded vertically. Cleared, legacy and offline states left no warning space. The offline rules and privacy checks passed. This checks component layout and visibility, not actual VoiceOver output or full-window interaction. No installed changes.

### Held workspace regression · v3.4.2 · Build 9BB37974.043

Rebuilt the standard engine offline and verified refusal before capture worker startup. Built the workspace Mac bundle and ran verify-beta.sh successfully with 58 PASS lines. Added checks for the bundle version, bundled guide and web footer alongside engine status and event format checks. Disposable fixtures covered OCR, searchable media recovery, search highlights, playback, restore, overload and controller recovery.

No installed software changed. Offline results do not establish live multi-display continuity, physical sleep recovery or independent Mac acceptance. General distribution remains on hold.

### Capture on demand planning · offline fixtures

The standalone Swift planner test passed and now runs in verify-beta.sh. Synthetic metadata covered three displays, mirroring, multiple windows and owners, exclusions, protected or obscured windows, missing and duplicate targets, changed focus and one-shot policy gates. The full native history probe target passed type checking. The full beta suite was not repeated for this planning change.

The planner accepts preclassified metadata only. No command is exposed and no pixels or audio are acquired. The standard distribution hold remains in place.

### Manual snapshot revalidation · synthetic inventory

Both Swift fixture groups and the full native probe type check passed. The planner now rechecks policy and focus and rejects unknown or changed target lifetimes. Newly connected displays and newly eligible windows cannot expand an existing selection. Fixtures covered unplugging, protection changes, duplicate focus matches, pause and repeated checks.

Lifetime tokens are simulated. The live inventory provider and save path remain pending. No hardware tests, installed changes or distribution changes.

### Manual snapshot scope · offline metadata

All three standalone Swift fixture groups passed with the existing CapturePlan rules. Tests exercised selected displays, application restrictions, blocked owners, spanning windows, missing and ambiguous window metadata, audio-only plans and preservation of previous skips. The native history probe passed type checking and the beta script passed shell syntax validation.

This adapter accepts synthetic metadata. It does not establish live inventory continuity or enable snapshot capture. The full beta suite was not repeated.

### Manual snapshot inventory continuity · offline fixtures

Four Swift fixture groups passed and the native probe passed type checking. Reordering retained target continuity. Disappearance, conflicting window owners, replacement under a reused ID and incomplete scans invalidated prior selections. Missing lifetime evidence prevented selection.

The fixtures supply independent lifetime evidence. Live identity detection remains unverified. No installed app changes, hardware tests or full suite rerun.

### Single-use snapshot commands · offline fixtures

Five Swift fixture groups and native probe type checking passed. Each command now checks two consecutive synthetic inventories against current policy and saved scope. Tests rejected replay, skipped scans, missing display metadata, pause, replacement identities and attempts to reuse a failed command.

Only metadata decisions were tested. No pixels were saved, no hardware was accessed and the full beta suite was not repeated.

### Grouped snapshot receipts · synthetic writes

Six standalone Swift fixture groups passed. A simulated three-display command skipped a mirror, recorded one write failure and confirmed one save under a shared group ID. Other fixtures verified all-failed and all-skipped counts, distinct groups and replay refusal.

The writer was a test closure. No media was saved or read. Native app builds, full regression and live acceptance were deferred.

### Snapshot cancellation and OCR submission · synthetic fixtures

Seven standalone Swift fixture groups passed. Cancellation before the first write or between displays prevented subsequent writes. Only confirmed saves reached the simulated OCR queue after writing. Refused jobs remained pending in the receipt without changing save counts.

No live capture, persistence or real OCR was exercised. The full suite was deferred.

### Snapshot OCR retry budget · synthetic fixtures

Eight standalone Swift fixture groups passed. Two caller-triggered retry rounds retain only refused jobs. Tests covered duplicate jobs, distinct groups sharing a target, copied receipts, reentrant callbacks, partial acceptance and exhaustion. Exhausted jobs remain visible in memory.

No background scheduler or durable job store was enabled. The full beta suite and live acceptance remain separate.

### Snapshot receipt text extraction status · offline fixtures

Nine standalone Swift fixture groups passed. Receipts preserve saved, skipped and failed counts while distinguishing queue acceptance, pending submissions, active retries and retry exhaustion. Tests verified partial acceptance, singular and plural counts, and omission of queue status when nothing was saved.

Queue acceptance does not confirm searchable text. Native UI integration and full regression remain pending.

### Snapshot issue explanations · offline fixtures

Ten standalone Swift fixture groups passed. Per-target explanations preserve the original selection order through display removal, reordering and partial saves. Tests verified separate wording for skips and failed writes with no app names, titles, identifiers or paths in the messages.

This covers receipt formatting only. No live capture, installed changes or full regression.

### Screen memory budget · offline ownership experiment

Three standalone Rust tests passed in screenpipeos/scripts/frame-budget.rs. Synthetic readers shared pixels, retained buffers survived 10,000 refused updates without additional conversion, and a released allocation was reused. A policy change invalidated the latest lookup and marked existing references stale. A real consumer must check the epoch before use.

Two RGBA buffers each for three displays require about 190 MiB at 3840 × 2160 or 47 MiB at 1920 × 1080. These are calculated pixel payloads only. No process memory savings, OCR accuracy or live capture behavior were measured. The installed capture path is unchanged.

### Monitor payload accounting · offline fixtures

Added aggregate delivery count, cumulative image bytes and largest delivery to the health pipeline in source. The counters retain no pixels or target identifiers. Two tests passed standalone and through the screen metrics module with cached dependencies, covering 300 concurrent synthetic deliveries across three resolutions, consistent reads and saturation.

These counters measure image traffic through the monitor helper, including repeated visual checks. They do not measure memory retained by the process, native buffers, isolated window capture or saved frame counts. Integrated engine build and live measurements remain pending.

### Concurrent monitor image accounting · offline fixtures

Added current and peak logical image bytes to the health pipeline for event-driven monitor processing and visual comparisons. Scoped guards release the count on normal return, error or cancellation. Four screen metrics tests passed, including overlapping images released out of order and dropping a suspended future. The two engine files passed Rust syntax checks.

The gauge excludes native surfaces, isolated windows, downstream copies and OCR scratch buffers. It does not measure process footprint or establish memory savings. Integrated compilation and live profiling remain pending.

### Engine process footprint · offline sampler

The health response now exposes optional current physical footprint and lifetime peak for the engine process on macOS. The sampler reads its own process only. Missing data is omitted. The system pressure watchdog remains independent.

Two standalone Rust tests passed using cached dependencies. They checked missing and inconsistent values and sampled the disposable test process. The health route passed Rust syntax parsing. The integrated build and engine baseline remain pending. Process footprint overlaps with frame accounting and cannot be summed with it.

### Native memory health · offline responses

Native Health now shows engine footprint separately from logical screen image bytes. The standalone Swift fixture passed for older responses, audio-only operation, separate current and peak measurements, inconsistent peaks and exclusion of cumulative traffic. Added it to the offline beta script. Updated native sources passed syntax parsing.

The full app build, rendered panel and integrated engine baseline remain unverified. No live recording or installed changes.

### Frame comparison ownership and engine integration

The comparison step now borrows the current image for histogram and SSIM calculations. This removes one temporary pixel copy on the non-hash comparison path while preserving the previous-frame history. All 13 standalone comparison tests passed with cached dependencies, including subtle changes, ultrawide frames, hash behavior and reset.

The integrated workspace engine built offline with one job and passed the recording hold test. This verifies compilation of the process footprint and frame accounting changes. Process memory savings, browse-only baseline, native bundle and live acceptance remain unverified.

### Disposable engine footprint baseline

Two runs of verify-browse-memory.py used separate empty stores and confirmed disabled screen and audio sources. The engine measured 26.8 MiB in one run and 26.6 MiB in the other. Within each run the starting, final and lifetime peak readings matched to one decimal after 20 empty history searches. Both processes exited cleanly.

This short baseline excludes the native UI, populated history, recording, transcription and OCR. It cannot establish long-term stability, capture memory cost or savings from avoiding frame copies.

### Changed-frame allocation regression

Compared the same synthetic 1920 × 1080 RGBA change with d700e64c9 and the optimized implementation. On the comparison thread, allocations matching the reduced image size of 518,400 bytes fell from two to one. With downscaling disabled, allocations matching 8,294,400 bytes also fell from two to one. All 14 current tests passed using cached dependencies.

The test allocator is isolated to the frame_allocations test binary. It measures allocation requests of a specific size on the calling thread, not total memory, resident savings or live capture performance.

### Manual snapshot control preferences · offline fixtures

Eleven standalone Swift fixture groups passed. All three commands support independent shortcut assignments and button visibility in the settings model. Tests covered disabled defaults, case normalization, conflicting bindings, preservation of prior assignments, removal and validation when decoding saved preferences.

No shortcuts were registered, settings written to the installed app or capture commands activated. Global conflict detection and the live UI remain pending.

### Populated browse memory and simulated shortcut registration

Two isolated runs each completed 20 empty searches and 20 populated searches covering 1,000 distinct synthetic text records across three display labels. Engine process peaks were 27.0 and 26.8 MiB. Both engines exited cleanly with capture disabled. These short runs do not measure a media library, live recording or OCR.

Twelve standalone Swift fixture groups passed, including failed registration rollback, routing after swapping keys and release on clearing controls. No global keys were registered.

### Shortcut dispatch and teardown · offline fixtures

Thirteen standalone Swift fixture groups passed. A simulated shortcut press resolves once and expires across reconfiguration, including failed registration. Tests covered key repeat, replay, swaps, nested updates during registration and release, repeated close, and delayed delivery after teardown.

No global shortcuts were registered or capture commands activated. Focus metadata integration and live acceptance remain pending.

### Queued snapshot focus · offline fixtures

Fourteen standalone Swift fixture groups passed. Queued shortcuts now carry a single-use attempt built from the original inventory. Simulated dispatch refused a different focused window, skipped a reused identifier and rejected a press during pause. Reassigned keys selected only the intended targets.

This exercised synthetic metadata only. No global keys, recording or installed controls changed.

### Search pagination precision · integrated failure and isolated repair

Two disposable runs of the previous held engine failed the last page count. One diagnostic run returned only 4,996 distinct IDs across the first 5,000 rows. Default JSON decoding shifted 39 of 1,667 synthetic SQLite Julian-day values. This can bypass the ID tie breaker when several screens share a timestamp.

Enabled serde_json float_roundtrip for the database crate. The isolated cursor test failed with the old configuration and passed with exact decoding. A standalone traversal reproduced 5,005 descending results before the change and verified exactly 5,001 ordered results in each direction afterward. The expanded browse fixture also inserts a new result between pages and checks it on a fresh search.

The integrated rerun requires a rebuilt workspace engine and remains pending. No installed history was accessed or modified.

### Integrated pagination repair and offline button dispatch

The held engine rebuilt offline and passed the recording hold. Two independent disposable browse-only stores each returned all 5,001 matching IDs in the expected order across 51 pages in each direction, including tied timestamps. Inserts after page one remained outside the active traversal and appeared in fresh searches. Process peaks were 32.7 and 32.0 MiB. Both engines exited cleanly. These measurements exclude live recording.

Fifteen Swift fixture groups passed. Button dispatch used pre-click inventory, refused hidden buttons, respected changes to visibility and rejected redirected focus. No installed application or live settings changed.

### Control exclusions and full held workspace regression

All 16 standalone snapshot fixture groups passed. Synthetic inventory checks refused unknown control visibility, invalid IDs, incomplete display exclusions and direct control-window selection. An explicitly verified complete filter allowed the display.

The recording-disabled workspace Mac bundle rebuilt successfully. The full offline beta suite exited successfully with 75 PASS lines, including the native memory health and snapshot fixtures. The tests do not prove actual OS-level pixel exclusion. Live capture, physical recovery, independent Mac acceptance and general distribution remain separate. No installed app changed.

### Filter evidence freshness · offline snapshot checks

Seventeen standalone Swift fixture groups and native probe type checking passed. Missing evidence, a different display, a previous scan and a changed filter revision all prevented the synthetic writer and OCR callback from running. The focused window path also refused stale inventory.

The filter evidence is synthetic. Hardware exclusion behavior and changes between individual writes still require verification. No installed changes.

### Multi-display snapshot revalidation · offline fixtures

Eighteen standalone Swift fixture groups passed. After the first simulated write, a missing or repeated scan, newly visible controls without filter coverage, and a pause each prevented the second write. The first confirmed save remained in the receipt and was the only OCR submission. Existing mixed-result tests also passed with fresh inventories.

Synthetic metadata only. No live capture, installed changes or full suite rerun.

### Three-display snapshot decisions · offline fixtures

Twenty standalone Swift fixture groups and native probe type checking passed. Three eligible simulated displays included a negative origin and portrait orientation. A failed or excluded middle display preserved the first and third saves. Cancellation during refresh prevented the remaining writes. Only successful targets reached simulated OCR under one group identifier.

Malformed display bounds and invalid window geometry during exclusion checks now prevent selection. This test used metadata only. No live pixels, installed changes or full suite rerun.

### Bounded manual snapshot scratch buffer · offline fixtures

Twenty-one standalone Swift fixture groups passed. A synthetic three-display writer used a single nonblocking RGBA allocation at a time. Tests exercised zero initialization, nested writer refusal, release after a failed save and OCR submission only for confirmed saves. Dimension arithmetic accepted 3840 × 2160 and the exact 32 MiB boundary and rejected overflow, invalid sizes and oversized requests before allocation.

The cap applies to the manual scratch helper only. Native capture surfaces, encoding and process footprint are separate. No live frames were read and the installed recorder was unchanged.

### Proportional snapshot sizing · offline fixtures

Twenty-two Swift fixture groups and native probe type checking passed. Fitted dimensions retained native 4K and exact-budget sizes, respected orientation and bounded larger inputs including 8K. Tests checked rounding, invalid dimensions and the largest available long edge. A synthetic writer received fitted dimensions and a matching packed RGBA buffer.

Large inputs were tested arithmetically. No live display capture, OCR accuracy measurement or installed changes. The 32 MiB cap covers the manual scratch allocation only.

### Fitted snapshot search highlights · synthetic text

Two standalone runs found the target word on all four lines at each of three scales using the native Vision search highlighter. The fixture used black Helvetica text at sizes 14, 18, 24 and 32 on white. Fitted widths were 3840 for 3840 × 2160 and 3862 for both 5120 × 2880 and 7680 × 4320. The check now runs in the beta script, which passed shell syntax validation.

Small image crops model scaling only. Results do not establish whole-screen OCR recall, indexing, memory use or performance on live displays. The full suite was not repeated.

### Snapshot OCR contrast · synthetic crops

All 48 expected line matches passed in two standalone runs covering four font sizes, three fitted scales and four light or dark palettes. The second run also checked raster polarity and contrast and confirmed no match for an unrelated word. This measures the native search highlighter on uncompressed crops only. No live frames, installed changes or full suite rerun.

### JPEG readability · synthetic crops

Two standalone runs each verified 48 original line matches and 96 matches after in-memory ImageIO JPEG encoding and decoding at 0.80 and 0.60. All three unrelated-word controls remained clear. The test also checks the encoded type and decoded dimensions.

These results apply to the native Vision highlighter on small synthetic crops. ImageIO quality settings are not equivalent to those of the Rust snapshot writer. No live capture, installed changes or full suite rerun.

### Rust snapshot writer readability · four reproducible misses

The optional writer probe uses the actual SnapshotWriter on already fitted synthetic crops in disposable storage. Run the compiled VerifySnapshotOCR executable with the snapshot_ocr_fixture example binary as its first argument. Without arguments it retains the ImageIO regression check.

Three full Rust matrices each returned a failing exit status with 236 of 240 line matches. The original, quality 92 and quality 80 each matched 48 of 48. Quality 85 missed size 18 on muted dark. Quality 60 missed size 14 on dark, muted light and muted dark. All misses occurred at the fitted 8K scale. Unrelated-word controls stayed clear. ImageIO separately passed 144 of 144.

These are native search highlight checks on synthetic crops, not live indexing results. Quality numbers are not interchangeable across encoders. No installed settings or recording behavior changed.

### Bounded search highlight retry · partial recovery

The native highlighter now tries one additional accurate Vision pass for small images up to 262,144 pixels and 1,024 pixels per side. It enlarges a grayscale copy twofold, retains original matches and adds nonoverlapping matches. Language correction remains off. Larger images retain the original path.

Two runs of the selected approach matched 239 of 240 synthetic Rust writer lines, up from 236. The probe still fails for muted dark size 14 at fitted 8K scale and quality 60. The ImageIO check passed all 144 lines and unrelated-word controls remained clear. The limit covers the retry raster, not Vision working memory. These tests do not demonstrate improved whole-screen indexing. No installed changes.

### OCR contrast alternatives and similar-word controls

Kept the existing bounded grayscale pass. Contrast stretching and fractional scaling each left one miss. Thresholding missed three lines and local sharpening missed two. These alternatives were reverted.

Expanded negative checks to Harbor, Glider and Glazier at original and reduced sizes. ImageIO passed 144 target lines with zero false highlights in 18 negative crops. The Rust writer probe still fails with 239 of 240 lines and zero false highlights in 30 negative crops. The remaining muted dark size 14 miss at quality 60 is unresolved. No live media or installed changes.

### Engine OCR versus saved-image highlights · synthetic crops

Two runs of the Rust companion called the engine's perform_ocr_apple on uncompressed fitted crops with an empty language list. All 48 expected marker occurrences were counted and six negative crops returned zero. Only counts crossed the test process boundary for this check.

The highlight probe still fails at 239 of 240 with zero false hits on 30 negative crops. The muted dark quality 60 miss occurred after JPEG encoding despite the expected pre-compression count. ImageIO passed 144 of 144 with 18 negative crops clear. Word counts do not establish exact box positions, database indexing or live recall. No installed changes.

### Original word positions on synthetic crops

The companion now returns normalized rectangles for the synthetic target. Original OCR covered all 48 typeset marker centers with six negative crops clear. This includes the muted dark 14-point line missed after quality 60 compression at the fitted 8K scale.

The Rust writer highlight test still exits with failure at 239 of 240 with 30 negative crops clear. ImageIO passed 144 of 144 with 18 negative crops clear. This establishes candidate coverage on fixtures only. No runtime fallback or installed changes.

### Synthetic frame matching and merged search highlights

The offline prototype supplements saved-image matches with nonoverlapping original word rectangles. It covered 240 of 240 target centers. Five simulated mismatches involving the selection, media path, frame ID or dimensions preserved the saved matches unchanged. Repeated rectangles produced one addition.

The independent Rust writer check still exits with failure at 239 of 240 lines. Its 30 negative crops remained clear. ImageIO passed 144 of 144 with 18 negative crops clear. The probe models frame identity and uses known full-crop coordinates. It does not establish that stored OCR rows share those coordinates. No runtime fallback or installed changes.

### Verified snapshot search and capture buffers

Rust engine check and native recording type-check passed offline. SQLite fixtures passed for OCR and hybrid snapshots, a missing frame and nine exclusions. The beta script now runs the SQL fixture. The direct image response marks its own frame only on request. Cached lookups are bypassed for verification. Nearby substitutes and legacy video do not qualify. A separate history read limits source JSON to 256 KiB and excludes ambiguous rows.

The production Swift merge covered 240 of 240 synthetic marker centers. Missing or incorrect identity, malformed and oversized payloads, invalid rectangles, partial words and duplicates were checked. ImageIO passed 144 of 144 with 18 negative crops clear. The standalone Rust writer probe still exits with failure because the independent JPEG-only result remains 239 of 240 with 30 negative crops clear.

The unredacted capture path moves the OCR text and word JSON instead of cloning both. Native search serializes Vision passes and checks cancellation. Memory savings, packaged client-to-engine behavior and live continuity remain unmeasured. No distribution change.

### Snapshot identity after copy repair

The snapshot lookup requires the recorded name and snapshot path to agree. Copy repair previously changed only the path. Both references now move in one update when they initially match. In-memory tests passed for retained OCR eligibility, an unrelated label, a sibling directory and an older schema without a name column. A separate disposable copy passed preview, apply and backup verification. No existing store was changed.

### Exact history media and restored word positions

The local engine now declines nearby media substitution for missing snapshots and failed video extraction. Verified requests also decline substitution outside the local edition. This avoids presenting another display or app under the selected record.

The single-job offline engine build and disposable browse-only restore suite passed in a temporary runtime with a separate home. After relocation, the test verified the direct snapshot header and bytes, word bounds and an empty legacy video word response. Hiding the cached snapshot yielded HTTP 404 for both verified and ordinary requests. Restoring the file recovered the exact bytes. The native interface and live recording were not exercised.

### Rapid selection in native search

The image remains available immediately while highlight recognition waits 120 ms for the selection to settle. A native fixture superseded 64 selections before recognition. Only the final selection reached the injected recognizer. Cancellation during recognition prevented publication. Cancellation during the supplemental lookup kept the initial result and discarded the late update.

The recording configuration passed Swift type-checking. ImageIO passed 144 target lines and 18 negative crops. The test exercised the selection logic with synthetic callbacks, without measuring live UI latency or process memory.

### Timeline thumbnail memory

Timeline tiles reserve capacity before fetching full frames. Two loads may be active and a single actor decodes thumbnails up to 200 pixels. At 64 waiting requests, a newer request displaces the oldest waiting tile. Cancellation is checked before fetching and before decoding.

The native recording configuration passed type-checking. A 24-request synthetic burst reached two concurrent fetches and produced the expected thumbnail sizes after invalid data and a missing file. The selection checks and 144 ImageIO targets passed with 18 negative crops clear. Queue overflow and actual memory savings remain unmeasured.

### Stalled thumbnail loads

Queued requests now remove their own waiting continuation on cancellation even if both active fetches are blocked. With two stalled fetches and 65 further requests, the oldest pending request yielded no image. All 32 canceled waiters exited before either stalled fetch was released. Canceling one active request still allowed the other active request and all 32 remaining queued requests to decode. The queue drained completely.

The native recording configuration passed type-checking. The 24-request burst, selection cancellation, 144 ImageIO targets and 18 negative crops passed. Live resource use remains unmeasured.

### Thumbnail memory comparison

Compile with swiftc -O -parse-as-library screenpipeos/native/Sources/SearchHighlights.swift screenpipeos/native/VerifyThumbnailMemory.swift -o rr-thumbnail-probe in a private build environment. Run baseline and bounded separately as arguments to the executable. Each process generates one deterministic 1280 by 720 JPEG, copies its bytes independently for 24 requests with a simulated 10 ms delay, and retains the 200-pixel results. Both modes use the same decoder. Compare median process peak RSS and elapsed time across alternating launches. Peak RSS includes fixture creation and runtime startup.

Both modes passed the four-request 320 by 180 smoke check with RR_THUMB_SMOKE=1. The full comparison remains pending. The smoke check does not establish live memory savings.

### Pressure-aware thumbnail benchmark

Run `python3 screenpipeos/scripts/benchmark-thumbnails.py` for three alternating pairs of standalone processes. The runner checks system pressure before compilation and around each measurement. It rejects inconsistent fixture sizes and reports medians only after all six samples finish. Use `--smoke` to validate the small fixture without reporting performance numbers.

Six smoke processes passed. Known synthetic samples verified median aggregation. The full comparison deferred at elevated pressure.

### Offline overload and comparison checks

The watchdog and safety notice fixtures passed for CPU, RSS, missing samples, heartbeat, emergency socket, forced exit, checkpoint handling, journal rotation and privacy. The synthetic awake clock, incident summary, memory health, manual capture policy and snapshot SQL tests passed.

A synthetic timing with an overflowing exponent previously passed validation. The runner now rejects nonfinite milliseconds. Four regression groups passed, including all 12 pressure boundaries, mismatched fixture sizes, incorrect counts, invalid readings and median aggregation. The beta script now includes these checks. Six small smoke processes passed. Full performance measurements remain pending.

### Visual timeline sizing and timing candidate

A standalone Swift policy accepted 30 saves from 6,000 simulated change signals in one minute for one source. The fixture checked portrait and landscape dimensions, square and ultrawide images, invalid input, clock regression, blocked and unchanged frames, and retry after a failed save. All 23 manual snapshot check groups passed. This simulation does not acquire pixels, compare real frames or change recording behavior. Actual load and multi-display behavior remain unmeasured.

### Shared display budget and thumbnail measurements

The offline shared budget rotated 30 successful writes equally across three continuously changing eligible displays during 6,000 simulated scans in one minute. It excluded blocked and unchanged sources. Failed and throwing writes advanced rotation without consuming a successful save. All 24 manual check groups passed. The candidate remains disconnected from capture.

Three alternating process pairs at normal pressure completed the 24-request synthetic benchmark. Median process peak RSS was 39.19 MiB without the limit and 18.11 MiB with it. Median batch elapsed time rose from 30.74 ms to 270.75 ms. The simulated fetch delay is paid in successive waves. This measures neither live recording memory nor how soon the first tile appears.

### Local controls and practice · v3.4.2 · Build 9BB37FBC.044

The local signed Dev package passed identity checks and the disposable browse-only suite. The command probe covered different Dock and main displays, explicit dual audio, schedules, 11 invalid configurations and changes to the pinned volume, path and recording plan. Six fictional walkthroughs passed with hover hints, Escape, retry, completion, reset and narrow layout checks.

Selected display policy passed selection and capture eligibility checks. A supervised run reported initial screen and audio health before a sustained memory warning stopped recording. Audio cleanup reported failure. Audio persistence was not confirmed. Login registration was accepted and the safety stop blocked automatic restart. Actual reboot recovery and live reliability remain pending. Standard release remains held.

### Incomplete audio writes at shutdown

The source now preserves a snapshot of pending queue entries, active writes and previously unconfirmed writes when the final managed persistence check fails. It emits only fixed event names alongside the existing shutdown warning. Six isolated tests passed, including all eight combinations of the three conditions. The local engine binary target passed offline cargo check. There was no change to stop thresholds, the installed build or recording state. These markers cannot retroactively classify earlier failures.

### Audio shutdown notices

Synthetic journals passed all eight write-state combinations in both single-file and rotated sessions. The status reader keeps the primary pressure warning, reports each pending condition once and excludes unrecognized text. An interrupted session containing only a write marker now blocks automatic resume. A later session starts without stale details. Synthetic watchdog process tests passed including checkpoints and forced exit. Installed builds have not been updated with these changes.

### Health warning layouts and guided safety review

The Health pane now shows the complete safety reason and cleanup details even when engine health is unavailable. The long warning expanded at 320 and 620 points in offscreen tests with light and dark appearances. Clearing the warning removed the card. All six practice lessons passed with the simulated warning limited to the final lesson. This was a source-only change.

### Restart identity after controller status

The native resume decision now compares the controller directory with the approved folder, checks the current volume and marker again, and verifies the loaded plan after the asynchronous status request. Enabling resume requires the matching managed recorder. The offline fixture accepted the matching idle case and rejected 14 mismatches including a different volume at the same path, a removed marker, changed plan, missing state, safety warning and stale process identity. Existing display and CLI validation checks passed. No live login, reboot or recording was performed.

### Delayed drive discovery

A missing external mount no longer produces a default capture plan. Login resume allows 15 two-second waits for discovery, rechecks approval each time and revalidates the drive and saved rules before proceeding. It never retries recording. Synthetic clocks covered immediate arrival, late arrival, the deadline, timeout, cancellation and four marker changes. The prior 14 restart exclusions and command checks passed. No physical drive or login session was changed.

### Timed pause cancellation

The source checks a unique pause ticket and the approved volume before a timed restart. CLI stop, emergency, browse and resume off clear both the pending ticket and login approval. An error clearing settings no longer prevents the CLI from sending an emergency signal. Temporary fixtures passed ticket replacement, stale cancellation and repeated disarm. Existing drive discovery, restart identity and option checks passed. Actual timed recording and concurrent stop during pause setup remain untested.

### Stop during pause setup

The source issues the timer ticket before awaiting engine shutdown and checks it after the response. An explicit stop during this wait can now revoke the ticket without a replacement being created on completion. Native disarm errors are reported without suppressing the stop command. Marker cleanup uses nonrecursive unlink.

A synthetic interleaving revoked the pending ticket. A directory substituted for a marker produced an error, preserved its contents and still allowed the other marker to be cleared. Native command and restart checks passed, and the standard held configuration type-checked. No live recording or real login settings were used.

### Timer expiry and cancellation

Stay stopped remains available during the final engine status request. The native timer checks ownership after the wait, clears its task reference before starting and requires successful consumption of its own ticket. Login and timed restart share the idle-session and storage checks.

Temporary fixtures rejected cancelled, superseded, revoked and already consumed tickets. The matching ticket succeeded once. Existing command, delayed drive and restart identity tests passed. Live timing and concurrent changes after ticket consumption remain unverified.

### Stop during controller startup

The macOS Stop action now waits up to three seconds for the advisory lock. Start and Browse still fail immediately on contention. An isolated controller test verified Stop waited through a held lock, acquired it after release and retained exclusive ownership through a second Stop timeout. Legacy marker and crash recovery checks passed, as did synthetic overload and watchdog tests.

This covers contention after lock acquisition. Cancellation before startup takes the lock and live device shutdown remain unverified.

### Timeline preview memory

The 94-point timeline tile uses the display scale up to 2× and clears its image on disappearance. A synthetic wide image used 53,600 decoded bytes at the previous 200-pixel limit, 11,904 at 1×, 27,072 at 1.5× and 47,376 at 2×. These results measure one bitmap. Network buffers, recording memory and total process memory remain unmeasured.

Native type-check, stalled queue, 24-thumbnail burst, cancellation, 144 synthetic highlights and 18 negative crops passed.

### Timeline fetches under memory pressure

The shared timeline loader checks macOS pressure before admitting work. Elevated or unavailable pressure readings limit it to one active request after existing work drains. Normal pressure permits two. A synthetic eight-request burst peaked at one fetch under simulated pressure and a 24-request burst peaked at two under normal simulated conditions.

Native recording type-check, cancellation, queue overflow, OCR fixtures and six small benchmark processes passed. The larger comparison deferred on memory pressure. Peak memory savings and transitions during active requests remain unverified.

### Pressure changes during timeline fetches

Five independently stalled synthetic requests verified the change from two active fetches to one. After pressure rose, completing the first fetch left both waiters queued. Completing the second admitted the oldest waiter alone. Once pressure cleared, a new arrival reopened the second slot for the older waiter. All five produced previews and the queue drained.

Queue cancellation, overflow, the 24-request burst, 144 highlight targets and 18 negative crops passed. The larger peak memory comparison deferred on host pressure. This test measures scheduling only.

### Local Dev installation · v3.4.2 · Build 9BB39E88.045

Rebuilt the engine and native app. Signature continuity, strict bundle verification and installed CLI startup passed. A disposable Browse-only history verified the bundled controller, disabled capture, stale lock recovery, search, source filters, label edits and journal privacy. Test processes stopped. Interactive launch and live recording were not tested. General distribution remains on hold.

### Timed resume and synthetic memory comparison

The native timer passes its approval to the local controller, which removes the environment value before spawning workers and consumes the marker under the startup lock. Isolated tests passed for removal before lock acquisition, mismatched approvals, replay, lock contention and crash recovery. Native recording type-check passed. Full cross-process cancellation and live capture remain unverified.

Three isolated runs per mode with 24 synthetic 1280×720 JPEG requests gave median peak RSS of 39.56 MiB unbounded and 19.09 MiB bounded. Median batch time increased from 31.51 to 267.52 ms. These are benchmark process measurements only.

### Stay stopped during timed startup

The native timer keeps Stay stopped available while the controller is busy. A cancellation disarms pending approvals and requests Stop after the startup call returns in case the approval was already consumed. The local recording configuration passed Swift type-checking.

A disposable home and browse-only child controller with no engine executable rejected deleted and superseded approvals and preserved the newer marker. Lock contention, timeout, replay and crash recovery passed. The native post-approval branch still needs a delayed-response fixture. No live recording was exercised.

### Cancellation after timed restart approval

A Swift fixture suspends the production restart coordinator after simulated approval. Repeated cancellation requests produced exactly one Stop after a delayed success or ambiguous response. A concurrent timer was ignored and the next independent restart had no stale cancellation. The fixture now runs in the offline beta suite.

The recording configuration passed type-checking and the isolated controller restart tests passed. This checks the order of requests. Successful live device teardown and failed Stop recovery remain unverified.

### Retry after Stop failure

The native session keeps Retry stop available after a missing reply, a running result or a failure to clear automatic resume. While unresolved, the main controls withhold new recording and browsing. A successful Stop with a confirmed idle response and successful disarm clears the warning.

Six simulated outcomes, delayed startup cancellation, controller lock and revocation checks and the recording configuration type-check passed. UI interaction, persistence across process exit and live device teardown remain unverified.

### Stop verification across status refreshes

Ordinary Stop rechecks both timed and login resume markers after the engine replies. Pause retains its intentional ticket. The CLI reports an error for an unconfirmed stop, a running result or remaining resume settings.

Temporary fixtures verified that recreated files and dangling links block confirmation, six status refresh cases preserve the recovery state and a confirmed retry clears it. Delayed replies, child controller checks and native recording type-check passed. A concurrent writer after the final check remains possible. No installed settings were changed.

### Revoking a delayed resume command

The CLI stages its recording approval before checking engine status and publishes by atomic rename. Stop removes the staged name before removing active approval. An exclusive folder lock serializes enable requests without making Stop wait for them.

A disposable folder test rejected an overlapping enable, removed pending approval before validation returned, verified the delayed command could not restore it and accepted a fresh request. Recovery, controller restart and native recording type-check passed. Actual login registration and recording were untouched. Registration ordering remains to be tested separately.

### Interrupted approval and simulated login ordering

Resume off revokes pending approvals before waiting for the enable lock. It revokes again under that lock and holds it through unregister. An interrupted enable checks that its staging file still exists before calling the login service.

A temporary fixture replaced an abandoned stage and verified cleanup after validation cancellation. A simulated disable interrupted validation, blocked registration and refused a competing enable during unregister. Controller restart fixtures and the recording configuration type-check passed. Actual Login Items, recording and installed settings were untouched.

### Login timeout and service failure recovery

The CLI now reports lock contention separately from login service errors. It checks the deadline after sleeping before another lock attempt. A disposable folder test held the lock for the three-second timeout and verified pending approval was revoked without calling unregister.

Simulated registration failure left no new approval. Simulated unregister failure left the login flag enabled but recording approval absent. A fresh disable succeeded. Native recording type-check and controller regressions passed. No real Login Items or recording state changed.

### Selected screenshot memory

The native viewer serializes ImageIO decoding off the main actor. It limits previews to a 3072-pixel edge and targets six megapixels. It rejects decoded bitmaps above 24 MiB and compressed responses above 32 MiB after download. The stored file stays unchanged. High zoom can show less detail.

A synthetic 4096 × 1024 source bitmap used 16 MiB. Its 3072 × 768 preview used 9 MiB. These measurements exclude network buffers, decoder scratch space and other process memory. Invalid dimensions and corrupt data checks passed. Existing OCR checks passed 144 targets and 18 negative crops. Downsampled small-text accuracy still needs separate testing. The recording configuration passed type-checking.

### Frame transfer limits and reduced text

The native frame loader rejects declared sizes over 32 MiB and checks each delivered chunk before appending. This limits accumulated body length per request. It does not cap URLSession internal allocations or combined process memory. An in-memory protocol verified response identity and oversized declared length rejection. Arithmetic checks covered the exact boundary and overflow.

On one synthetic JPEG reduced from 4096 × 1024 to 3072 × 768, Vision aligned three of four text centers. Supplementing with normalized positions from the original synthetic crop aligned all four. Frames without saved positions can still miss small text. The previous 144 targets and 18 negative crops passed, along with the recording configuration type-check.

### Unknown-length frames and cancellation

A temporary in-memory protocol sent two two-byte chunks without Content-Length. The native loader accepted the exact four-byte test limit and rejected the same response with a three-byte test limit. Test overrides cannot increase the 32 MiB production maximum. Overflow drops the partial buffer immediately and completion releases the delegate’s reference.

A stalled request was cancelled after the first chunk. The protocol confirmed shutdown, a pre-cancelled task exited before creating a request and a subsequent request preserved its frame identity. The native recording type-check, 144 OCR targets and 18 negative crops passed. Aggregate memory across requests remains unmeasured.

### Combined frame transfer limits

All incoming timeline bodies share a 32 MiB allowance. Selected frames share a separate 32 MiB allowance. This limits accumulated response bytes while receiving data, excluding completed bodies, decoded images, allocator overhead and URLSession internal storage. A thumbnail that exceeds available capacity retains its placeholder.

In a scaled in-memory test, two stalled 64 KiB transfers filled the timeline allowance. Another transfer was rejected while the independent four-byte selection succeeded. Canceling both released all reservations and a fresh request succeeded. Native recording type-check, transfer regressions and 144 OCR targets passed. Total app memory was not measured.

### Rapid screenshot selection

One shared slot now covers selected screenshot download through decoding. A waiting selection retains its request closure without a downloaded body. Cancellation removes waiters during a stall and suppresses obsolete results. Timeline and audio requests stay outside this queue.

With a synthetic 64 KiB body stalled before return, 64 canceled waiters exited without starting their fetches. Canceling the active request and releasing the stall let the final selection complete. An injected error also released the slot for retry. Transfer and OCR fixtures and native recording type-check passed. This tests request ordering, not whole-app memory. A stalled active request can delay another viewer.

### Stalled frame download and viewer handoff

A ten-second deadline covers each native frame transfer independently of the inactivity timer. The transfer returns its buffer allowance before notifying the waiting viewer. Parent cancellation produces a consistent cancellation error regardless of which child exits first.

With a one-second test deadline and a full 64 KiB synthetic pool, the first simulated viewer timed out. The second saw zero reserved bytes on admission and completed normally. Cancellation, overflow, OCR fixtures and native recording type-check passed. This test used the shared queue and in-memory protocol. It did not open windows or exercise live capture. Queue wait and image decoding are outside the transfer deadline.

### Slow screenshot transfers and manual retry

A synthetic protocol delivered 15 chunks of 64 KiB at 50 ms intervals before the shortened 750 ms test deadline. The transfer allowance returned to zero. There was no automatic retry. The same request succeeded on the second attempt. The shipping source keeps its ten-second deadline.

The viewer now offers Retry preview on screenshot timeout with a Help explanation. Native recording type-check, transfer and OCR regressions passed. The retry test exercises the queue and URLSession using fictional data. Native button interaction remains unverified.

### Practice Studio preview recovery

The seventh walkthrough simulates a timed-out screenshot. Retry preview restores the fictional result at the same timestamp. Progress and completion now follow the lesson count.

Standalone headless tests passed all seven lessons, incorrect choices, retries, review, reset, hover, focus, dismissal and responsive width checks. Every practice button had a Help description. Native Help passed type-checking. No live history or capture was used.

### Keyboard practice and compact Help

Lesson changes move focus to the heading. Correct answers focus Continue, and reviewing completed lessons now advances past lesson one. Keyboard Help is repositioned after automatic scrolling and clamped to the viewport.

Standalone headless tests completed all seven lessons with Tab and Enter at 375 × 640, checked the recovery hint against the viewport, dismissed it with Escape and advanced into the second lesson on review. Existing mouse, retry, reset and width tests passed. A floating hint may still cover adjacent choices.

### Compact Help and keyboard priority

Compact answer hints now make room between the choices. Keyboard navigation takes priority over a stationary pointer. Sidebar hints are constrained to the sidebar width on desktop.

The standalone headless test checked all three recovery answers at 320, 420, 540 and 760 CSS pixels. All twelve hints stayed in the viewport without intersecting the answer buttons. The 320-pixel layout simulates the available width at 200% zoom in a 640-pixel window. Actual system zoom was unchanged. All seven keyboard lessons, review and reset passed.

### Larger practice text and stable hover

Larger text enlarges practice instructions, answers and hints for this open session. Moving between the icon, label and subtitle of a button no longer restarts the Help timer.

Standalone headless checks verified larger Help text on all seven lessons, pointer movement onto subtitles and a display illustration, and no page overflow at 320 CSS pixels. Default keyboard progression, review, reset, and twelve placement checks also passed. No installed settings changed.

### Compact progress and lesson navigation

The lesson strip reveals the active walkthrough on selection, resize and text size changes. Left and Right arrows move keyboard focus, Home and End jump to the ends and Enter opens the focused lesson. The compact view distinguishes lesson position from completed count.

Standalone headless checks verified that resizing text preserved incorrect-answer feedback, completion and Continue availability. Two completed lessons remained marked while jumping to the seventh lesson and shrinking the viewport to 320 CSS pixels. Reset returned to zero. The seven-lesson suite passed.

### Practice accessibility and completion feedback

Help descriptions are available independently of hover and stay accessible when visual hints are off. Completed choices retain contrast and the correct answer has a visible and accessible label. The result region includes the completed count and the next control references both feedback and navigation guidance.

Standalone headless accessibility tree checks verified button descriptions, polite status semantics, named completed lessons, one correct answer and forward-button feedback across seven lessons. Keyboard, pointer, sizing and reset tests passed. Actual VoiceOver speech was not tested.

### Practice corrections and navigation order

Incorrect choices keep keyboard focus and identify the attempted action in the feedback. Continue skips completed lessons and names the destination in Help. The final correct answer offers review even when the last unfinished lesson is in the middle.

The standalone headless suite started at lesson seven, corrected one incorrect answer per lesson with the keyboard, checked unchanged scores on mistakes and returned to lesson one for review. A separate run completed lessons two and one and verified that Continue opened lesson three. Accessibility, sizing, pointer and reset checks passed.

### Native storage and restart guidance

Added Quick Help to folder choices, rules backup and review, login and emergency shutdown. Menu bar actions use system help and accessibility hints. Disabling login in local Dev now uses the same approval revocation and unregister lock as the CLI. Failure refreshes the displayed login state.

Both native configurations passed type-checking. Offline login failure, contention, timeout, retry and restart fixtures passed. System menus, assistive speech and actual login registration remain untested. No installed settings changed.

### Settings and CLI login ordering

Local Dev Settings now acquires the same exclusive folder lock as CLI resume approval before registering login launch. A competing change reports a retry message. Settings registration does not write recording approval.

Disposable folder fixtures rejected competing Settings registration during CLI validation and unregister, verified lock release after service failure and confirmed that a fresh login registration created no recording marker. Native recording and standard type-checks and controller restart fixtures passed. The tests used simulated services and did not change Login Items.

### External changes to login display

Storage and login reads the registration state when shown, when the app becomes active and every five seconds while active. The toggle ignores duplicate edits during a pending change. Refreshing the same status retains an error. A changed status updates the note without reloading capture settings.

Simulated pending approval, enabled, disabled and missing states passed alongside the existing controller and login coordination tests. Both native configurations passed type-checking. Live Login Items and window activation were not exercised.

### Stale capture settings

Settings and CLI configure compare saved destination and rules bytes under a shared folder lock before writing. Conflicts leave newer files intact. The UI disables Save when rules cannot be read. Test-folder overrides use their own folder lock.

The disposable revision fixture rejected new, changed, removed and symlinked rules, a changed preference and a concurrent writer. A fresh retry succeeded. Both native configurations passed type-checking. The fixture was added to the beta suite. This protects cooperating writers, but the two file writes are still separate and partial failure needs testing.

### Recovering from destination write errors

An offline fixture forced a destination write into a missing directory after confirming the proposed capture rules were on disk. The previous rules were restored byte for byte or removed if previously absent. An intervening edit was preserved and reported as an incomplete save. A fresh retry wrote both files. Revision checks and both native type checks passed. Process termination between writes and drive removal remain unverified.

### Abrupt termination during settings save

A disposable child process exited immediately after writing rules while holding the settings lock. The parent confirmed new rules and the prior destination. The lock was released, the stale draft was rejected and an explicit fresh retry reconciled both files. This test documents a known gap. Automatic reconciliation is still pending. No recorder or physical drive was involved.

### Pending settings guard

A paired save writes an empty marker before changing rules and removes it only after both writes succeed. Even a failed save with successful rollback requires a fresh paired save. Native and CLI start checks and resume approval reject pending saves. Stop and emergency controls remain available. Isolated data overrides bypass the real settings marker.

The child exit fixture verified detection after interruption, stale draft rejection and clearance after explicit retry. Rollback and conflict checks and both native type checks passed. No live start was tested. This does not reconcile files automatically or guarantee recovery from power loss.

### Failed retries and marker cleanup

After an abrupt exit, destination failures with unchanged and changed rules both preserved the recording block. The fixture also removed the marker or replaced it with a directory before cleanup. Both cases reported incomplete saves and blocked the start check. A fresh paired save passed once any directory obstruction was removed. Missing marker restoration is best effort and requires a writable support folder.

Revision and rollback fixtures and both native type checks passed. No live recorder was involved.

### Two offline package checks

The standard build passed its signature audit but retained older web and engine labels. It is excluded from release. The Dev candidate v3.4.2 · Build 9BB3A220.047 rebuilt the engine and aligned labels. The initial package audit rejected the identifier. The corrected staged package passed the separate Dev audit, which always excludes distribution. The packaging script passed syntax checking. A fresh end-to-end packaging run is still pending.

Both cycles passed isolated settings tests including pending status. Dev passed isolated Browse checks for matching metadata, stale lock recovery, search, source filters, edits and journal privacy. No live recording or installation. General distribution remains on hold.
