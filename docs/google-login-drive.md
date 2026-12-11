# Google sign-in and automatic Drive storage

This branch is based on the realtime review branch. The single Google sign-in button starts the existing authorization-code flow (state, PKCE, server-side token exchange). The app opens only when an authenticated Drive session identifies the selected Google account. Drive uses its existing app-specific folder and realtime uses the same account identity. There is no form, separate Drive setup inside Plans, or database.

Plans caches its data by an opaque, server-derived account key. Existing unassigned browser storage is left intact and not imported automatically; progress already synced to Drive loads when the same account reconnects, provided the OAuth client belongs to the same Google project. A separate OAuth project should be used for isolated Preview tests. On rollout, sessions issued before this change must sign in once to bind the browser to the verified account.

In Vercel Preview, configure the four branch-specific Google Drive settings listed in the realtime review and register the exact Preview callback. Never send secret values in chat. Preview and production should stay separate. Use two browser profiles and a disposable test account, then verify that a different account never sees either profile's stored progress.
