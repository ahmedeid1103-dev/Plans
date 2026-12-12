# Plans system design · Phase 0

**Review draft for [#26](https://github.com/ahmedeid1103-dev/Plans/issues/26)** · Inspected local main at `0e54e8d8937f55d5e36d6b61258d025e4bda76d8`, identical to fetched origin/main. One clean checkout, no stash. Documentation branch `docs/plans-system-design`.

## Decision requested

Approve or revise the boundaries, release gates and visual direction below. The next implementation should let a returning learner open an existing hash link, recognize their progress, edit safely in either language and see a peer's saved change without losing a draft. Treat any cross-account exposure, unexplained data difference or unguarded overwrite as a release blocker.

**Fixed constraints.** Keep mandatory Google access, Drive App Data as authority, Ably as a signal, existing URLs, cookies, identifiers, v3 records, language choice, Plans mark and physical switch placement. Preserve user edits through upgrades. PostgreSQL, Neon, Supabase, data conversion and production changes are outside scope. All target sections are proposals. Migration has not started.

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
|Validation, migration, stale and failed saves · present|model.js, scoped localStorage|SnapshotCodec / LocalRepository|model + browser, fixture equality|
|Restore, queue, conflict actions · present|drive-sync.js, scoped baseline, Google API|SyncCoordinator / DriveRepository|drive-browser and live conditional write gate|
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

## Identity, API and privacy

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

### Stable wire contracts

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

**Release gates.** Using isolated disposable profiles, read the same revision twice, check browser CORS exposes a strong ETag, write A, submit stale B, require 412 and re-read A unchanged. If unsupported, block unguarded updates and review serialized server writes with a durable per-account lock covering every writer. Concurrent initial searches may both create. Propose single-writer initialization, repeat discovery, freeze on duplicates, validate and preview both with timestamps and differences, preserve originals, require explicit choice and verify the selected revision before any separately approved cleanup. No automatic newest-wins. See [realtime review](realtime-review.md).

## Visual audit of current main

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

## Proposed architecture · approval pending

```mermaid
flowchart TB
  Layout["Server layout: fonts, document defaults"] --> Page["Server page: verify session, no shared user cache"]
  Page --> Login["Sign-in island"]
  Page --> Workspace["Authenticated client boundary"]
  Workspace --> Screens["Library / Roadmap / Editor"]
  Workspace --> Store["Account store and draft guard"]
  Store --> Domain["Pure model, locale and validation"]
  Store --> Local["Browser repository"]
  Store --> Sync["One coordinator per account"]
  Sync --> Drive["Drive adapter"]
  Sync --> Signals["Ably adapter"]
  Sync --> Routes["Node Route Handlers"]
  Login --> Routes
  Routes --> Services["Server-only session, Google and Ably services"]
```

- Use src/app/layout.tsx for document, brand and candidate local fonts. Page / chooses login or authenticated shell via a shared server-only session reader. Keep public markup small and load workspace code after authorization. Avoid serializing provider credentials into server component payloads. Revalidate session and key before applying async work. Expose pending, retry and signed-out states separately.
- Preserve /#plan-id deep links through a small client hash adapter. Fragments never reach the server. Keep editor state keyed by stable IDs within the workspace, guard back navigation and restore trigger focus. Keep drafts outside translated components. No remount on direction changes.
- src/features/plans owns commands and selectors. src/lib owns pure v3 codecs, migration fixtures and message formatting. Browser repository owns raw compare/write. src/features/synchronization owns single-flight token, queue, abort and subscription lifecycle. Clean up on unmount, logout and account change. Test repeated mount and late promise resolution. Keep direct Drive transport for compatibility pending conditional-write evidence.
- src/app/api/{drive-auth,ably-token,ably-publish}/route.ts delegates to src/server services. Use Node crypto, explicit 303, preserve status/error ordering, append each cookie independently, disable shared caching. Contract-test the deployed HTTP boundary before cutover.
- Keep plans-language-v1 as device preference. Resolve before paint with a CSP-compatible bootstrap, synchronize html lang/dir, component direction and portals before revealing content. Localize numbers via Intl, isolate URLs and English titles with bidi boundaries, use dir=auto for user text. Separate translated previews from stored seed originals. Validate long mixed Arabic and Latin strings in both directions.

### Product and components

One quiet reading column with a consistent 60px mobile / 64px desktop header. Keep the original Plans asset. Use 16px gutters at 320–390, 24 at tablet, 32 desktop. From 768 allow two library columns and paired short inputs. From 1024 use a 264px progress rail beside flexible tasks. Cap workspace at 1120px and editor at 800px. Use logical margins, min-width zero and natural wrapping.

Own customized shadcn/ui source in src/components/ui, one Base UI primitive family, aliases and RTL configuration in components.json. Tailwind v4 CSS-first semantic variables via PostCSS. Reserve global styles for foundations and complex behaviors. Use named Lucide React icons at 16/20/24px, 1.75 stroke, currentColor. Mirror back/forward only. Treat brand separately.

|Area|Composition and interactions|
|---|---|
|Shell|Button, Tooltip for supplementary hints, Dropdown Menu for Drive, Sheet for narrow secondary panels, Separator between groups. Visible connection text. Login offers one Google action and retry. Skeleton only after session succeeds.|
|Library|Heading, count and New plan, Input search and Select category. A single Card per plan with title, quiet Badge, duration, completion and Progress. Empty library offers creation, empty query offers clear filters.|
|Roadmap|Back, heading, summary progress and next incomplete task. Accordion or Collapsible per phase, Checkbox with full label, separate resource links. Secondary routine after tasks on mobile. Dropdown Menu for duplicate/reset/delete. Alert Dialog for destructive actions.|
|Editor|Label, Input, Textarea and Select, semantic fieldsets, phase outline and keyboard add/remove. Keep save and cancel visible without covering fields. Inline validation linked to controls, focus first error. Dialog for discard with return focus.|
|Recovery|Persistent status for quota, offline, session expiry and conflict. Dialog compares device and cloud, Alert Dialog confirms replacement. Sonner only for transient success. Never hide data loss warnings in a toast.|

Use a single segmented language control with two pressed choices, physical left English and right Arabic, Enter/Space and arrows, horizontal drag with vertical scrolling intact. Logical progress origin, RTL menu anchoring, sheet edge and disclosure navigation. Escape closes and restores focus. Announce progress politely, support zoom, forced colors and reduced motion. Test Tab order and screen reader names in both languages.

### Candidate tokens

|Role|Light|Dark|
|---|---|---|
|Canvas / surface|#F7F7F9 / #FFFFFF|#14151A / #1E2028|
|Text / secondary|#191B24 / #525767|#F5F6FA / #B7BDCC|
|Divider / control edge|#E1E3EA / #747989|#343744 / #9095A6|
|Action / on-action|#4338CA / #FFFFFF|#B8B3FF / #191635|
|Focus / info|#254EDB / #2446A4|#A5B4FC / #A5C7FF|
|Success / warning / danger|#17624F / #854600 / #B42336|#83D9BF / #FFD18A / #FF9AA6|

Indigo separates action from completion. Reserve green for success paired with text. Candidate local Inter and IBM Plex Sans Arabic, subject to real glyph, weight and baseline review. English title 28/34, section 20/28, body and fields 16/24, metadata 14/20. Arabic 28/40, 21/32, 16/28, 14/23 respectively. At 320 use titles 24/30 and 24/36. Regular body, medium labels, semibold headings, no tracking on Arabic. Test 4.5:1 body and 3:1 control contrast for each actual state.

Spacing 4/8/12/16/24/32/48px. Controls at least 44×44, 8px radius, surfaces 12px, 1px borders. Only overlays use shadow 0 8px 24px #0000001F. Focus ring 2px offset 3px. Thumb 180ms ease-out, disclosures 140ms, zero travel under reduced motion.

## Migration gates and rollback · future only

```mermaid
flowchart LR
  Review["Owner approval"] --> Fixtures["Freeze fixtures and API traffic shapes"]
  Fixtures --> Shell["Framework and contract parity"]
  Shell --> Data["Workspace and sync parity"]
  Data --> UI["Screen and visual review"]
  UI --> Live["Disposable provider gates"]
  Live --> Review2["Separate release decision"]
```

1. After approval, create the implementation branch from reverified main. Freeze synthetic golden v1/v2/v3, corrupt, deleted, mixed-script and conflicting records plus API response fixtures. Compare parsed and reserialized fields, keys and IDs against this baseline. Stop on unexplained differences.
2. Verify stable versions against official docs and registry then lock dependencies. Establish strict TS, lint, npm ci, unit/integration, production build and Playwright against that build on feature pushes and main PRs. Port session routes first. Require cookie header, redirect and negative-origin parity. Keep the old application available as a rollback unit.
3. Port pure model and account repository, then restore and synchronization. Compare read-only results on copies before allowing synthetic writes. Require no double subscriptions or writes, no stale peer overwrite, draft survival and successful old-reader round trip. Never dual-write. On mismatch disable the candidate writer, preserve both snapshots and return to the previous reader after validation.
4. Move Library, Roadmap and Editor in that order. Retain hash and focus tests per slice. Reintroduce theme, phase preferences and backup separately behind independent review gates. Validate imported JSON, bound file size, preview changes, confirm replacement, retain recovery copy, check local persistence before syncing. Reject malformed, unsupported or duplicate-ID input. Revert a failing slice independently.
5. Require live gates, visual approval, accessibility review and comparable timings before a separate release decision. On session or cloud regression halt writes, keep pending data, invalidate affected sessions if needed, restore the prior compatible artifact and reconcile explicitly. No automatic data downgrade.

### Regression ledger and test plan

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

### Performance baseline and future measurement

In ten fresh local capture pages, elapsed navigation start to the Playwright AI-card visibility probe was 304/179/167/173/179 ms English and 184/557/187/190/196 ms Arabic in ascending viewport order. Median 185.5 ms, range 167–557. Each recorded 124,708 encoded JS body bytes via Resource Timing. This includes automation overhead, mocked auth and blocked external traffic. One observation per configuration cannot establish a speedup.

Repeat on the same browser, hardware, seed set and viewport, separate cold/warm runs and report median and p95 over at least 30 runs per case. Record navigation to first paint, first actionable task and hydration readiness, transferSize and encodedBodySize, session/token request duration, restore to applied snapshot, SDK start to subscribed, edit to Drive acknowledgement, peer edit to visible change and connection return to reconciliation. Use synchronized clocks and synthetic run identifiers outside the signal payload. Compare polling-only and realtime runs. Actual network transfer, hydration (absent today), live auth, restore, attach, save, peer and reconnect timings remain unmeasured. See [latency notes](realtime-performance.md).

### Open decisions

|Decision|Recommendation and trade-off|
|---|---|
|Identity assurance and key lifetime|Preserve UserInfo contract initially. Separately approve ID-token checks, replay tracking and rotation strategy. Stronger verification adds failure paths and key management.|
|Cloud arbitration|Require conditional-write proof. Review a coordinator if proof fails and a recovery flow for duplicates. Additional infrastructure increases operational cost.|
|Shared devices|Keep compatibility with retained account partitions. Decide whether to offer explicit local removal after sync, given offline loss risk.|
|Interaction and typography|Approve or revise indigo, density, fonts, bilingual seed preview, compact progress and Base UI. Compare actual Arabic samples before freezing tokens.|
|Preference and backup policy|Recommend device language/theme, account-local collapsed IDs and explicit confirmation before propagating an import. Decide empty backup handling, recovery retention and file limits.|
|Release threshold|Agree performance budgets after repeated baseline measurements and require live gates before release.|

**Review stop.** Phase 0 ends here. No implementation acceptance item is asserted by this document.
