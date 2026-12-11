# Instant sync in Plans
The source of truth stays in Google Drive's app data folder. After a Drive write succeeds, the server publishes only a `progress-changed` notification to Ably. Open browsers with the same Drive account receive it over Server-Sent Events and fetch their own authorized Drive copy. No plan content, account email, or Google token is sent to Ably. Existing conflict protection and the periodic fallback remain in place.

## Preview setup
1. Create a dedicated Ably app (the Free plan works for testing). In its dashboard use an app API key scoped to the `plans:*` channel namespace with publish and subscribe capabilities.
2. Set `PLANS_ABLY_API_KEY` as a **Sensitive**, branch-scoped **Preview** variable in Vercel. Never put it in browser code, a commit, a screenshot, or a chat. Configure a separate test Google OAuth client and session key for that Preview domain using [the OAuth guide](google-drive-oauth.md). The existing `drive.appdata` scope is sufficient.
3. Use one test Google account in two separate browser profiles. Keep both Plans pages open. Check off a disposable demo task on A; it should appear on B without clicking, refreshing, or waiting for the periodic check. Repeat B → A. Verify a different account does not receive the same notifications and an unsaved draft isn't overwritten.
4. Leave production unchanged until the real two-browser verification passes. If enabled in production, use separate provider credentials.

The browser receives a short-lived subscribe-only token scoped to one server-derived channel. Both subscription and publish endpoints require the existing Plans Drive session and correct app origin. Disconnect closes the stream. Missing provider configuration falls back to the existing timer.
