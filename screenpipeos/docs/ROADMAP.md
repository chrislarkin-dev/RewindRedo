# RewindRedo roadmap

v3.4.2 · Build 9BB3A220.047

**Development status** — The [source edition](BETA.md) includes an offline welcome demo, nested code checks and quit warnings. Local search, manual meeting links, movie drafts, playbook revisions, document previews, sound classification, rule backups, drive checks and a private support report are available in source. The first-run [community example](../../.github/CONTRIBUTING.md) uses fictional data. [Direct sync](SYNC.md) needs client registrations, implementation and consent. The hobbyist track publishes source only. Clean-machine acceptance remains open. Signing and binary distribution are deferred.

The product test for 2.0 is a single request. “Find the meeting where we approved the blue cover, show the evidence, and draft the process for doing it again.” After the local source build, the fictional walkthrough runs without connecting an account.

## Awake recording lab · v3.4.2 · Build 9BB3598C.041

Short isolated microphone, playback and display trials wrote data. The offline beta passed. One of three display runs required forced termination after the display worker stopped. The offline watchdog now distinguishes normal exit, nonzero exit and signal termination. Before production, isolate the intermittent exit delay, repeat clean shutdown checks and separately verify sustained physical sleep recovery with permission. See [test results](TESTING-3.4.md).

## Release plan · 3.4.1 through 5.0

**The standard distribution retains its hold.** The separately authorized local Dev build supports selected or all displays with microphone and whole-Mac playback. See [local commands](COMMANDS.md) for plan previews, settings, login resume and AppleScript usage. Guide now includes six simulated lessons. Help covers major history, navigation and settings actions. Extend callouts to remaining editor, meeting and playback tools. Offline safety notices preserve the initial failure alongside a later shutdown timeout. Source diagnostics now distinguish queued, active and unconfirmed audio writes. Synthetic shutdown journals passed all eight combinations and interrupted-write recovery. Health now displays the full safety warning with Help explanations. Native layout tests and the simulated safety lesson passed. The native restart decision rejected 14 unsafe synthetic cases including volume replacement during the status check. Bounded drive discovery and cancellation passed offline. Timed pauses now check a revocable ticket and pinned drive. The timer ticket is issued before waiting for the engine stop. Revocation during that wait and nonrecursive disarm failures passed offline. Timer expiry now requires a single-use ticket after the final status check. Stop now waits up to three seconds for the macOS controller guard. Timeline previews now scale with display density and release on disappearance. Timeline fetches now drop to one under memory pressure. Mid-fetch pressure transitions and ordered recovery passed offline. Timed resume checks revocation under the startup lock. Synthetic peak RSS fell from 39.56 to 19.09 MiB with longer batch time. Stay stopped remains available during timed startup. Child controller rejection passed. Delayed native replies and duplicate cancellation passed offline. Unconfirmed stops and incomplete disarm now offer Retry stop. Refresh preserves retry warnings. Both interfaces recheck resume markers after Stop. Stop revokes pending CLI approval before publication. Simulated login ordering and abandoned staging cleanup passed. Login lock timeout and failed service retries passed offline. Selected previews now decode off the main actor with a 24 MiB retained bitmap limit. Frame transfers enforce a 32 MiB body limit. Saved positions recovered a missed reduced-frame word. Unknown-length overflow and stalled cancellation passed offline. Incoming timeline and selected frame bodies now have separate 32 MiB aggregate limits. Selected screenshots now queue before downloading and hold one slot through decode. Frame downloads have a ten-second deadline. Simulated viewer handoff passed. Slow stream timeout and same-frame retry passed offline. Seven practice lessons now cover preview recovery with keyboard Help. Keyboard progression and compact Help placement passed. Compact hints now reflow between choices. Larger text and stable icon and label hover passed across the practice suite. Compact navigation keeps the current lesson visible. Mid-lesson text resizing passed. Practice controls expose stable descriptions and explicit completion feedback. Keyboard corrections and out-of-order completion passed. Storage and restart Help expanded. Local Dev Settings login enable now shares the CLI lock. Login display refreshes on activation and while the pane is active. Settings and CLI now reject stale rules and storage revisions under a shared write lock. Destination write errors now trigger verified rollback of capture rules. Abrupt exit between writes leaves mixed settings until explicit retry. Pending saves block native and CLI recording starts and resume approval until a complete paired save. Failed retries and missing or obstructed marker cleanup tested. CLI status reports pending saves. Next verify the integrated CLI with simulated storage failures. Synthetic worker checks cover graceful and stalled shutdown after a pressure stop request. Managed queue draining now shares the shutdown deadline in source. Managed shutdown tracks dequeued writes through registration. Offline journal checks cover interrupted updates and redirected directories. The held engine built and all ten database recovery and expiry fixtures passed. Two synthetic sources passed final registration and deadline checks. Native AAC files recovered exactly once after simulated interrupted registration, with both tone frequencies verified after decoding. Ready journals for absent or empty media remain retryable without queuing transcription. New ready journals bind recovery to the encoded file identity. Replaced media and stale deletion requests passed offline checks. Restore checks cover legacy schemas, expired audio lookup paths and pending journal or deletion work. Relocation verifies copied audio against available originals before updating file identities. Expiry and merge cleanup now require matching stored audio identities for existing files. The buffer rejects conflicting saved transcript deletion settings. Native Health and web history now warn when audio cleanup is blocked. Legacy rows without a verified identity retain their files in offline tests. The mobile-width browser warning appeared and cleared through the held engine and local proxy after synthetic recovery. Native warning rendering passed offscreen at two widths in light and dark appearances, including cleared, offline and legacy states. Verify actual device teardown and sustained operation under normal system memory pressure. The separate [test engine](TESTING-3.4.md) is for short, supervised experiments with a disposable history. Test one source at a time. Stop on an unexpected exit, missing output, cross-source data or a watchdog alert. No automatic resume, combined capture or per-app taps. Keep personal history and the installed app outside the experiment.

3.4.2 is a workspace safety candidate. The held workspace candidate is v3.4.2 · Build 9BB37974.043. The latest rebuilt workspace passed the full offline beta suite with 75 PASS lines, including bundle identity, OCR and search. Physical recovery and independent Mac acceptance remain open. The installed Dev remains on v3.4.2 · Build 9BB37778.042. Later versions are proposed planning targets. Existing partial features are identified below. The earlier schedule at the end of this document is historical.

### 3.4.1 · Stability and incident investigation

- Reconstruct the Training Mode freeze from retained, privacy-filtered evidence. Investigate process tap startup and teardown, callback work, device recovery, memory pressure and system events. Distinguish observations from hypotheses. See [incident notes](DIAGNOSTICS.md).
- **Feature agent 1.** Stop a managed session under sustained processing stalls, persistent capture failures or memory pressure. Preserve bounded, content-free counters, explain the interruption and require manual restart. Simulate transient and sustained faults, stalled startup, overload and cancellation. Verify the first failure survives retries.
- Implemented in workspace and tested offline: startup deadline checks, callback exit classification, device cleanup, bounded transcription waits, runtime heartbeat and sustained memory pressure monitoring, repeated window failure shutdown and private stop notices. See [thresholds and limits](DIAGNOSTICS.md#managed-overload-protection). Incident attribution and hardware acceptance remain open.
- Before release, validate diagnostic privacy, shutdown, restart, upgrade permissions, real trackpad behavior and recovery. Hardware checks in [beta acceptance](BETA.md) remain blocked by the recording hold.

### 3.4.2 · Return to single-source capture in stages

**Latest acceptance status.** The [attended trials](TESTING-3.4.md) confirmed live playback continued across a temporary macOS default-output change. The standalone non-recording observer passed a 315-second physical sleep, wake and unlock cycle. Recording continuity after real suspension and verification in the packaged app remain open. Keep production on hold. The next offline task is to validate how the engine services macOS events before extending the test monitor change to the app.

The v3.2.0 Hybrid library is the comparison point. Its checks covered retrieval and media, without live capture acceptance. The v3.3.0 experiment selected one app through a Core Audio process tap. The first freeze followed that test. The v3.4.0 window and separate app track implementation came later. Causation remains open. Preserve newer history, private logging and shutdown safeguards.

| Safety improvement | Workspace behavior and offline check |
| --- | --- |
| Remove process taps | Exclude the module from production builds. Reject legacy requests instead of substituting a global audio mix. |
| Independent watchdog | A separate Node process owns the recording engine and checks a dedicated heartbeat. Test an unresponsive dummy and loss of the heartbeat. |
| Resource budgets | Monitor CPU and resident memory, cap managed recording and transcription queues at eight items each, and retain existing pressure checks. Test threshold crossings and recovery. |
| Emergency stop | A private local socket bypasses the ordinary controller lock. Test graceful exit and forced termination only against disposable child processes. |
| Durable checkpoints | Record fixed startup stages and watchdog decisions without media, text or process names. Verify that local markers survive child exit. |
| Source isolation | Preview screen-only, microphone-only or playback-only rules. Reject legacy combined modes. Test both native decisions and Rust validation. |
| Conservative startup | Browse only. The managed engine, controller and UI block recording, including automatic resume. No saved setting or environment switch lifts the hold. |

**Reintroduction sequence after incident review and authorization.** Preserve v3.2 as a reference in a separate checkout. Never point an older engine at the active library. Start each stage with disposable fixtures. Record software version, resource peaks, restart behavior and any unrelated OS errors. Stop at the first unexpected source, stall, missing checkpoint, resource trip or corrupted result.

1. Verify browse, search, replay and restore independently of capture.
2. In a separately approved build, evaluate one display with audio off. Verify exclusions and emergency stop.
3. Add microphone alone, then playback alone in separate builds. Verify no screen frames or opposite-source samples, then test disconnect and restart.
4. Consider combinations only after individual acceptance. Require a fresh, explicit opt-in for each experimental scope. Reintroduce individual windows before considering separate app tracks. Keep process taps excluded.

See [watchdog limits and recovery](DIAGNOSTICS.md#independent-watchdog). No live test is authorized by this plan.

#### Screen memory investigation

The paired capture path moves the existing OCR buffers when redaction is off. Native search serializes Vision work and skips canceled requests before recognition. Measure peak footprint and search latency before claiming a reduction.

**Proposed lower-load options**

- Compare all displays, one selected display and one frontmost app window under matched activity. Track resolution, window count, CPU, physical footprint, pressure, output bytes per hour and audio continuity. Verify whether excluded displays still allocate capture streams.
- An offline sizing and timing candidate passed simulated 720p and 1080p limits and a two-second save interval per source. A shared two-second budget rotated 30 saves equally across three changing displays in a simulated minute. Next test backoff under repeated write failures. The candidate is disconnected from capture. Test a visual timeline with change detection, a configurable resolution limit and a maximum of one saved image every two seconds. Skip background OCR, accessibility text collection and text indexing. Keep time navigation and explicit on-demand OCR separate. Preserve app exclusions, privacy checks and retention.
- Compare that timeline with low-frame-rate hardware-encoded video. Test bounded buffers, playable segments after interruption, timestamps and audio sync. Keep audio choices independent where supported. Show when screen text cannot be searched and require an explicit choice before changing capture scope or audio.

Source now counts delivered monitor images, total pixel bytes and largest payload in the health pipeline. These process totals include visual checks and exclude isolated window capture. Current and peak event-driven monitor image bytes are tracked separately through comparison and capture processing. They exclude native caches and downstream copies. The health response now includes optional macOS engine footprint and process lifetime peak in source, even for audio-only operation. These overlap with image counters and must not be added together. Native Health now separates current and peak engine memory from screen image bytes in source. Offline fixtures cover older responses and audio-only operation. The integrated held engine compiled and refused recording. Frame comparison now borrows the current full or reduced image instead of cloning it for the metric calculation. All 13 comparison tests passed. Two disposable browse-only runs measured 26.6–26.8 MiB for the engine alone, unchanged to one decimal after 20 empty searches each. A synthetic 1080p changed-frame test confirmed one fewer image-sized allocation for both reduced and full comparisons. Two populated browse-only runs returned 1,000 distinct synthetic records each and peaked at 26.8–27.0 MiB. A 5,001-row fixture exposed repeated page boundaries. Exact JSON float decoding passed isolated cursor tests. The rebuilt held engine passed two integrated runs across 51 pages in each direction, with tied timestamps and concurrent inserts. Engine peak footprint was 32.0–32.7 MiB in these synthetic browse tests. Live recording memory remains unknown.

Keep the sustained pressure stop. It reads system pressure and cannot attribute allocations to one process. Measure actual delivered dimensions, engine physical footprint, in-flight frame bytes, OCR backlog and audio model overhead using aggregate counters only. Compare matched baselines with screens, microphone and playback independently before combining them in attended tests.

The pinned sck-rs stream manager converts incoming frames into owned RGBA buffers and clones the latest image for readers. Test sharing immutable pixels and recycling a bounded pool before replacing the capture backend. The offline two-slot experiment is a model only. Check stale frame rejection, exclusions, slow consumers, small-text search recall and shutdown before integration. Verify the existing width cap before trading resolution for memory.

### 3.5.0 · Capture on demand

Deliver the three manual commands, independent shortcuts and buttons, background OCR, grouped moments and skip explanations specified [below](#manual-snapshot-specification). Preserve the previously focused target. Test with simulated displays and windows first.

### 3.6.0 · Review and navigation

- **UI/UX agent 1.** Preview eligible monitors, windows, microphone and application audio together. Flag obscured windows, show exclusions and explain every skipped target before recording.
- **UI/UX agent 2.** Explain empty results with active dates, filters, available coverage and missing transcripts. Offer to widen dates, clear filters or review incomplete indexing.
- **UI/UX agent 3.** Compare two pinned moments side by side with images, extracted text, transcripts, apps, timestamps and links back to each source. Make session-only pin expiry visible.
- Audit all [18 Feature Lab previews](FEATURES.md) against native and browser behavior. Mark each integrated, preview-only or retired. Consolidate useful gaps including saved searches, command navigation, reading and replay tools, coverage, storage, notifications, evidence export and the privacy curtain. Do not silently enable the audio loop.

### 3.7.0 · Smarter capture and audio

- Compare focused-window and change-driven capture against the current rotating window sampler. Preserve simultaneous context separately from attention. Measure search quality, CPU, memory, energy, disk, latency and dropouts using the experiment below.
- Validate separate app audio, source loss, device reconnects, long sessions, independent tracks and transcription quality. Keep the older tap modes blocked pending investigation. Combine app, source and content filters for room mic, calls, speech, music, mixed and unknown. Evaluate higher-accuracy local speech models.
- Optional investigations from the [audio plan](AUDIO.md) include explicit cross-meeting voice enrollment with revocation and user-requested ShazamKit identification with title, artist, link and timeline markers. Require separate consent for online lookup. Keep detected groups, suggested names and confirmed speakers distinct.

### 3.8.0 · Privacy and control

- **Feature agent 2.** Locally check exported prompts, transcripts, images and playbooks for likely credentials, API keys, email addresses, account numbers and confidential identifiers. Highlight potential matches, support selective redaction and preview the exact export. Preserve originals.
- **Feature agent 3.** Preview which meeting links, answers and playbook steps depend on evidence before deletion. Mark missing sources and support explicit relinking without restoring deleted content.
- Offer Forget last 5, 15 or 60 minutes, with scope and dependency review. Add per-app retention, separate screenshot and transcript lifetimes, sensitive-app auto-pause, private browsing exclusions where reliable, a menu-bar indicator with immediate pause and a private capture/exclusion review. Explain coverage limits and keep retention changes opt-in.

### 3.9.0 · Connected meetings

Extend local imports with the [Google Calendar and Zoom plan](SYNC.md). Use project-owned OAuth clients, least privilege, Keychain storage, a manual preview and optional periodic read-only sync. Reconcile occurrences, recurring IDs, cancellations, time shifts, conflicts, partial pages and delayed recordings. Retrieve authorized transcripts and evaluate separate participant tracks for overlapping voices. Show evidence, permission status, last success and retries. Support reconnect, revocation, disconnect and imported-data removal. Attendance and identity require evidence.

### 4.0.0 · Personal intelligence

- Extend local Ask from quoted retrieval to conversational synthesis across sources. Cite replayable evidence for each claim, flag conflicting dates and uncertainty, and say when information is missing. Test ten representative questions with fictional equivalents and evaluate local inference quality.
- Suggest project groups across apps and days using related activity. Allow correction, merging and exclusions.
- Prepare a reviewable local daily briefing with accomplishments, meetings, decisions, commitments, open questions, interrupted work and suggested starting points for tomorrow. Link each item to evidence. Prototype offline during the hold.

### 4.1.0 · Resume work

Reconstruct a selected session with its last activity, related files, URLs, screenshots, conversations and unfinished steps. Preview resources and require an explicit action before reopening them.

### 4.2.0 · Decisions and commitments

Track decisions, proposed actions, owners, dates, follow-ups, sources and review status. Distinguish discussion from commitment. Require confirmation before creating external tasks.

### 4.3.0 · Teach by demonstration

Extend existing movie drafts and playbooks with a guided demonstration, step detection, gap and uncertainty review, variable inputs, secret removal, corrections and a second example. Produce SOPs, training materials, agent instructions, Shortcut plans and automation specifications. Treat recorded instructions as untrusted. Compare two runs and measure corrections.

### 4.4.0 · Supervised automation

Start with reviewed Apple Shortcuts for file organization and document preparation. Preview targets, inputs, preconditions and collisions. Require separate approval for execution and external effects. Compare results to expectations, record outcomes and support rollback where possible. Compare agent and deterministic approaches on the same fixtures.

### 5.0.0 · Personal knowledge system

Connect people, projects, documents, meetings, history, decisions, commitments and workflows. From a person or project, navigate to supporting moments and correct inferred links. Respect deletions, exclusions and identity review throughout.

### Distribution and organizational options · Unscheduled

Keep personal use free and preserve MIT rights. Track independent clean-Mac acceptance, install, upgrades, backup and restore, offline use, revocation, uninstall, energy, storage loss and crash recovery. Review licensing, Developer ID signing, notarization, public binaries and automatic updates before distribution. Treat an App Store edition separately. Explore managed deployment, administrative controls and paid organizational support. See [distribution](DISTRIBUTION.md).

## Manual snapshot specification

The offline target planner groups eligible displays or app windows, records per-target skips and refuses ambiguous focus. It consumes simulated eligibility decisions. Offline revalidation now checks policy, focus and target lifetime tokens before save. It can only remove targets from the initial selection. Synthetic screen inventories now apply saved display, app, schedule and exclusion rules. App-only scope cannot authorize a desktop. Spanning windows are skipped conservatively. Offline inventory tracking now invalidates continuity after disappearance, changed lifetime evidence, ambiguous IDs or a failed scan. All three commands now use a single-use offline attempt with consecutive inventory scans, saved scope and final identity checks. Offline command receipts now group confirmed writes and separate failed writes from skipped targets. Offline cancellation stops subsequent writes. Only confirmed saves reach simulated OCR submission, with declined jobs retained in the receipt. Pending OCR jobs share two caller-triggered retry rounds per receipt. Duplicate jobs and reentrant submissions are suppressed. Offline receipts distinguish queued text extraction, waiting, active retries and exhausted retries while preserving save counts. Offline receipts now explain skips and failed writes by original display or window number without app names or titles. Offline settings now keep buttons and shortcuts independent, default both off and reject duplicate assignments and known conflicts. Simulated registration now preserves existing bindings on failure and supports swapping keys without reacquiring them. Offline shortcut dispatch rejects repeated and stale presses during reassignment, rollback and teardown. Offline shortcuts freeze eligibility at key-down and revalidate focus and identity before saving. Synthetic button dispatch checks visibility and pre-click scope. Synthetic tests now reject unverified controls, partial display exclusions and direct selection of control windows. Filter evidence must match the current scan, display and filter revision. Stale inventories fail before writing. Each subsequent write now requires a fresh scan. Simulated changes to controls and pause state stop affected writes without losing earlier results. Three eligible synthetic displays now cover mixed geometry, a failed middle write, control changes and mid-refresh cancellation. Invalid exclusion geometry fails closed. Offline manual snapshot tests now exercise one packed RGBA scratch buffer at a time with a 32 MiB cap. Proportional sizing now preserves native dimensions when possible and fits larger portrait, landscape and ultrawide inputs into the scratch budget. Native search highlighting matched 48 synthetic cases across four contrast settings at 4K, 5K and 8K fitted scales using small crops. ImageIO JPEG round trips at 0.80 and 0.60 retained all 48 target lines per setting. The Rust writer probe reproducibly missed four line matches at the fitted 8K scale. A bounded grayscale retry recovered three misses on small crops. The remaining muted dark 14-point line at quality 60 keeps the Rust probe failing. Contrast stretching did not improve the last miss. Thresholding and sharpening regressed other cases. The existing retry produced zero false highlights across 30 Rust negative crops. The engine OCR function returned all 48 expected word occurrences before compression with six negative crops clear. Saved-image highlighting still missed one line. Original OCR boxes covered all 48 typeset marker centers including the JPEG miss. A synthetic merge covered 240 of 240 marker centers and rejected five identity or dimension mismatches. The native source now supplements Vision matches only for a verified snapshot with a single eligible Apple OCR row. The production merge covered 240 of 240 synthetic centers. Copy repair now moves matching snapshot name and path together to retain OCR eligibility. Disposable browse-only tests verified the history route and recovery after a cached image disappeared. Local history rejects nearby substitutes. Native highlights now wait 120 ms for a stable selection. Offline cancellation checks passed. Timeline thumbnails now reserve two fetch slots and serialize decoding. A stalled queue test verified oldest displacement and prompt cancellation. A standalone thumbnail memory benchmark passed both small smoke modes. The comparison runner rejects nonfinite timings and checks pressure before and after each sample. Offline tests cover all 12 sample boundaries. The full synthetic comparison reduced median peak RSS from 39.19 to 18.11 MiB but raised batch time from 30.74 to 270.75 ms. Next measure time to first visible tile. The existing window ID and process ID checks alone cannot establish uninterrupted identity. Live commands, shortcuts, storage, OCR integration and permission and performance checks remain pending.

 Each command gets an independent, configurable global keyboard shortcut and an optional button that can be shown or hidden separately. Check for shortcut conflicts. Keep the controls out of the saved image. Pressing a button must preserve the target app and window that had focus immediately before the click.

| Command | What to save | Check before release |
| --- | --- | --- |
| Snapshot all screens | One image per eligible connected display, grouped as one moment | Exercise three displays, mixed resolutions, mirroring, unplugging and partial failures. |
| Snapshot active app | A separate image for every eligible window owned by the frontmost app across displays, grouped together | Test overlapping windows, multiple documents, sheets, background spaces and minimized windows. Report exactly which were skipped. |
| Snapshot focused window | One image of the specific window with keyboard focus | Preserve focus across a button click. If focus is ambiguous or changes during capture, ask the user to retry. Never substitute an entire display. |

A manual snapshot should acknowledge the press immediately, save the image locally and queue text extraction separately. Show the scope, saved count and any skipped targets. Never start continuous recording or audio as a side effect. Respect exclusions, pause, schedule, permissions, protected content and the user's selected scope. Require explicit setup before allowing a one-shot capture outside recording mode. Check for covered content before enabling capture of obscured windows. A window can reveal material a user could not see on the desktop. Document this before first use. Verify keyboard-only access, collisions and alerts on other monitors.

### Implemented in the workspace · Separate app windows

All or selected displays can now be combined with app restrictions. Each display cycles through eligible windows, checking one per second plus processing time. Identical frames are skipped for up to 30 seconds. Validate readability, overhead, application audio isolation and behavior when displays change before release. The manual snapshot commands above remain separate work.

### Next experiment · Capture windows as they change

Compare full displays, focused-window changes, and changes across all eligible windows. Start with the focused window and optional context snapshots on demand. Use [ScreenCaptureKit window filters](https://developer.apple.com/videos/play/wwdc2022/10156/) and record the owner, window ID within its lifetime, timestamp, display and focus. Group simultaneous windows for reconstruction. Distinguish captured windows from the user's attention. Avoid indexing unchanged content again. A single browser window can contain several contexts.

Test a synthetic workflow with the same phrase in a chat and a related document. Measure correct source attribution, search misses, irrelevant text, cross-window context and repeated text. Track median and 95th percentile key-to-save and key-to-search times, CPU, memory, energy, disk growth and audio dropouts across 1, 4 and 12 changing windows. Include an idle desktop, typing, video and monitor changes. Use the same content and resolution per comparison.

**First local measurement, December 18, 2026.** Run `swift screenpipeos/native/BenchmarkWindows.swift` on a Mac. The test creates fictional text in memory. Seven measured runs after two warmups gave these medians on one Mac.

| Work per change | JPEG encoding | Apple Vision fast text recognition |
| --- | ---: | ---: |
| One 1920 × 1080 image | 6.60 ms | 82.24 ms |
| One changed 960 × 540 window | 1.78 ms | 40.82 ms |
| Four 960 × 540 windows, processed separately | 7.91 ms | 140.28 ms |

The full image and four tiles contain the same number of pixels and text lines. The single changed tile contains one quarter as many. This isolates image processing. Live capture, accessibility text, change detection, search indexing, disk writes and thermal effects remain unmeasured. The engine can obtain text without running OCR. Do not extrapolate these timings into a frame rate or battery estimate.

## Earlier roadmap through 3.0

### Decisions

- Build meeting recall, evidence-linked search and reusable workflows together for 2.0.
- Integrate Google Calendar directly alongside Zoom. Keep local import available without an account.
- Use an editable agent prompt first. Add local Shortcuts for repeatable, well-defined actions once a user has reviewed the workflow.
- Target a source-only hobbyist release for 3.0. Keep personal use free forever. Explore paid organizational tools and support while preserving MIT rights to the public code. Keep App Store submission as a separate project.

## Historical proposed sequence

These are working weeks for planning, subject to the checks below and provider review. Each checkpoint produces a local demo and a short decision about scope before the next release.

| When | Milestone | Working demo and release check |
| --- | --- | --- |
| Now | 1.6 · Audio review | Filter mic and playback, retry an unindexed MP4, compare a Zoom VTT, confirm or remove a name, export a reviewed prompt. A brief test indexed both sources. Long sessions remain unverified. |
| Week 1 | 1.6.1 · Capture confidence | Trace speech through detection, segmentation, transcription and database write. Test synthetic speech, silence, speaker echo and headphones, then a separately approved hardware run. Both sources must be searchable after restart. Unplug devices and verify a disabled source stays off. Test a T9 disconnect, pause, display changes and migration from a synthetic 1.5 store. |
| Week 1–2 | 1.7 · Meeting inbox | Pair Google Calendar occurrences with Zoom recordings and nearby captures. Show match evidence, attendee list separately from speakers, time conflicts and missing permissions. Confirm, unlink, reconnect and delete imported metadata. Ship a fixture demo before connecting accounts. |
| Week 2 | 1.8 · Ask your history | Search by person, date, topic, source and app. Start with local retrieval. Every proposed answer, decision, action, owner and due date links to a replayable moment or says unknown. Evaluate with known answers, conflicting dates and absent evidence. |
| Week 3 | 1.9 · Teach a workflow | Select a time range or import a short screen video. Detect changes, extract text, deduplicate frames, show gaps, remove private fields and correct steps. Produce an editable playbook and an agent prompt with inputs, checks and approval points. Test two different runs of the same task. |
| Week 3–4 | 2.0 · Meeting to playbook | Demonstrate the blue-cover request end to end. Save and version a playbook, revise one step from its source, export a sanitized copy and dry-run with different input. No external action without a separate approval. |
| Week 4–5 | 2.1–2.5 · Repeat safely | Add a small library of reviewed local Shortcuts. Begin with file organization and document preparation. Preview targets and changes, detect collisions, record results and offer rollback where supported. Add speech/music classification and app-specific playback as optional experiments. |
| Week 5 onward | 2.9 · Distribution beta | Verify clean-machine install, first-run permissions, recording indicator, upgrades, backup and restore, revocation and uninstall. Test offline, low disk space, missing drives, crash recovery, energy use and account-free mode. Recruit external testers only after license clearance and explicit approval. |
| After beta | 3.0 · Source edition | Publish tested source and reproducible local build instructions. Check the dependency graph, consent guidance, home-only installation and recovery. Track independent clean-Mac acceptance separately. No public binaries. |

## Historical investigation notes

**Zoom and Google Calendar.** The checkout contains adapter definitions in `crates/screenpipe-connect/src/connections/`. The Zoom callback goes through an upstream service. Register project-owned clients and design a secure OAuth flow before any connection. Keep secrets out of the binary. Store user tokens in Keychain, allow disconnection, and request only the access needed to read selected events and transcripts. [Calendar scopes](https://developers.google.com/workspace/calendar/api/auth) · [Event fields](https://developers.google.com/workspace/calendar/api/v3/reference/events) · [Zoom meetings and transcripts](https://developers.zoom.us/docs/api/meetings/) · [Zoom scopes](https://developers.zoom.us/docs/integrations/oauth-scopes-granular/)

Match on meeting ID plus event occurrence and time overlap. A recurring join URL alone is ambiguous. Handle DST, late starts, parallel meetings, reschedules, cancelled events, missing recordings and duplicate imports. Never treat an invitation as proof of attendance or a speaker’s identity. Keep calendar titles, Zoom assertions, local transcript text and manual corrections separate.

**Screen recording to automation.** The 1.6 prompt starts from selected history moments. It does not parse arbitrary movies, infer hidden clicks or run an agent. For 1.9 use a local movie reader and OCR. Store timestamp references, present uncertain actions for correction, and require users to replace secrets with inputs. Treat on-screen instructions as untrusted data. Test on a synthetic recording that includes a misleading instruction and a missing confirmation. A local script should handle predictable transformations with preconditions. LLM interpretation belongs in the reviewed planning step.

**Experiment results.** The Swift test exported two ordered observations with IDs and a user edit. It omitted the superseded sentence. A separate local script copied a single fictional VTT file, verified its bytes, and stopped on an existing destination or ambiguous source. This exercised export and file behavior only. No LLM or Shortcuts runtime was evaluated. Next compare completion, corrections, time and unintended actions for a meeting recap and a file export using the same fixtures.

**Distribution.** Start the [component and signing review](DISTRIBUTION.md) in parallel with 1.7. Verify the app ID, Developer ID Application certificate, media codec and model terms, complete notices, hardened helpers, updater and notarization. Workspace builds support ad hoc or Apple Development signing. No release date depends solely on finishing the feature list.

## Decisions to revisit together

1. After 1.7, pick ten real questions that would justify using RewindRedo every day. Use fictional equivalents for regression tests.
2. After 1.8, choose the first recorded workflow to teach and decide whether local-only inference meets the accuracy target.
3. After 2.0, select the first approved Shortcut and decide which features need to work without internet. Keep cross-meeting voice enrollment and online song matching optional and separately reviewed.
4. After beta, identify which business needs justify a separate license or service, such as managed deployment or administrative controls. Keep personal use free.
