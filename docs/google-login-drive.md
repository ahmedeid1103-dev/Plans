# Google sign-in and automatic Drive storage

Plans uses one Google authorization-code flow with PKCE and two scopes: OpenID Connect `openid` for authentication, and `drive.appdata` for the app-specific storage folder. The server obtains the stable Google subject (`sub`) from Google's UserInfo endpoint and derives the Plans account key from it; it does not request the user's email or profile. The Drive permission ID separately identifies the private Ably channel used for realtime notifications.

The browser opens only after the server has issued an encrypted, HttpOnly session cookie. The refresh token remains server-side in that cookie; browser JavaScript receives only short-lived Drive access tokens. Plan storage keys are partitioned by the server-derived account key. Existing unassigned browser storage is left untouched and is never uploaded automatically.

Google Drive remains the source of truth. Ably sends only a content-free notification after a successful Drive write; receiving devices fetch their own authorized Drive copy. Preview and Production must use separate origins, session keys, Google OAuth clients, and Ably credentials. Never paste secret values into chat or commit them.

For Preview verification, use a dedicated test Google OAuth client and a disposable account in two separate browser profiles. Verify login, reload/session restore, sign-out, same-account sync in both directions, unsaved-draft protection, and isolation from a different Google account before release.
