# RewindRedo test log

## v3.4.2 · Build 9BB3077B.039

The full workspace beta suite passed on Apple Silicon. Run `screenpipeos/scripts/verify-beta.sh` against the built app. Coverage includes signed component checks, source rules, synthetic media, restore with the original offline, speech, search, replay, editing, export, layout and security checks. Dummy engines exercised emergency shutdown and forced exit. Simulated samples exercised CPU, memory, missed readings and heartbeat limits.

The managed app remains browse-only. The freeze remains unexplained. No live source, combined capture, per-app tap, long session or second Mac is certified by this run.
