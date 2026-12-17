# RewindRedo through 3.0

v2.9.3 · Build 9BB29106.024

**Development status** — The [source beta](BETA.md) adds an offline welcome demo, nested code checks and quit warnings. Local search, manual meeting links, movie drafts, playbook revisions, document previews, sound classification, rule backups, drive checks and a private support report are available in source. The first-run [community example](../../.github/CONTRIBUTING.md) uses fictional data. [Direct sync](SYNC.md) needs client registrations, implementation and consent. The hobbyist track publishes source only. Clean-machine acceptance remains open. Signing and binary distribution are deferred.

The product test for 2.0 is a single request. “Find the meeting where we approved the blue cover, show the evidence, and draft the process for doing it again.” By 3.0 another Mac owner should be able to do this without a terminal, a developer account or access to our checkout.

## Decisions

- Build meeting recall, evidence-linked search and reusable workflows together for 2.0.
- Integrate Google Calendar directly alongside Zoom. Keep local import available without an account.
- Use an editable agent prompt first. Add local Shortcuts for repeatable, well-defined actions once a user has reviewed the workflow.
- Target a source-only hobbyist release for 3.0. Keep personal use free forever. Explore paid organizational tools and support while preserving MIT rights to the public code. Keep App Store submission as a separate project.

## Proposed sequence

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

## Start these investigations now

**Zoom and Google Calendar.** The checkout contains adapter definitions in `crates/screenpipe-connect/src/connections/`. The Zoom callback goes through an upstream service. Register project-owned clients and design a secure OAuth flow before any connection. Keep secrets out of the binary. Store user tokens in Keychain, allow disconnection, and request only the access needed to read selected events and transcripts. [Calendar scopes](https://developers.google.com/workspace/calendar/api/auth) · [Event fields](https://developers.google.com/workspace/calendar/api/v3/reference/events) · [Zoom meetings and transcripts](https://developers.zoom.us/docs/api/meetings/) · [Zoom scopes](https://developers.zoom.us/docs/integrations/oauth-scopes-granular/)

Match on meeting ID plus event occurrence and time overlap. A recurring join URL alone is ambiguous. Handle DST, late starts, parallel meetings, reschedules, cancelled events, missing recordings and duplicate imports. Never treat an invitation as proof of attendance or a speaker’s identity. Keep calendar titles, Zoom assertions, local transcript text and manual corrections separate.

**Screen recording to automation.** The 1.6 prompt starts from selected history moments. It does not parse arbitrary movies, infer hidden clicks or run an agent. For 1.9 use a local movie reader and OCR. Store timestamp references, present uncertain actions for correction, and require users to replace secrets with inputs. Treat on-screen instructions as untrusted data. Test on a synthetic recording that includes a misleading instruction and a missing confirmation. A local script should handle predictable transformations with preconditions. LLM interpretation belongs in the reviewed planning step.

**Experiment results.** The Swift test exported two ordered observations with IDs and a user edit. It omitted the superseded sentence. A separate local script copied a single fictional VTT file, verified its bytes, and stopped on an existing destination or ambiguous source. This exercised export and file behavior only. No LLM or Shortcuts runtime was evaluated. Next compare completion, corrections, time and unintended actions for a meeting recap and a file export using the same fixtures.

**Distribution.** Start the [component and signing review](DISTRIBUTION.md) in parallel with 1.7. Verify the app ID, Developer ID Application certificate, media codec and model terms, complete notices, hardened helpers, updater and notarization. The current signature is ad hoc. No release date depends solely on finishing the feature list.

## Decisions to revisit together

1. After 1.7, pick ten real questions that would justify using RewindRedo every day. Use fictional equivalents for regression tests.
2. After 1.8, choose the first recorded workflow to teach and decide whether local-only inference meets the accuracy target.
3. After 2.0, select the first approved Shortcut and decide which features need to work without internet. Keep cross-meeting voice enrollment and online song matching optional and separately reviewed.
4. After beta, identify which business needs justify a separate license or service, such as managed deployment or administrative controls. Keep personal use free.
