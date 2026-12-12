# Plans realtime release review

Reviewed the current-main baseline at `bb894a4e21fd823fdf775e1b83d2a65f186594f3` and the follow-up work on `perf/ably-sync-latency`.

## Resolved in the performance branch

- **Mandatory Google authentication:** The authorization-code + PKCE flow requests OpenID Connect `openid` and the narrow Drive `drive.appdata` scope. The server derives the Plans account key from Google's stable `sub`; it does not request email or profile. Drive permission IDs separately identify private realtime channels.
- **Account isolation:** Browser plan/cache keys are partitioned by a server-derived HMAC account key. Unassigned legacy storage is not imported or uploaded.
- **Realtime isolation:** Drive permission IDs map server-side to private account channels. Browser tokens are short-lived and subscribe-only; publish credentials remain server-side. Ably carries no plan content or Google tokens.
- **Device latency:** The sender publishes only after a successful Drive write. A clean receiving device reads the known Drive file directly instead of waiting for filename-search consistency. Connection startup overlaps SDK loading and token acquisition.
- **Conditional-update safeguard:** The client fails closed if it cannot read an ETag, and a browser regression covers that case. This is not yet proof that Drive API v3 exposes ETag through browser CORS or atomically enforces `If-Match` on multipart media updates; live verification remains a release gate.
- **Startup ordering:** Ably loads before Drive sync initialization, preventing the first authenticated restore from missing the realtime client.
- **SDK delivery:** The app uses Ably's documented v3 CDN alias, which stays on the v3 major line and receives compatible updates; it is not an unpinned cross-major URL.

## Remaining release gates

1. **Preview provider configuration is not verified.** The dedicated Preview OAuth client, Preview session key/origin, and Preview Ably key must be configured as branch-scoped Vercel Preview variables. Do not copy Production secrets. Register the exact Preview OAuth callback.
2. **Drive conditional-write behavior is unverified.** Confirm that the real Drive v3 media endpoint exposes a readable strong ETag in browser fetch and rejects a stale `If-Match` update with `412`, preserving the newer content. The official Drive v3 upload/update references do not document this precondition contract. If the test fails, add a server-side coordination mechanism before relying on multi-device writes.
3. **Real provider testing is still required.** Automated browser tests mock Google and Ably. Before release, test with two real browser profiles on the same disposable Google account, then a different account. Verify sign-in, refresh, sign-out, immediate sync in both directions, reconnect, and account isolation.
4. **Concurrent first-file creation remains a known race.** Google Drive permits duplicate filenames, so two devices creating the initial sync file at exactly the same time can create duplicates. The app detects multiple copies and refuses to overwrite them, preserving data, but an explicit coordination/recovery mechanism is still needed before broad production use.

## Automated verification

- GitHub Actions runs JavaScript syntax checks, Node regression tests, and Playwright browser tests.
- The browser suite covers responsive layouts, mandatory sign-in UI, account-key partitioning, cross-tab sign-out, Drive conflict handling, Ably notification flow, and ETag fail-closed behavior.
- These mocks prove application behavior, not live Google OAuth/Drive or live Ably network behavior.
