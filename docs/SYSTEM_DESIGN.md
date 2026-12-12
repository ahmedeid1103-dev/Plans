# Plans system design · Phases 0.1 and 0.2

The [approved amendment to #26](https://github.com/ahmedeid1103-dev/Plans/issues/26) sets the direction. This review expands the local Phase 0 documentation at `5e47b9d0b3d0ae94204b2c89d621de70c172b50c` on docs/plans-system-design. The application baseline is main `0e54e8d8937f55d5e36d6b61258d025e4bda76d8`.

|Responsibility|Implemented today|Approved direction, pending implementation|
|---|---|---|
|Application|Static HTML, CSS, global scripts, Vercel functions|Next.js App Router, React, strict TypeScript, Tailwind v4, shadcn/ui with Base UI and Lucide React|
|Identity|Google OAuth, UserInfo and encrypted Drive session|Google OIDC, verified subject and revocable application session|
|Durable data|Drive App Data and account-scoped local copy|PostgreSQL as sole authority. Neon preferred. Scoped browser cache and guarded drafts. Drive extraction and temporary recovery only.|
|Realtime|Browser triggers server notification after Drive write|Committed SQL outbox triggers server notification. Peers refresh through authorized API.|

Review the [provider ADR and relational model](ADR-001-storage.md), [account cutover and rollback](DRIVE_CUTOVER.md) and [visual proposals](preview/README.md). Success means preserving IDs, edits, progress, bilingual deep links and drafts through account cutover, with no unguarded stale overwrite or tenant leakage. These are proposals. Next.js implementation has not started.

## Current system

```mermaid
flowchart LR
  User --> Page["Static HTML and global JS"]
  Page <--> Local["Account partition in localStorage"]
  Page --> API["Vercel CommonJS functions"]
  API --> Google["Google OAuth and UserInfo"]
  API --> About["Drive about"]
  Page <-->|"Bearer token and v3 snapshot"| Drive["Drive appDataFolder"]
  API -->|publish| Ably["Ably Pub/Sub v3"]
  Ably -->|signal| Page
```

[HTML](../index.html) sets initial language and direction before paint. Classic scripts execute in order: plans-auth → i18n → data → nextjs-plan → model → locale → views → app → ably-sync → drive-sync. The shell is gated, but scripts and seed content download before authentication completes. [Views](../views.js) build HTML strings with inline SVGs and bind events against [app](../app.js) globals. App owns plans, raw snapshot, dirty/unsaved flags, selection, return hash and focus. Home is the default for empty or unknown hashes. A plan ID after # opens Detail. Editor is transient, with values held in DOM fields. Hash changes and exit guard dirty drafts. Storage events flag competing writes. A successful account check loads, persists if ready, routes and reveals the shell. Drive separately waits on the same promise.

Static hosting serves the browser assets. A plain local HTTP server cannot implement the three API functions. There is no package manifest or framework build. [README](../README.md) describes hosting. [Prior review](REVIEW.md) records historical risks, including persistence and focus issues now covered by regressions. [Design system](DESIGN_SYSTEM.md) describes earlier styling. Current code and captures take precedence.

### Feature inventory and acceptance trace

Each row gives the requirement, current source, persistence and dependency, proposed owner, and evidence to retain. Test names below correspond to [the existing suites](../tests). Future acceptance requires equivalent results on the built app.

|Requirement and status|Current source and state|Target owner|Evidence or gate|
|---|---|---|---|
|Google gate, restore and logout · present|plans-auth.js + drive-auth, cookies and tab signal|SessionGate / SessionService|drive-auth + login-browser, live account swap|
|Library, search, filter, create, edit, duplicate, delete · present|app.js, views.js, transient filters, scoped v3 via Drive|Library, PlanEditor, plan commands|browser, model, add save/cancel round trip|
|AI and TWF tasks, resources, reset, progress · present|data.js, nextjs-plan.js, views.js, v3 and external links|Roadmap, progress selectors|model + browser, compare task IDs and hrefs|
|Language, focus, swipes and direction · present|index.html, i18n.js, locale.js, styles.css, app.js, global language key|LocaleProvider, LanguageSwitch|browser and 30 captures below|
|Validation, migration, stale and failed saves · present|model.js, scoped localStorage|SnapshotCodec / SQL repository|model + browser, fixture equality|
|Restore, queue, conflict actions · present|drive-sync.js, scoped baseline, Google API|SyncCoordinator / SQL repository|legacy drive-browser + cutover and CAS tests|
|Channel isolation, reconnect, fallback · present|ably-sync.js, api/ably-*.js, ephemeral JWT|SignalClient / RealtimeService|ably-auth, ably-startup, drive-browser + live peer trace|
|Theme, confirmed JSON import/export, phase collapse · historical and requested|[94ad1f9](https://github.com/ahmedeid1103-dev/Plans/tree/94ad1f99eb3ddc8df066a8a575d00672eaa2a13d) app.js and views.js, file and UI preferences|BackupService, Theme, PhaseDisclosure|recover contract and cross-browser cases, validate before replacing|
|Local fonts and alternate layouts · historical|[d82f63e](https://github.com/ahmedeid1103-dev/Plans/tree/d82f63e5073363581b12de08dfd538b98bac405f) font files and licenses|font loader / tokens|bilingual visual approval pending|
|App Router, strict TS, Tailwind v4, shadcn and Lucide · requested, absent|no runtime or config on main|proposed modules below|production build, rendered components and CI|
|Duplicate recovery and stronger identity checks · proposed|no automatic repair or ID-token verifier|coordination and identity services|separate decision and failure tests|

### Records and compatibility

[Model](../model.js) trims strings and projects validated fields. A single set enforces unique IDs across all levels, 1–160 ASCII letters, digits, underscores or hyphens. Keep order and existing IDs. Seed phase IDs use plan ID plus `-phase-i`, tasks use `-task-i-j` with zero-based indices. Copy generates all new IDs and clears completion.

|Record|Fields and limits|
|---|---|
|Snapshot|JSON `{version:3,plans:[...]}`, 0–500 plans|
|Plan|id, required title 120, category 40, description 280, optional intro 1500, duration 60, link 1000, unit courses or default tasks, 1–100 phases|
|Phase|id, required title 120, time 100, practice 1000, 1–200 tasks|
|Task|id, required title 240, description 500, resourceUrl 1000, done only for boolean true|

Nonempty URLs must parse as HTTP(S) and serialize via URL.href. Test encoded Unicode length after normalization. AI has 12 Academy courses. nextjs-plan.js supplies 14 weeks and 70 TWF tasks. [Locale](../locale.js) translates own dictionary entries for unchanged seeds matched by ID and original value. User content stays literal.

Keys use `plans-account:<accountKey>:` plus `plans-app-v1`, `plans-drive-snapshot-v1` ({id,version,digest}) and `plans-drive-remote-version-v1` (id:version). A media-only restore may clear version while retaining ID and digest. Missing local data starts from seeds and reads scoped plans-preview-v1 flags. V1 drops only exact untouched former samples. V1/V2 append missing nextjs-twf once. V3 respects deletions. Never claim unscoped records automatically. Cloud normalization accepts only v3. Preserve incompatible copies for explicit recovery. Invalid local JSON blocks persistence, unavailable storage offers retry, and a raw-value mismatch blocks a stale writer. Read/compare/set is not atomic across tabs.

## Current identity, API and privacy

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as drive-auth
  participant G as Google
  B->>S: POST session and token in parallel
  alt No session
    S-->>B: 401, show sign-in
    B->>S: POST connect
    S-->>B: Flow cookie and consent URL
    B->>G: Consent with state and S256 challenge
    G->>S: GET callback with code and state
    S->>G: Exchange with verifier, read UserInfo and Drive permission ID
    S-->>B: 303, expire flow and issue session on success
    B->>S: Restart session and token checks
  end
  S-->>B: Account key and separate short-lived access result
  B->>B: Gate local data by session, require matching key for Drive
```

[Auth client](../plans-auth.js) accepts only the Google accounts origin for consent. [Server](../api/drive-auth.js) requests offline access with account selection, consent, openid and drive.appdata. Independent random state and verifier, timing-safe state comparison, PKCE S256, both granted scopes, refresh token, UserInfo sub and Drive permission ID are required. Account key is hex HMAC-SHA256 over plans-account:origin:sub. Channel is plans: plus HMAC over origin:permissionId. Changing the key or origin can orphan the local namespace and separate peers. Plan key rotation and recovery before changing either.

**Identity gap.** The server consumes UserInfo. It does not verify an ID token's signature, audience, issuer, expiry or OIDC nonce. The nonce helper generates state and verifier. If adopting ID tokens, bind a separate random nonce to the flow, verify with a maintained verifier against trusted Google keys, pin algorithms, issuer, audience and authorized party, check times and nonce, match sub to UserInfo, reject replay and test wrong claims before issuing cookies.

### Current wire contracts

JSON responses except redirects and 204. POST actions need no payload. Preserve no-store, exact HTTPS host and POST Origin, and separate Set-Cookie fields. Drive also sets no-referrer. Errors use `{error:code}`. Drive checks configuration (503 not_configured), host (403 wrong_host), then callback exception to POST, 405 method_not_allowed, 403 wrong_origin and 404 unknown_action for unknown POSTs.

|Path and method|Success and side effects|Failure|
|---|---|---|
|POST /api/drive-auth?action=connect|200 {url}, issue flow for 600s|common checks|
|GET /api/drive-auth?action=callback with code,state|303 /?drive=connected, expire flow and set session|303 /?drive=not-connected for failed checks or /?drive=unavailable on exception, expire flow|
|POST /api/drive-auth?action=session|200 {accountKey}, 64 lowercase hex|401 not_connected if missing/invalid key|
|POST /api/drive-auth?action=token|200 {accessToken,expiresIn,accountKey}, rotate session on replacement refresh token with remaining lifetime|401 not_connected if absent or invalid_grant (expire session on invalid_grant), 502 temporarily_unavailable|
|POST /api/drive-auth?action=disconnect|200 {connected:false}, expire all three cookies|common checks|
|POST /api/ably-token|200 {token,channel}, HS256 JWT, 900s, exact channel subscribe only, client ID and revocation key|shared Ably checks|
|POST /api/ably-publish|204 empty, fixed progress-changed event with data changed|shared checks or 502 realtime_unavailable|

[Token](../api/ably-token.js) and [publish](../api/ably-publish.js) check method 405 method_not_allowed, authorized host/session 401 not_connected, origin 403 wrong_origin, key 503 realtime_not_configured and context 503 realtime_identity_unavailable. Both can rotate session and set live cookies. Reuse the session channel for 600s, then a refresh-bound live cache, otherwise refresh and re-read Drive about. Preserve client identity across refresh. Never take channel or content from a caller.

Cookies `__Host-plans-drive-flow`, `__Host-plans-drive-session`, `__Host-plans-drive-live` use Path=/, Secure, HttpOnly, SameSite=Lax, no Domain, Max-Age and internal expiry. AES-256-GCM binds origin and cookie name as additional data. Session lifetime capped at 90 days or shorter provider lifetime. Live cache lasts 600s. Clear with zero age. SameSite complements state and origin checks. Disconnect clears local cookies, not provider grants or already-issued JWTs. A change to plans-google-session-changed-v1 locks signed-in peers and disconnects Ably. Storage denial can suppress that signal.

Keep GOOGLE_DRIVE_CLIENT_SECRET, PLANS_DRIVE_SESSION_KEY and ABLY_API_KEY server-only. Configure GOOGLE_DRIVE_CLIENT_ID and PLANS_DRIVE_ORIGIN per environment. Never log cookies, callback queries, identifiers, bearer tokens, plan text or URLs. Browser JS can read the short-lived access token, subscription token and cached plans. Partitioning is not encryption. Mitigate XSS with text rendering, URL validation, restrictive CSP and reviewed SDK delivery. On account change abort outstanding reads, writes and retries, invalidate the generation, clear memory, recheck session on resume and prevent stale responses from rendering. Test concurrent token rotation and disconnect. See [OAuth](google-drive-oauth.md) and [sign-in](google-login-drive.md).

## Synchronization today

```mermaid
sequenceDiagram
  participant A as Writer
  participant D as Drive
  participant S as Plans API
  participant R as Ably
  participant B as Peer
  A->>A: Persist validated account snapshot
  A->>D: Find file, compare version and media digest
  alt Safe update
    A->>D: Recheck version, PATCH with If-Match
    D-->>A: New file metadata
    A->>A: Remember digest and revision
    A->>S: POST ably-publish
    S->>R: progress-changed
    R-->>B: changed
    B->>D: Fetch authorized media
    B->>B: Validate, check draft and raw snapshot, apply or signal conflict
  else Divergent or missing precondition
    A->>A: Preserve copies and surface conflict or error
  end
```

[Drive](../drive-sync.js) coalesces token requests, refreshes 60s early and locks on auth 401 or account mismatch. Startup consumes the speculative token. Sign-in permits create, ordinary restore prefers a warm read. One sync runs at a time, queued save precedes queued pull. Local persistence and cloud acknowledgement are separate. An open session can retain offline edits locally. Startup needs a session check. Failed initial authorization can leave polling inactive until retry or reload.

- Search appDataFolder for untrashed plans-sync-v1.json. Compare file ID and version, SHA-256 of normalized JSON and remembered base. A known-clean warm or signaled client can GET media directly. Missing media falls back to discovery. Signaled metadata can also use ID. Matching version plus digest skips download. Equal copies refresh baseline.
- Clean or pristine local copy accepts remote only when raw storage is unchanged, editor closed, snapshot ready and no dirty or unsaved state. Remote unchanged with local edits needs upload permission, a second version check and current raw bytes. PATCH multipart with the media ETag. Missing token stops, 412 reports retry. A changed raw snapshot can queue another save.
- Both changed means explicit conflict. Loading Drive or overwriting cloud requires confirmation and a fresh read. Cancel preserves both. A missing previous file blocks recreation on the create path. First create uses multipart POST. Multiple discovered files halt sync. Direct reads can miss duplicates until discovery.
- [Ably](../ably-sync.js) starts SDK and authorization together, guards connection attempts by generation, checks channel on renewal and reconciles after subscription and reconnect gaps. Failed setup retries after 30s. A successful write triggers best-effort server publish. Ordering is enforced by the client, the endpoint cannot attest a Drive write. Rate-limit hints and coalesce reads. Visible, online, idle clients check every 15s and on focus/visibility after 2s. Online events also trigger sync. Publish failure never undoes the Drive write.

**Legacy Drive checks only, before cutover.** Using isolated disposable profiles, read the same revision twice, check browser CORS exposes a strong ETag, write A, submit stale B, require 412 and re-read A unchanged. If unsupported, freeze risky legacy writes and require explicit reconciliation before extraction. Concurrent initial searches may both create. Propose single-writer initialization, repeat discovery, freeze on duplicates, validate and preview both with timestamps and differences, preserve originals, require explicit choice and verify the selected revision before any separately approved cleanup. No automatic newest-wins. See [realtime review](realtime-review.md).

## Visual audit of current main

Baseline evidence only. Compare with the [rendered proposal gallery](preview/README.md).

Local Playwright server from tests/browser.cjs, Chrome 159.0.8154.58, fresh contexts, 900 CSS px tall, default light appearance. A synthetic account opened bundled data. External requests were blocked during capture. Each row follows Home → AI → Edit, top viewport only. Reviewed all 30 rendered PNGs together by screen. No document-width overflow measured. Menu and focus behavior also use the separate regression assertions. No dark theme on this baseline.

|Width|English|Arabic|
|---|---|---|
|320|[home](phase0/en-320-home.png) · [roadmap](phase0/en-320-roadmap.png) · [editor](phase0/en-320-editor.png)|[home](phase0/ar-320-home.png) · [roadmap](phase0/ar-320-roadmap.png) · [editor](phase0/ar-320-editor.png)|
|390|[home](phase0/en-390-home.png) · [roadmap](phase0/en-390-roadmap.png) · [editor](phase0/en-390-editor.png)|[home](phase0/ar-390-home.png) · [roadmap](phase0/ar-390-roadmap.png) · [editor](phase0/ar-390-editor.png)|
|768|[home](phase0/en-768-home.png) · [roadmap](phase0/en-768-roadmap.png) · [editor](phase0/en-768-editor.png)|[home](phase0/ar-768-home.png) · [roadmap](phase0/ar-768-roadmap.png) · [editor](phase0/ar-768-editor.png)|
|1024|[home](phase0/en-1024-home.png) · [roadmap](phase0/en-1024-roadmap.png) · [editor](phase0/en-1024-editor.png)|[home](phase0/ar-1024-home.png) · [roadmap](phase0/ar-1024-roadmap.png) · [editor](phase0/ar-1024-editor.png)|
|1440|[home](phase0/en-1440-home.png) · [roadmap](phase0/en-1440-roadmap.png) · [editor](phase0/en-1440-editor.png)|[home](phase0/ar-1440-home.png) · [roadmap](phase0/ar-1440-roadmap.png) · [editor](phase0/ar-1440-editor.png)|

|Surface|Observed behavior|Proposed response|
|---|---|---|
|Header|Mark stays left, Drive and EN / ع stay right. At 320 each language button is 40×44 with 13px text. Arabic glyph looks smaller in the thumb.|Keep physical LTR group, widen each hit area to 44px, optically center ع independently. Preserve drag, cancellation, pressed state and keyboard arrows.|
|Home|At 320 the TWF metadata wraps and the mixed-script title breaks before TWF in Arabic. At 390 more metadata fits. At 768 the longer summary stretches both cards. At 1440 search spans an empty third column.|Bound search and grid to the same reading width. Keep course names together where space permits. Align progress without padding short descriptions to a fixed height.|
|Roadmap|320 Arabic title is 60px tall versus 30px English at 26px. First task label grows from 75 to 102px. At 390 and 768 a tall progress block and reset at zero precede tasks. At 1024/1440 the rail mirrors, but English subtitles sit at the far opposite edge of Arabic rows.|Condense progress on narrow screens. Keep bilingual names in one reading group. Use full label activation around the 18px box.|
|Editor|320 title input is 236×43 English, 236×45 Arabic at 13px. Long URL is partly out of view. Overview text scrolls inside its box. Arabic labels frame raw English seed values. Wider forms expose phase removal before much task content.|Grow textareas, show a URL preview, group fields by purpose and move destructive actions into contextual menus. Preserve literal values.|

[CSS](../styles.css) layers overrides over light system fonts, Tahoma/Arial fallback and 1.75 Arabic body leading, with #35634d accent and tinted phase headers. Glyphs render, but dense Arabic secondary lines compete with heavy headings. Actual fallback faces vary by device. Test physical keyboards on touch devices because coarse-pointer CSS suppresses switch focus outlines. Existing suites exercise More, focus return and menus. Open overlays, below-fold content and screen readers still need dedicated visual or manual passes.

## Approved direction and proposed system

**Future system.** PostgreSQL owns all durable user records after account cutover. Google authenticates users. Ably signals that an authorized read may be useful. Only the separate [migration process](DRIVE_CUTOVER.md) accesses legacy Drive data. The [storage ADR](ADR-001-storage.md) recommends Neon, evaluates Supabase and specifies normalized tables, revisions and transaction boundaries. The following contracts and layouts await implementation approval.

```mermaid
flowchart TB
  subgraph Client["Proposed React client"]
    Library["Library, Roadmap, Editor"] <--> State["Account state and draft guard"]
    State <--> Cache["Scoped cache and pending edits"]
    Signals["Ably subscriber"] -->|invalidate| State
  end
  subgraph Server["Proposed Next.js server"]
    Layout["App Router layout and session gate"] --> Login["Google OIDC service"]
    Routes["Route Handlers"] --> Auth["Session and authorization"]
    Auth --> Commands["Domain validation and commands"]
    Commands --> Repository["Account-scoped repository"]
    Worker["Leased outbox dispatcher"]
  end
  Layout --> Library
  State <-->|HTTPS| Routes
  Login <--> Google["Google OIDC"]
  Login --> PG[("PostgreSQL")]
  Auth --> PG
  Repository <-->|records, revisions and outbox| PG
  PG --> Worker
  Worker -->|fixed hint| Ably["Ably"]
  Ably --> Signals
```

- src/app/layout.tsx owns fonts and document defaults. Page / checks a server-only session before sending the workspace. No shared user cache. Render sign-in or a small authenticated shell. Load private data after identity resolution. Preserve /#plan-id via a client adapter since fragments never reach the server. Guard back navigation and return focus.
- src/features/plans owns client commands, projection selectors, stable ID based drafts and revision-aware reconciliation. Browser storage is a disposable account-partitioned cache. Pending work is visibly unsynced until acknowledged. Protect drafts, bind queued work to account and epoch, and never replay it under a different account. On reconnect revalidate session, fetch latest revision and present conflicts before replay. On logout stop subscriptions, invalidate async generations and clear private memory. Resolve unsaved drafts before intentional logout. Expired sessions lock the workspace until the same identity returns.
- src/server owns identity, session, authorization, SQL repositories and the outbox worker. Node Route Handlers are thin adapters. Validate at the boundary and again in domain commands. Deliver from a durable worker with retry scheduling independent of the lifetime of a serverless request.
- Keep device language separate from authenticated data. Set lang/dir before paint with a CSP-compatible preference bootstrap. Update component and portal direction without remounting the editor. Use Intl, isolate Latin fragments, use dir=auto for user text, and keep seed translations distinct from literal drafts.

### Identity and threat model · proposed

1. POST sign-in from the exact permitted HTTPS origin. Generate independent random state, nonce and S256 PKCE material. Bind them to a short-lived browser flow cookie and a server record with a single-use state digest, expiry and allowlisted return path. Pin the registered callback. Consume the record atomically on callback before exchanging the code. Reject missing, repeated, mismatched or expired flow data. Restart failed exchanges with a new flow.
2. Request openid for normal login. Use a maintained OIDC verifier with Google's trusted discovery metadata and JWKS. Allow only the intended signing algorithm, select by kid, respect cache expiry, retry key discovery once on unknown kid and fail closed. Verify signature, Google issuer allowlist (canonicalize accepted aliases), client ID in aud, authorized party where applicable, exp, iat and nbf with bounded skew, and a constant-time nonce match. Check a nonempty stable sub and reject nonce replay, including parallel callbacks. Match any supplementary UserInfo subject. [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect)
3. Resolve (issuer, sub) through a unique identity record. Never link by email or trust client ownership. Require verified continuity with the legacy subject before importing. A legacy UserInfo session alone cannot authorize the new identity binding. Issue a fresh random opaque session handle, store only its hash server-side and rotate on authentication and privilege changes. Proposed __Host-plans-session is Secure, HttpOnly, SameSite=Lax, Path=/, no Domain. Enforce idle and absolute expiry, revoke on logout and broadcast a content-free tab lock. Expire each old cookie separately during transition. Keep client secrets, database URLs, signing and Ably keys server-only.
4. Require valid session and account authorization on every private operation including conditional GET, export, imports and token refresh. Check host, same Origin and session-bound CSRF token on mutations, excluding the state-protected OAuth callback. Reject cross-origin credentialed requests. Use TLS, parameterized statements, strict CSP, escaped text and safe URL schemes. Prevent caching of private responses and callback referrer leakage. Record random trace IDs, route templates, status buckets, durations, retries and queue age. Redact body, query, headers, email, subject, IDs, cookies, credentials and plan data.

### Route Handler contracts · proposed

Keep the existing callback path for the registered redirect during transition. Version the new endpoints separately. The existing Drive token route becomes inaccessible to migrated accounts. Retire the client publish route, Drive grant paths and legacy session names after the [recovery gate](DRIVE_CUTOVER.md). Keep the OIDC callback as a compatibility alias until re-registration and verification.

|Method and route|Request → success|Boundary|
|---|---|---|
|POST /api/v1/auth/start, GET /api/drive-auth?action=callback|allowlisted return path → 200 {url}, then code/state → 303 safe local path|Flow cookie and one-time state, expire flow, issue session only after verification. Generic failure redirect.|
|GET /api/v1/session, POST /api/v1/logout|200 {accountScope,epoch,csrf} or 401, logout → 204|Opaque cache partition, revoke handle and expire cookie.|
|GET /api/v1/revision|200 {epoch,revision} or 304 for matching If-None-Match|Primary read scoped to authenticated workspace. Use private no-store and an explicit in-memory validator.|
|GET /api/v1/plans, GET /api/v1/plans/{id}|200 {epoch,revision,plans,nextCursor} or {epoch,revision,plan,planRevision}|Bound page size and tie cursor to snapshot revision. Restart pagination on drift. Detail includes ordered phases and tasks.|
|POST /api/v1/plans, PUT or DELETE /api/v1/plans/{id}|validated plan or delete command → 201 or 200 {id,revision,planRevision} (delete returns tombstone revision)|Create or duplicate against workspace revision. Edit/reorder children or delete against plan revision. Keep deletion tombstone revision in the receipt.|
|PATCH /api/v1/plans/{id}/tasks/{taskId}|{done:boolean} → 200 {id,done,revision,planRevision}|Check parent membership, no implicit toggle.|
|GET /api/v1/export, POST /api/v1/import|v3 attachment, or confirmed validated v3 plus preview digest → 200 {epoch,revision,counts}|Re-authenticate, revalidate the preview hash and workspace revision before replacement. Separate from operator-only legacy import.|
|POST /api/ably-token|200 {token,channel}|Revalidate server session. Derive a private channel from a dedicated secret, environment, account and epoch. Short-lived, subscribe-only JWT. No delivery privilege.|

Require epoch, Idempotency-Key and If-Match for plan mutations (workspace or plan validator as above). Missing precondition → 428, stale epoch/revision or conflicting receipt → 409 {error,currentRevision}, bad shape → 400, invalid domain → 422, expired session → 401, CSRF or forbidden action → 403, foreign or missing ID → 404, frozen account → 423, excessive size → 413, throttling → 429 with Retry-After, temporary dependency failure → 503. Send generic errors and correlation IDs. Keep the same command key on retry. Never return another account's revision. Apply shared limits by IP before authentication and by session/account afterward. Proposed starting ceilings are 10 login starts/min/IP, 120 mutations/min/account, 6 token requests/min/session and 2 imports/hour/account. Bound normal JSON at 1 MiB and imports at 8 MiB pending fixture analysis. Hold oversized valid records for a reviewed streaming route. Cap database time and concurrent work, and back off retries with jitter.

### Post-commit delivery · proposed

```mermaid
sequenceDiagram
    participant A as Device A
    participant S as Next.js
    participant P as PostgreSQL
    participant W as Dispatcher
    participant R as Ably
    participant B as Device B
    A->>S: Authorized edit, expected revision and command ID
    S->>P: Scoped CAS, data, receipt and outbox in one transaction
    alt Conflict
      P-->>S: Rollback
      S-->>A: 409, retain draft
    else Committed
      P-->>S: New revisions
      S-->>A: Acknowledge durable write
      W->>P: Claim committed event with lease
      W->>R: Private channel, fixed changed signal
      R-->>B: Invalidate
      B->>S: Authorized conditional workspace read
      S->>P: Consistent primary read
      S-->>B: Latest revision and data, or 304
      B->>B: Apply newer state or surface draft conflict
      W->>P: Mark delivery after broker acknowledgement
    end
```

The worker leases due rows using a short SKIP LOCKED transaction, commits the lease, publishes outside SQL, then conditionally marks the lease delivered on broker acknowledgement. A crash may redeliver. Expired leases retry with bounded exponential jitter and a dead-letter alert. Discard obsolete epochs. Use a durable wake mechanism on commit plus a scheduled sweep for lost wakes. A per-request callback alone is insufficient. Only the server publishes a fixed progress-changed / changed hint. Exclude plan IDs, revisions, content, OAuth material and credentials from event data. [Ably capabilities](https://ably.com/docs/auth/capabilities)

Subscribe once per session generation. Reconcile after initial attachment, token renewal gaps, foreground, online and reconnect. Coalesce invalidations while reading and run one trailing read. Never apply an older response, skip a whole-workspace refresh just because one local command was acknowledged, or remount an active draft. Fetch changed detail after comparing plan revisions. If a draft overlaps, show the comparison and retain both versions. Guard stale subscriptions and responses after account change.

**Second-device delay.** Today's foreground polling can mask a missed Ably signal. The exact cause of the reported lag remains unmeasured. Measure edit → commit → outbox claim → broker ack/peer receipt → authorized fetch → paint with synthetic peers and calibrated clocks. Trigger an immediate fetch on an event. Proposed visible fallback checks every 15s with jitter while disconnected and every 60s while healthy. Pause hidden/offline checks, reconcile immediately on return, back off on 429/503. Measure p50/p95 in both directions over at least 30 edits per condition, including cold compute and suppressed events. Trial objectives are p95 ≤2s connected and ≤20s on degraded foreground polling with network available. A silently lost event on a healthy connection may wait a full 60s plus jitter and fetch. Tune from measured misses, wake costs and worker queue age. A 15s cluster requires inspecting publish, subscription, outbox and fetch timing individually.

### Product and components

Use a consistent brand and switch group. [Visual prototypes](preview/README.md) refine these starting dimensions and tokens. Keep the original Plans asset. Use 16px gutters at 320–390, 24 at tablet, 32 desktop. From 768 allow two library columns and paired short inputs. From 1024 use a 264px progress rail beside flexible tasks. Cap workspace at 1120px and editor at 800px. Use logical margins, min-width zero and natural wrapping.

Own customized shadcn/ui source in src/components/ui, one Base UI primitive family, aliases and RTL configuration in components.json. Tailwind v4 CSS-first semantic variables via PostCSS. Reserve global styles for foundations and complex behaviors. Use named Lucide React icons at 16/20/24px, 1.75 stroke, currentColor. Mirror back/forward only. Treat brand separately.

|Area|Composition and interactions|
|---|---|
|Shell|Button, Tooltip for supplementary hints, Dropdown Menu for account and sync, Sheet for narrow secondary panels, Separator between groups. Visible connection text. Login offers one Google action and retry. Skeleton only after session succeeds.|
|Library|Heading, count and New plan, Input search and Select category. A single Card per plan with title, quiet Badge, duration, completion and Progress. Empty library offers creation, empty query offers clear filters.|
|Roadmap|Back, heading, summary progress and next incomplete task. Accordion or Collapsible per phase, Checkbox with full label, separate resource links. Secondary routine after tasks on mobile. Dropdown Menu for duplicate/reset/delete. Alert Dialog for destructive actions.|
|Editor|Label, Input, Textarea and Select, semantic fieldsets, phase outline and keyboard add/remove. Keep save and cancel visible without covering fields. Inline validation linked to controls, focus first error. Dialog for discard with return focus.|
|Recovery|Persistent status for quota, offline, session expiry and conflict. Dialog compares device and cloud, Alert Dialog confirms replacement. Sonner only for transient success. Never hide data loss warnings in a toast.|

Use a single segmented language control with two pressed choices, physical left English and right Arabic, Enter/Space and arrows, horizontal drag with vertical scrolling intact. Logical progress origin, RTL menu anchoring, sheet edge and disclosure navigation. Escape closes and restores focus. Announce progress politely, support zoom, forced colors and reduced motion. Test Tab order and screen reader names in both languages.

### Proposed token guidelines

|Role|Light|Dark|
|---|---|---|
|Canvas / surface|#F7F7F9 / #FFFFFF|#14151A / #1E2028|
|Text / secondary|#191B24 / #525767|#F5F6FA / #B7BDCC|
|Divider / control edge|#E1E3EA / #747989|#343744 / #9095A6|
|Action / on-action|#4338CA / #FFFFFF|#B8B3FF / #191635|
|Focus / info|#254EDB / #2446A4|#A5B4FC / #A5C7FF|
|Success / warning / danger|#17624F / #854600 / #B42336|#83D9BF / #FFD18A / #FF9AA6|

Indigo separates action from completion. Reserve green for success paired with text. Approved local Inter and IBM Plex Sans Arabic, subject to real glyph, weight and baseline review. English title 28/34, section 20/28, body and fields 16/24, metadata 14/20. Arabic 28/40, 21/32, 16/28, 14/23 respectively. At 320 use titles 24/30 and 24/36. Regular body, medium labels, semibold headings, no tracking on Arabic. Test 4.5:1 body and 3:1 control contrast for each actual state.

Spacing 4/8/12/16/24/32/48px. Controls at least 44×44, 8px radius, surfaces 12px, 1px borders. Only overlays use shadow 0 8px 24px #0000001F. Focus ring 2px offset 3px. Thumb 180ms ease-out, disclosures 140ms, zero travel under reduced motion.

## Proposed implementation gates

```mermaid
flowchart LR
  Approval["Separate owner approval"] --> Fixture["Freeze v3 fixtures and rollback builds"]
  Fixture --> UI["Identity and screen parity"]
  UI --> SQL["Transaction, tenant and outbox tests"]
  SQL --> Import["Fenced shadow and recovery rehearsal"]
  Import --> Pilot["Account pilot and latency checks"]
  Pilot --> Retirement["Verified recovery closure and Drive retirement"]
```

Require explicit approval before selecting stable versions and setting up npm ci, strict types, lint, integration, build and production-build Playwright CI. Verify app shell, hash links and drafts first. Gate separately on the [schema and isolation tests](ADR-001-storage.md) and [account runbook](DRIVE_CUTOVER.md). Keep a compatible previous reader available. Roll back presentation independently of authority. Reverting a build must never silently resume Drive writes.

### Future test strategy

- Golden fixtures for all historical schema versions, both seed sets, edited/deleted content, duplicate keys, normalized URL expansion, empty libraries, long RTL text, backup confirmation and replay. Require ordered reconstruction, counts and canonical checksums.
- Test real HTTP boundaries for state races, code replay, nonce mismatch, expired claims, issuer/audience confusion, JWKS rotation, cookie clearing, CSRF, logout and blocked cross-account export. Exercise identical seed IDs in two accounts with pooled connection reuse, failed transactions, absent RLS context and forged parent links.
- Race two expected revisions. Require one commit, one conflict, one event. Simulate ambiguous commit and same-key retry, rollback before outbox insert, duplicate delivery, worker death, reordered replies, pending drafts and a peer missing multiple events. Verify subscription teardown after logout. Rehearse the cutover failure matrix and time a clean restore.
- Retain the baseline cases below while replacing legacy Drive behavior only for migrated accounts. Test the actual future components, navigation, visual matrix, keyboard, assistive technology, provider doubles and separate disposable-account live flows. Block release on cross-tenant access, data drift, unfenced old writers or unproven rollback.

### Phase 0 regression ledger · historical results

Local Windows checkout, existing Playwright and Chrome 159.0.8154.58. [CI](../.github/workflows/regression.yml) targets Ubuntu on feature/perf pushes and PRs to main. Used existing tools without installation. The following are local results, with mocked provider behavior.

|Existing suite|Actual result and cases to carry to the target|
|---|---|
|[model.test.cjs](../tests/model.test.cjs)|11 passed → pure domain/storage fixtures for bundled seeds, completion/link round trip, quota retry, stale writer, malformed input, unavailable read, URLs/validation, copy identity/reset, TWF translation, v1 edited samples and v2 one-time additions. Retain legacy-seeds.json.|
|[drive-auth.test.cjs](../tests/drive-auth.test.cjs)|2 passed → route contracts for consent/session/expiry/disconnect and stable account channel/cache.|
|[ably-auth.test.cjs](../tests/ably-auth.test.cjs)|4 passed → route contracts for limited JWT, auth/origin/config denial, fixed publish payload and denied/unavailable publish.|
|[ably-startup.test.cjs](../tests/ably-startup.test.cjs)|1 passed → lifecycle integration for parallel startup, single registration and gap reconciliation.|
|[browser.cjs](../tests/browser.cjs)|20 passed → built-app browser tests for Arabic first paint, mark/favicon, TWF links, LTR geometry, legibility, arrows/swipes, drag/cancel/scroll, home link, progress reload, Academy links, task ordering, keyboard return, custom text/draft, More/duplicate, delete confirmation, 90 responsive combinations including menus, normal motion, reduced motion, stale tabs and page errors.|
|[drive-browser.cjs](../tests/drive-browser.cjs)|Passed → browser integration for restore, menu geometry at 320/390/1024/1440, disconnect, first write, direct pull, foreground recovery, open editor, warm reload, divergent copies, cancelled overwrite and missing ETag.|
|[login-browser.cjs](../tests/login-browser.cjs)|Passed → browser integration for bilingual gate, one consent, automatic upload, refresh, account separation, legacy keys and cross-tab sign-out.|

Commands from the repository root, using the existing local tools:

```powershell
git ls-files '*.js' | ForEach-Object { node --check $_ }
node --test --test-isolation=none tests/*.test.cjs
$env:NODE_PATH="$env:TEMP/plans-browser-tools/node_modules"
$env:CHROMIUM_BIN='C:\Program Files\Google\Chrome\Application\chrome.exe'
node tests/browser.cjs
node tests/drive-browser.cjs
node tests/login-browser.cjs
```

All 13 JS syntax checks passed. Node 18/18 passed, all three browser processes exited 0. For captures, a temporary in-memory Node driver reused the browser suite's loopback server and Chrome launch setup, set plans-language-v1 before navigation, waited for the AI card, then opened detail and edit. No runtime patches. No installation, Next build or hosted CI run. No live provider credentials used.

Add HTTP integration tests for independent Set-Cookie fields, bad state, expired grants, malformed cookies and wrong host. Simulate 412, duplicate creation, outage, stale token completion after switch, delayed upload during logout and rapid reconnect. Restore historical cross-engine, backup and preference coverage. Repeat the five-width matrix in light and dark (60 views), stress long Arabic titles, mixed URLs, empty states, dialogs, error and loading views. Add keyboard-only, screen reader, 200% zoom, contrast and structured accessibility checks. Use reviewed snapshots per browser with fonts loaded.

**Live verification pending.** Requires dedicated isolated credentials, a registered callback, two profiles sharing disposable account A and another using B. Exercise consent, refresh, revoke, logout, simultaneous create, conditional-write test above, bidirectional edits, blocked Ably fallback, reconnect, draft protection and no B reads or signals. Record redacted outcomes and timings only. No real Google, Ably or deployed environment claims follow from these mocks.

### Phase 0 performance baseline and future measurement

In ten fresh local capture pages, elapsed navigation start to the Playwright AI-card visibility probe was 304/179/167/173/179 ms English and 184/557/187/190/196 ms Arabic in ascending viewport order. Median 185.5 ms, range 167–557. Each recorded 124,708 encoded JS body bytes via Resource Timing. This includes automation overhead, mocked auth and blocked external traffic. One observation per configuration cannot establish a speedup.

Repeat on the same browser, hardware, seed set and viewport, separate cold/warm runs and report median and p95 over at least 30 runs per case. Record navigation to first paint, first actionable task and hydration readiness, transferSize and encodedBodySize, session/token request duration, initial PostgreSQL read to applied snapshot, SDK start to subscribed, edit to SQL commit acknowledgement, peer edit to visible change and connection return to reconciliation. Use synchronized clocks and synthetic run identifiers outside the signal payload. Compare polling-only and realtime runs. Actual network transfer, hydration (absent today), live auth, restore, attach, save, peer and reconnect timings remain unmeasured. See [latency notes](realtime-performance.md).

### Review decisions

Confirm the Neon evaluation region, retention, budget and recovery targets, old-token fencing proof, late offline draft policy, worker hosting and latency budgets. Resolve session lifetimes and account-local cache clearing. Review [the proposed layouts](preview/README.md), bilingual seed editing, device preferences and confirmed backup replacement. The architecture direction is approved. Implementation and live migration each require explicit authorization.
