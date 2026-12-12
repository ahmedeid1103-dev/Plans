# ADR 001 · Storage for Plans

**Proposed selection · 12 December 2026 · [Issue 26](https://github.com/ahmedeid1103-dev/Plans/issues/26)**

Today Google signs users in, browsers keep account-scoped data and exchange v3 files with Drive App Data. Ably carries change signals. The approved destination is one authoritative PostgreSQL database behind Next.js, with Google for identity and Ably for invalidation. Drive access ends after the [bounded import and recovery process](DRIVE_CUTOVER.md). This record recommends a provider and schema for review. Provisioning and implementation require separate approval.

## Recommendation

Choose **Neon** for the first controlled evaluation. Plans needs short transactional writes, ordered reads, a small outbox and independent restore tests. It already has identity and messaging providers. Neon's compute/storage separation and configurable idle behavior suit an intermittent workload. Its advantage narrows if polling keeps compute active. Compare cold and warm request times and actual monthly cost before committing. Supabase is the fallback if continuous compute, regional availability or the team's operating requirements make it preferable.

### Evidence from official documentation

|Criterion|Neon|Supabase|Plans decision|
|---|---|---|---|
|Architecture and operating model|Independent compute and storage, elastic compute and history-based recovery. Idle compute can suspend. [Architecture](https://neon.com/docs/introduction/architecture-overview) · [Scale to zero](https://neon.com/docs/introduction/scale-to-zero)|A Postgres instance per project with a selectable compute size. Bundled Auth, Data API and Realtime services. [Instance sizes and platform](https://supabase.com/pricing)|Keep one primary region close to server functions, budget cold starts and verify residency. No dependency on provider auth or realtime.|
|Serverless connections|PgBouncer transaction pooling. Session settings can leak or disappear across transactions. Protocol-level prepared statements differ from SQL PREPARE. [Pooling](https://neon.com/docs/connect/connection-pooling)|Shared Supavisor transaction mode is suited to short requests. Disable prepared statements and pipelining on that path. Session and direct options exist. [Connections](https://supabase.com/docs/guides/database/connecting-to-postgres)|Bound total concurrent requests across instances. Use a single checked-out connection for an entire transaction. Reserve direct connections for maintenance. Test driver compatibility, cancellation, pool exhaustion and rollback.|
|Transactions and concurrency|Standard Postgres constraints, row locking and compare-and-swap on the primary.|Same core semantics with a suitably configured connection.|Use conditional writes, unique keys, idempotent commands and a transactional outbox. Neither provider resolves simultaneous product edits by itself. [PostgreSQL isolation](https://www.postgresql.org/docs/current/transaction-iso.html)|
|Security and tenancy|Use restricted database roles and TLS. Validate the available role attributes in the evaluation project.|Use restricted database roles and TLS. Keep application tables in a private schema, revoke exposed grants and verify RLS if the Data API is enabled. [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)|Only server repositories get credentials. Test RLS using the actual non-owner login and connection pool. Never assume managed defaults enforce tenant boundaries.|
|Backups and recovery|Launch history defaults to one day and supports up to seven. Scale supports up to thirty. Size the window and change-volume budget explicitly. [History window](https://neon.com/docs/postgres/backup-restore/history-window)|Pro includes seven days of daily backups. Paid PITR is an alternative add-on that replaces daily backups. [Backups](https://supabase.com/docs/guides/platform/backups)|Rehearse point recovery into isolation and logical export/restore. Check checksums and data loss interval before switching traffic. A database restore affects multiple accounts. Extract one account for targeted repair.|
|Operations and portability|Autoscaling, suspend and history settings are provider-specific. Measure wake latency.|Compute sizing and pool modes are project decisions. Platform integrations can add coupling.|Use ordinary SQL, portable migrations, versioned JSON exports and a provider-neutral driver boundary. Monitor connections, lock wait, slow queries, storage, egress, dead letters and restore age. Rehearse export to another PostgreSQL environment.|

### Cost basis

Public USD list prices read for this review, before taxes, discounts and regional terms. These are billing inputs, not spend forecasts.

- **Neon Launch** lists $0.106 per CU-hour, $0.35 per GB-month of database storage and $0.20 per GB-month of changes in retained history. Model active compute × unit rate plus storage, history, excess network traffic, branches and any snapshots. The five-minute idle default matters. Frequent outbox polling or an always-open dashboard can prevent suspension. [Neon pricing](https://neon.com/pricing)
- **Supabase Pro** starts at $25 per month with $10 monthly compute credit. Compute size and active project hours, additional disk and egress, and optional PITR determine the bill. Price a second environment separately. [Supabase pricing](https://supabase.com/pricing) · [Recovery options](https://supabase.com/docs/guides/platform/backups)
- Before provider sign-off, compare equivalent retention, region and availability at observed active hours, peak connections, bytes changed, egress, preview isolation and outbox wake frequency. Include worker and Ably costs separately. Recheck quotes, availability and recovery commitments then. A cheaper configuration that misses latency or recovery objectives fails the gate.

## ADR 002 · Relational core and bounded snapshots

|Choice|Strength|Risk|
|---|---|---|
|One versioned JSONB document per account|Simple v3 import, whole-document comparison and export|A single checkbox contends with every other edit, rewrites a large value, and depends on application validation for cross-object identity and ordering.|
|Normalized core with versioned exports|Keys enforce membership, progress updates touch one task and its parent revision, ordered reads reconstruct v3|More joins and explicit reorder transactions. Need a tested codec for lossless round trips.|

**Recommend normalized tables.** Keep JSONB only for short-lived, size-limited import staging or recovery payloads with an explicit schema version, owner, digest and expiry. Cap each staged object at a proposed 8 MiB. Stream larger valid exports through a reviewed path or hold for manual processing. Never truncate, reseed or silently discard data. Keep audit rows and the outbox free of plan bodies.

### Proposed logical schema

All times below are UTC timestamptz generated by the database. Use created_at and updated_at on mutable rows. Use text IDs with deterministic case-sensitive comparison for all legacy entities. Preserve the v3 field lengths, required values, units, link validation and maxima in [the codec inventory](SYSTEM_DESIGN.md#records-and-compatibility). Positions are zero-based integers. Use bigint monotonic revisions, decimal strings on the wire.

|Table|Keys and invariants|Other columns|
|---|---|---|
|accounts|UUID id PK. One row per authenticated workspace.|authority (legacy, frozen, postgres), authority_epoch, workspace_revision ≥ 0, timestamps|
|identities|PK (issuer, subject), FK account_id → accounts. Unique (account_id, issuer) for one Google identity per account.|verified_at. Match only a verified issuer and subject. No email-based joins.|
|sessions|PK hashed opaque session identifier, FK account_id. Index account_id and expiry.|created_at, idle_expires_at, absolute_expires_at, revoked_at, generation|
|entity_ids|PK (account_id, id), FK account_id. Unique (account_id, id, kind).|kind in plan, phase, task. Retain tombstones with deletion revision for stale clients.|
|plans|PK (account_id, id). FK (account_id, id, constant kind) → entity_ids. Unique (account_id, position).|title, category, description, intro, duration, link, unit, position, plan_revision, timestamps|
|phases|Same scoped PK and registry FK, FK (account_id, plan_id) → plans. Unique (account_id, plan_id, position).|title, time, practice, position, timestamps|
|tasks|Same scoped PK and registry FK, FK (account_id, phase_id) → phases. Unique (account_id, phase_id, position).|title, description, resource_url, done boolean required, position, timestamps|
|commands|PK (account_id, command_id), FK account_id. Bind to request digest including operation and epoch.|minimal result IDs + revisions, expires_at. Reject changed payload under a reused key.|
|outbox|UUID event PK, FK account_id, unique (account_id, workspace_revision). Partial index on next_attempt_at for undelivered rows.|epoch, created_at, attempts, lease_owner, lease_until, next_attempt_at, sent_at|
|imports|PK (account_id, run_id), FK account_id, unique (account_id, source_fingerprint, codec_version). One active run per account.|state, manifest digest, counts, source version, checkpoint, lease, attempt count, reason code, verified_at, recovery_until|

```mermaid
erDiagram
    ACCOUNT ||--o{ IDENTITY : verifies
    ACCOUNT ||--o{ SESSION : owns
    ACCOUNT ||--o{ ENTITY_ID : scopes
    ACCOUNT ||--o{ PLAN : orders
    PLAN ||--|{ PHASE : orders
    PHASE ||--|{ TASK : orders
    ACCOUNT ||--o{ COMMAND : deduplicates
    ACCOUNT ||--o{ OUTBOX : signals
    ACCOUNT ||--o{ IMPORT : verifies
```

Use checked kind columns and the registry to preserve global ID uniqueness **within an account** across entity types. Different accounts can both own the seed ID ai. Never regenerate IDs from display order. For new items allocate opaque IDs that satisfy the legacy alphabet. A committed delete removes descendants within one authorized transaction and tombstones all affected IDs. Restrict unplanned parent deletion. Deferrable position uniqueness permits swaps. Under the account lock, validate the final aggregate for nonempty children, limits, contiguous ordering, no duplicate IDs, exact parent chain and allowed fields. Reinforce with deferred constraint triggers where a row CHECK cannot count siblings. Index account-first foreign keys and order columns. Validate strings using the existing JavaScript length semantics, including supplementary characters, before applying database bounds. Preserve text direction, exact edited values and completion. Reject any unexpected normalization drift during import.

### Write protocol

1. Authenticate and derive the account server-side. Validate method, body, size, expected revision, command UUID and current authority epoch. Begin a short transaction on the primary. Set a transaction-local account context, lock that account row first, recheck session validity, membership and authority. Use consistent lock ordering for multi-plan edits.
2. Check the scoped command key under the lock. An identical retry returns the original result without another revision or event. Reuse with another digest returns 409. Retain receipts longer than the supported retry window (proposed seven days). Older pending operations require re-read and confirmation.
3. For a task, phase or plan edit, match the actual parent plan and conditionally increment its revision where account, plan ID and expected revision all match. An unmatched authorized revision returns 409 with current revision. An inaccessible entity returns 404. Roll back **all** work on failure. Set done to an explicit boolean. Additions, whole-library replacement and library reorder require workspace CAS. Bump affected plan revisions too, including on bulk import. A replacement advances the epoch so an old command cannot target a reused ID.
4. Validate and write rows, increment workspace_revision once, insert command receipt and outbox record in the same transaction. Commit before acknowledging. Events carry no data beyond a constant notification outside the database. Never call Google or Ably inside the lock. Retry deadlocks or serialization failures with bounded jitter and the same command key. On ambiguous commit replay the key before creating any new operation.
5. Short per-account serialization is deliberate for small personal libraries. Measure contention and reconsider granularity if lock wait dominates. Keep consistent read snapshots for workspace and child rows. A stale reader cannot replace a new revision. When an unrelated task changed, offer reapply against fresh data only after comparing the specific base field. Preserve conflicting drafts.

### Isolation and recovery gates

Use separate schema owner, application, identity lookup, importer and outbox roles. The worker needs delivery metadata only. Grant the narrow identity/session resolver access to map a validated subject or opaque session to an account. Require composite account predicates on every query including joins, counts, exports, edits and deletes. Parameterize all SQL. Keep connection strings and TLS verification server-side.

Consider ENABLE and FORCE ROW LEVEL SECURITY with both USING and WITH CHECK against a trusted transaction-local account setting. Missing context must deny access. Table owners normally bypass policies and BYPASSRLS roles always bypass them. Never use those roles for requests. Use a bound transaction-local set_config, verify reset after commit and rollback on the actual pool, and run A/B negative tests before relying on this layer. It mitigates accidental predicate omissions, not a compromised privileged server. [PostgreSQL policy semantics](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)

Proposed recovery goals to price and exercise are ≤5 minutes of data loss and ≤60 minutes to resume service. Require a timed recovery drill, encrypted independent exports, least-privilege restore access and documented retention before adoption. Quarantine restored sessions, pending deliveries and obsolete command receipts until reconciled. Reject a tier that cannot meet the agreed goals.
