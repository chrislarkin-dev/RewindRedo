# RewindRedo audio

**v3.4.2 safety candidate.** Browse only. The managed build blocks live recording. Capture instructions below describe prior behavior or future acceptance work. Review the [staged recovery plan](ROADMAP.md) before any future hardware testing.

For setup see the [offline guide](Guide.html) and [release roadmap](ROADMAP.md).

v3.4.2 · Build 9BB37FBC.044

**First goal** — Find the moment someone made a decision, hear the original words, and see why a particular name was suggested. Keep everything local until a person explicitly opts into an integration.

## Separate window and playback capture

In Displays & apps choose all or selected displays. Turn on the app restriction and add running apps. In Hours & audio choose Off or Separate track per app. An app needs an eligible window. Each of up to four apps gets its own ScreenCaptureKit stream, mono sample buffer, local clip and playback source labeled by bundle ID. All tabs in that app can contribute audio. For example, put a lesson in Safari and play music in another app that is absent from the list. Audio has no microphone or whole-Mac fallback. Changes to window eligibility are sampled periodically. A change can discard the unfinished buffer. Keep audio off with schedules or blocked apps. Restoring settings turns audio off.

This path is experimental. Live app separation and stability are unverified. Keep recording off on the affected Mac. Hardware acceptance needs a separate authorized system with synthetic sources. Check two simultaneous lessons with overlapping speech, a third unselected music source, source exit and relaunch, display changes, sleep, shutdown and recovery of each clip.

## Core Audio process taps on hold

Training Mode and App + mic are disabled pending hardware investigation. Saved rules for those modes are rejected. The following describes the intended behavior after verification.

Training Mode disables screen and mic capture. App + mic keeps display rules and a separate microphone track. Both choose a Core Audio playback bundle ID on macOS 14.4 or newer. All output processes sharing that exact ID are eligible. An app may use a helper ID, and browser tabs may share it. Use a separate player for unrelated music. Closing a source must never enable global playback. Confirm isolation, permissions, restart behavior and device changes with authorized, disposable examples before relying on it.

Mic and playback can now retain the same words independently. Exact replays of a transcript for one clip remain deduplicated. Health gives priority to playback clips marked transcribed but missing text. Local retry remains manual in Browse only.

### Proposed song markers

Start with a user-selected clip. If it matches, show the title and artist beside the time in the local recording. Distinguish the detection time from the offset within the song. A later opt-in experiment could mark songs automatically during a chosen session, combining repeated matches into one timeline entry. Keep it off by default. Never expand the selected audio scope to recognize music that Training Mode excludes. A recording can contain music and speech together, so a song match must never remove a transcript.

## Earlier milestones

The app requests local Whisper Tiny transcription when audio is enabled. Search **Transcripts**, play the clip and, if the engine detected a speaker group, choose **Save label** or **Find speaker**. A saved name applies to that entire group across history. Clear the name to remove it. A group can contain mistakes. No Zoom or music service is connected by this workflow.

The installed engine transcribed generated speech about a Monday meeting and a blue folder with only a punctuation difference. Reproduce the file test with `python3 screenpipeos/scripts/verify-installed.py ~/Applications/RewindRedoDev.app --speech` using the cached Whisper Tiny model. It uses an isolated test store and does not turn on the microphone. The v1.7 hardware check indexed both audio sources in an isolated store. In v2.2 the optional clip classifier identifies likely speech or music in a local file. Synthetic speech, music and silence are covered by the verify-sounds.py test. Real mixed audio and device changes still need testing.

For an authorized recording, stop the engine and open **Capture settings**. Use All or Selected displays, turn off conditions, blocks and hours only if appropriate, then opt into microphone and system audio. The original Mac playback and Both settings include whole-Mac output regardless of display. Save and confirm recording. Under **Health**, distinguish a running pipeline from indexed transcripts. Choose **Stop engine** to finish. Keep privacy rules enabled if you need them. Login, app matching and a timed schedule do not start audio automatically.

## Build in this order

| Priority | User-facing result | Acceptance check |
| --- | --- | --- |
| 1. Live reliability and source filters | Separate Mic and Mac playback rows, per-source health, missing-device warnings and an optional higher-accuracy local model | Use consented test speech with distinct phrases in each path. Test headphones, speakers, silence, overlapping speech, reconnect and stop. Check correct timestamps, duplicate rate, search after relaunch, and whether audio exists without text. |
| 2. Import a Zoom transcript | Drop a VTT file onto a meeting. Review proposed names with timestamp, matched words and replay. No Zoom login required. | Align at least several distinctive phrases across the meeting, estimate clock offset and drift, and abstain on ambiguity, overlap, generic replies, absent names or shared microphones. Keep imported and local text separately. Confirm or undo labels for that meeting only. |
| 3. Separate calls from media | Label segments by input, app and content. Filter to likely Zoom speech, room mic, music, mixed or unknown. | Test a podcast, a song shared inside Zoom, simultaneous room speech and system playback, browser meetings and speaker echo. Do not force a name or delete raw audio based on classification. |
| 4. Identify a song | An explicit **Identify this song** action on a chosen clip opens a title, artist and link when available. | Test a match, no match, speech over music and offline failure. Avoid continuous recognition. Respect the no-audio rules and review catalog terms before storing metadata. |

## How to distinguish the sources

Keep source and content separate. A mic hears a room, including loudspeakers. Zoom output can carry speech, music and shared video. A browser process can contain multiple tabs. Store the observed input or output device, any verified app and a separate content estimate. Mark likely echoes by comparing time-aligned tracks. Keep an uncertain category.

The engine already records the audio device and input flag. The shared history projection currently maps the device into the app-name field. Expose source explicitly in both clients. For app-level output, evaluate [Core Audio process taps](https://developer.apple.com/documentation/coreaudio/capturing-system-audio-with-core-audio-taps) on supported systems. Use [SoundAnalysis](https://developer.apple.com/videos/play/wwdc2021/10036/) for local speech and music classification. A speech classifier cannot distinguish a recorded presenter from a live participant on its own.

## Zoom options

- **Local import first.** [Zoom cloud transcripts](https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0064927) have timestamped VTT cues. Use names when present. A transcript can be useful without retaining any local audio. Display reported names as Zoom labels, never as verified identity. Retain the source and make every attribution reversible.
- **Better evidence for overlapping voices.** When authorized and configured, [Zoom can record individual audio files](https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0064676). A shared room can still have several people on one device.
- **Automation later.** Request the minimum [Zoom API access](https://developers.zoom.us/docs/api/meetings/) for approved cloud transcripts, with a disconnect and delete option. [Zoom RTMS](https://developers.zoom.us/blueprints/meeting-transcript-quickstart/) is a separate live option with speaker and time information. Verify the account’s permissions, costs and participant notices before connecting.
- **Plan cross-meeting recognition separately.** First keep names on meeting segments, separate from global group labels. Persistent voice profiles would require explicit enrollment, review of consent and retention obligations, encrypted storage, correction and deletion. Do not infer consent from a participant’s presence.

## Song identification

[ShazamKit](https://developer.apple.com/shazamkit/) can match an acoustic signature against a catalog. Apple says the original audio is not shared. Make the online lookup opt-in. Enable the [App ID service](https://developer.apple.com/help/account/services/shazamkit/) before integration and follow [Apple’s content and linking terms](https://developer.apple.com/support/terms/apple-developer-program-license-agreement/). For a wholly offline option, a custom catalog needs reference recordings and rights to use them. It can only recognize what it contains.

These are proposed features. No account authorization, third-party lookup or voice enrollment happened during the verification.
