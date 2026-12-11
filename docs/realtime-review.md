# Plans realtime review
Reviewed main at bb894a4e21fd823fdf775e1b83d2a65f186594f3. The feature on current main is different from the earlier draft #23; this branch does not import that older implementation.

## Findings
1. **Release verification blocker — Preview OAuth is missing.** Vercel lists ABLY_API_KEY for Preview and Production, but all four Google Drive/session settings are Production-only. Scope GOOGLE_DRIVE_CLIENT_ID, GOOGLE_DRIVE_CLIENT_SECRET, PLANS_DRIVE_SESSION_KEY and PLANS_DRIVE_ORIGIN to the Preview branch, and register its exact callback with a Google OAuth test client. Do not copy production secrets or use production Drive data for smoke testing.
2. **High — Browser data isn't scoped to the Google account.** drive-sync.js uses fixed localStorage keys. After a disconnect, plan data stays in the same storage; connecting another Google account can upload it into a newly connected Drive. Partition the plan/cache keys by server-verified account and leave unassigned legacy data untouched unless explicitly imported. This is a launch requirement for the Google login branch.
3. **Medium — Concurrent cloud-file creation isn't serialized.** Two devices connecting to an empty appDataFolder can both create the singleton file. Duplicate detection fails safely but can halt sync. Move first-file creation behind a per-account coordination mechanism before broad use.
4. **Medium — Save concurrency lacks fail-closed behavior if an ETag is unavailable.** drive-sync.js has a check-then-write gap when the download returns no usable ETag. Verify live Google Drive conditional-write behavior before relying on this protection, then fail safely or serialize writes.
5. **Low — SDK asset and test boundary.** ably-sync.js uses a mutable major-version CDN URL, and the two-device tests mock the SDK. Pin and verify a reviewed artifact or use a pinned self-hosted build. Keep a real-provider smoke test for connection, task completion in both directions, reconnect, and isolation between Google accounts.

## Verified
- 17 Node tests passed. Drive browser regression passed at 320, 390, 1024 and 1440 px; it uses mocked Google and Ably.
- Server code uses ABLY_API_KEY only in API functions. Browsers get a short-lived subscribe-only JWT for an account-derived channel. Ably messages don't contain plan content. Keep the API key server-only and limited to the required channel namespace; rotate it if actually passed to a browser or published.
- Initial preview was deployed and marked Ready. Vercel protects the preview; application-level Google/Ably test with two real browsers is not verified. No merge or production change from this review.
