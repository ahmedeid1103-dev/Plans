# Drive to PostgreSQL · account cutover proposal

**Review only · [Issue 26](https://github.com/ahmedeid1103-dev/Plans/issues/26)**

Today a signed-in browser writes a v3 snapshot to Drive App Data and receives content-free Ably hints. The approved destination uses Google for identity, PostgreSQL for all durable plans and Ably for post-commit hints. Drive is a temporary extraction and recovery source. [Schema and transaction protocol](ADR-001-storage.md) · [Target API and session design](SYSTEM_DESIGN.md#approved-direction-and-proposed-system)

## Invariants and prerequisites

- Every account has one writable authority or a temporary freeze. Shadow rows cannot serve normal reads, trigger notifications or accept user edits. Record authority, epoch and migration state transactionally. Route from server state on every request. Never infer ownership from email, local keys alone, file names or client-selected IDs.
- **Critical prerequisite** — current clients have direct Drive bearer tokens. A database flag cannot fence them. First ship a separately approved compatibility release that gates all legacy writers, token minting, refresh and stale tabs. Require upgraded clients, revoke or drain outstanding grants and tokens, and prove old versions cannot write through the freeze. Reconcile offline edits before transfer. If bearer lifetimes, disconnected clients or revoked access cannot be accounted for, hold that account and show recovery instructions. An observation interval alone cannot guarantee exclusivity.
- Use an isolated, read-only-by-policy import service and a separate, explicitly authorized Google grant when needed. Verify the same Google subject and legacy account binding. Limit operations to discovery and download. App Data scope can permit writes, so enforce read-only operations in the adapter and restrict egress. Never grant the browser an import token. Verify App Data visibility with the original app identity. Separate environments cannot assume access to the same files.
- Require a restore drill, consent/retention review, tested account mapping, export codec and rate limits. Record approved recovery owner, escalation contact and expiry policy before enrollment. Start with synthetic fixtures, then separately approved disposable accounts, then opt-in cohorts. Stop expansion on any mismatched checksum, unauthorized read, lost draft, duplicate authority or unresolved restore failure.

```mermaid
stateDiagram-v2
    [*] --> Legacy
    Legacy --> Inventory
    Inventory --> Staged
    Staged --> Shadow
    Shadow --> Frozen
    Frozen --> Verified
    Verified --> Postgres: atomic authority flip
    Postgres --> Retired: recovery window closed
    Inventory --> Hold: missing or ambiguous
    Staged --> Hold: invalid data
    Shadow --> Inventory: source changed
    Frozen --> Hold: fence or digest failed
    Verified --> Hold: source drift
    Hold --> Inventory: reconciled and authorized
    Postgres --> RecoveryFreeze: incident
    RecoveryFreeze --> Postgres: verified repair
    RecoveryFreeze --> Legacy: exceptional approved export and handback
```

Inventory through shadow keeps the existing legacy authority. Frozen and verified block writes. Hold preserves the previous fence, including an existing freeze. Never release a fence automatically when a worker lease expires. Postgres and retired both use PostgreSQL exclusively.

## Per-account runbook

1. **Claim and inventory.** Acquire a bounded lease with a monotonically increasing fencing token. Record account, run, stage, codec, state transition, attempt, time, reason and digests in imports. Discover every page of untrashed plans-sync-v1.json in appDataFolder. Record file IDs, versions and modified times in a protected manifest. Ask each connected client about scoped pending edits and dirty drafts. Leave unassigned local storage untouched. A missing previously known file, empty discovery with existing local data or inaccessible grant goes to hold. A valid empty plans array is intentional. Only initialize a genuinely new account via a separate create path.
2. **Extract and validate.** Download each candidate as bytes with bounded streaming. Check file metadata before and after and hash the original bytes. If the source changes, restart discovery. Parse strictly, reject duplicate JSON keys, invalid UTF-8, unexpected fields, malformed URLs, unsupported schema, broken membership, duplicate IDs, excess size or invalid progress. The current Drive contract accepts v3. Keep v1/v2 conversion isolated to separately confirmed legacy input with the existing migration fixtures. Preserve edited seeds, deleted samples, raw text, URL spelling, booleans and array order. Compare input and codec output field by field. Hold on lossy trimming, URL expansion or defaults. Never generate IDs for invalid input.
3. **Resolve duplicates.** Compare canonical hashes for every candidate. For identical copies record the complete candidate set and select deterministically by stable file ID, retaining originals. For divergent files or pending offline copies, pause, offer private side-by-side counts and changed entities, export each copy and require explicit selection or reviewed reconciliation. Revalidate the selected result. Never choose by timestamp alone. Preserve the decision and input fingerprints. Re-list before the final gate.
4. **Stage idempotently.** Fingerprint the ordered manifest (file IDs, versions, byte hashes), selected content hash and codec version. Enforce one active run per account and unique run identity as specified in the ADR. Repeat attempts reuse the same staging namespace and checkpoints. A new fingerprint invalidates prior verification. Stage relational rows under (account, run) with original IDs and ordinal positions. Use bounded transactions per batch, unique keys, content-equality checks on replay and row counts per checkpoint. Keep staging invisible to application roles. Never overwrite live rows or publish events during shadowing.
5. **Reconstruct and verify.** Export staged rows as the original v3 envelope in position order, omitting internal metadata. Canonicalize both independent sides with [RFC 8785](https://www.rfc-editor.org/rfc/rfc8785), UTF-8, no Unicode normalization or array sorting. SHA-256 must match. Compare counts of plans, phases, tasks, completed tasks, each parent’s ordered ID list, per-task done/resourceUrl, per-plan digest and overall digest. Store counts and digests separately from content. Raw byte hashes detect extraction drift. Canonical hashes compare semantics independently of object key order.
6. **Read-only shadow.** Continue serving legacy users. Compare equivalent authorized library, detail, ordering, resources and progress projections using the same observed version. Sample repeat reads including a reload and reconnect. A changed source restarts incremental staging of changed plans and tombstones missing IDs in staging. Require two clean comparisons on the same version plus a final frozen verification. Record mismatches as redacted codes. A transient difference during a real edit is a retry, never an overwrite.
7. **Freeze and switch.** Block writes on all devices, drain queues and previously issued legacy access, verify fencing and final discovery, re-extract any drift and repeat checks. Capture an encrypted, read-only recovery copy with digest and expiry. Inside one transaction lock the account, verify lease token, expected epoch, manifest, completed checks and freeze. Atomically promote validated rows, initialize revisions, increment epoch, mark postgres, set recovery_until and insert one outbox event. Roll back the entire transaction on any failure. Read back through the authorized API before unlocking the UI. On lost response inspect committed authority and run ID before retrying.
8. **Resume and retire.** Force a session refresh and authorized revision read on each device. Reject legacy commands and old epochs. Show offline drafts as recoverable differences requiring user review. Route all ordinary reads and writes to PostgreSQL, stop legacy jobs and remove normal Drive scopes and token access. Keep a proposed **30-day** recovery window per account with a read-only Drive snapshot and protected encrypted export, separately logged access and no automatic restore. Rehearse recovery, verify backup coverage and obtain sign-off. At expiry purge staged data and owned temporary copies under the approved retention policy, revoke residual migration access, and verify disposal. Track inaccessible originals as exceptions requiring owner action. After the final account clears recovery, retire Drive storage code, routes, credentials, workers and client adapters. Keep Google identity and v3 import/export compatibility.

## Failure and controlled recovery

|Condition|Safe response and restart point|
|---|---|
|429, timeout, lost lease or exhausted quota|Honor Retry-After, use bounded exponential backoff with jitter and a retry limit. Persist checkpoint, stop stale workers via fencing token, revalidate source before resuming. Escalate on exhaustion.|
|Consent denied, corrupted file, duplicate ID, checksum mismatch|Quarantine only the affected run. Preserve originals, require renewed consent or reviewed correction. Never auto-seed.|
|Partial staging or failed promotion|Discard visibility of incomplete rows. Retry the exact fingerprint, verify each batch. Before flip, resume legacy writes only after verifying PostgreSQL is still inaccessible and explicitly lifting the freeze.|
|Unknown commit or missed notification|Read authority, epoch, run and receipt on primary. If committed, reconcile clients and retry delivery only. Never repeat the import against a writable account.|
|Post-cutover fault|Freeze the account, revoke writer leases and drain jobs. Take a fresh PostgreSQL export including all post-cutover edits and pending receipts. Compare to the recovery snapshot and any quarantined edits. Prefer repair or isolated PostgreSQL restore plus reconciliation. Verify and advance epoch before reopening.|
|Exceptional reversal during retention|Require separate authorization. While both sides are frozen, export current v3 from PostgreSQL, reconcile newer changes with owner approval, write one verified recovery export through a controlled handback tool, re-read and compare IDs, counts and hashes. Disable PostgreSQL writes and pending events before enabling a single legacy writer with a new epoch. If proof fails stay frozen. After retirement use database recovery only.|

## Evidence required before rollout

Exercise injected failures before and after every checkpoint and authority transition. Include exact replay, two workers, changing source, revoked access, duplicate initial files, long Unicode paths, empty library, offline device returning late, two-account isolation, retention expiry, outbox replay, restore and rollback after new edits. Record anonymous run ID, stage durations, counts, checksum equality, retry totals and outcome. Never place private plans, grants, account IDs or file IDs in shared logs. Review recovery duration, cutover downtime, old-client fencing and legal deletion obligations with the owner before any live run.
