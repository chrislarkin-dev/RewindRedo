# Connect Google Calendar and Zoom

v1.8.0 · Build 9BB26EAB.010

**Setup plan.** Automatic sync is pending implementation. Meetings currently imports files locally. Creating registrations will not connect an account or start recording. Keep client files out of Git, chat and the history folder.

## What the account owner needs to do

1. Choose your Google account and Zoom host account. For a first test, use just the primary calendar and your own hosted meetings from the last 30 days. Confirm that your organization permits both integrations.
2. In [Google Cloud](https://console.cloud.google.com/), choose a project you control, enable the Calendar API, configure the OAuth consent audience and add your address as a test user if using External testing. Create a [Desktop app OAuth client](https://developers.google.com/identity/protocols/oauth2/native-app). Download the JSON privately. A suggested location is `~/Library/Application Support/RewindRedo/Integrations/google-client.json` with file permissions 0600. The app does not yet load it. Provide only the path.
3. In [Zoom Marketplace](https://marketplace.zoom.us/), create a user-managed General app. Under User Authorization enable [Use Public Client OAuth](https://developers.zoom.us/docs/integrations/PKCE/). Register the proposed desktop loopback URL `http://127.0.0.1:52936/callback`. Provide the public client ID and confirm the registered callback. Do not send a client secret, password, code, refresh token or recording URL.
4. Check [Zoom cloud transcription eligibility and settings](https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0064927). A calendar invitation does not give access to a recording. For transcript testing, use an authorized meeting with an existing cloud transcript. Sync will not enable recording.
5. Once the connectors are built, sign in to each service yourself and review the requested read permissions. A managed organization may require administrator approval.

## Implementation and verification

- Request [calendar.events.readonly](https://developers.google.com/workspace/calendar/api/auth) for the primary calendar. Add calendar list read access only for an optional picker. Expand occurrences using [Events.list](https://developers.google.com/workspace/calendar/api/v3/reference/events/list), follow every page, handle cancellations and reconcile the bounded window after a failed or expired sync. Do not log event contents.
- Start with [Zoom recording metadata](https://developers.zoom.us/docs/api/meetings/) using `cloud_recording:read:list_user_recordings`. Request `cloud_recording:read:list_recording_files` only if needed for individual recording details. Make transcript retrieval a separate choice. Skip video and audio downloads.
- Use a short-lived loopback listener, state validation and PKCE S256. Keep tokens in macOS Keychain per provider, account and app edition. Test token rotation, lost access, disconnect, revocation and local removal independently.
- Begin with a manual preview. Offer periodic read-only sync while the app runs after approval. Show last success, missing permissions and retries. Match Zoom IDs by occurrence and overlapping times. Leave ambiguous results for review. Never infer speaker identity from attendance.
- Test pagination, duplicates, recurring meetings, cancellations, time shifts, delayed transcripts, partial failures and reconnect with synthetic fixtures before live authorization.
