# Help improve RewindRedo

Our goal is a Mac app that stays free forever for personal use. A useful contribution can be a clear bug report, a correction to the offline guide or a small improvement that makes a recording easier to understand.

## Try the app without recording

1. Build the Mac app using the [README](../README.md). Keep capture off.
2. Select **Try a fictional design review** on the welcome screen. You can also open [the fictional cover review](../screenpipeos/docs/example-playbook.json) in Steps from your checkout. The example references fictional sources and contains no media.
3. Choose Review playbook. Type “green” as the test input, then try “blue”. Check that the original stays unchanged. Close without saving or creating any files.
4. [Tell us where you got stuck](https://github.com/chrislarkin-dev/RewindRedo/issues/new/choose). Include what you tried, what happened and what you expected.

## Protect everyone in your recordings

GitHub Issues and pull requests are public. Use invented names, generated speech and synthetic screens. Never attach a real recording, private calendar, transcript, database, credential, raw log or unreviewed support report. Avoid disclosing confidential client details in filenames, paths or screenshots. If a problem involves a vulnerability, check the repository’s Security tab for a private reporting option before sharing any details.

## Send a change

- Search existing issues before starting. For larger ideas, describe the everyday task and what should remain private.
- Work from a fork of the public main branch. Keep each pull request focused and explain how to reproduce the behavior with fictional data.
- Preserve local operation and explicit recording consent. Avoid automatic uploads, changes to recording defaults or new account requirements.
- Include tests and update the offline guide when behavior changes. Report your macOS version, the commands you ran and any gaps. Never assume someone else has granted screen or microphone access.
- Only contribute material you have permission to share under the repository’s [license](../LICENSE.md). Identify any new dependency and its license.

For a lightweight first check, run `node screenpipeos/web/tests/security-unit.mjs`. Mac contributors can test the install destination without installing anything using `python3 screenpipeos/scripts/verify-destination.py`. The synthetic sound and movie tests use NumPy and Pillow respectively, plus the Mac build tools and FFmpeg.

Treat each other with respect. Describe the behavior you saw and help the next person reproduce it safely.
