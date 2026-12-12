# TWF Product Development Master Plan

**Purpose:** A durable, execution-ready roadmap for developing TWF without re-deriving priorities, architecture and Git rules at every conversation.

**Repository:** [ahmedeid1103-dev/TWF](https://github.com/ahmedeid1103-dev/TWF)  
**Current active delivery branch:** `feature/design-system-v8`  
**Current integration branch:** `develop`  
**Production branch:** `main`  
**Plan owner:** Product owner; execution by Codex under review.

---

## 1. Product direction

TWF is an Arabic-first, multi-workspace collaboration and task-management SaaS. The first rollout is **Work-only**; Family/Friends are deferred. Keep the product a focused productivity application rather than turning it into a general-purpose Notion clone.

### Core outcomes

- Users authenticate, create or join a workspace, and safely switch between workspaces.
- Owners, Admins and Members collaborate under a fixed, server-enforced permission model.
- Users create, assign, prioritize, update and complete tasks.
- Projects optionally group workspace tasks.
- Lists, details and boards display the same persisted task state.
- Notifications and activity are derived from real domain events.
- Platform administration operates the platform without silently bypassing workspace data boundaries.
- The application remains usable in Arabic RTL and English LTR, on mobile, tablet and desktop.

### Product invariants

1. **Workspace isolation:** every protected read and write is scoped to the authenticated session, requested/active workspace and current membership.
2. **Roles:** workspace roles remain Owner, Admin and Member unless a separate policy decision is approved. No custom role builder in the MVP.
3. **Platform boundary:** Platform Super Admin is not a fourth workspace role and does not automatically gain access to tenant task content.
4. **Task domain:** use canonical statuses `backlog`, `todo`, `in_progress`, `done`; priorities `low`, `medium`, `high`, `urgent`. Day-only due dates are calendar dates, not timezone-shifted timestamps.
5. **Server authority:** client controls are presentation only. Server Actions, DAL queries and services re-check identity, membership, role and resource scope on every request.
6. **Data safety:** preserve existing user data, migration history and compatibility. No production migration or provider switch without a separate approved runbook.
7. **Design consistency:** use the current approved V8 design system, tokens, shared components and Lucide. Arabic typography, RTL behavior, accessibility and responsive layouts are first-class.
8. **No fake functionality:** no fixture counters in production, fake notification states, misleading local-only read receipts or UI controls without a real authorized operation.

---

## 2. Verified starting position (snapshot: 13 December 2026)

The following is a checkpoint, not a substitute for re-fetching GitHub before execution.

| Area | Verified position | Planning consequence |
|---|---|---|
| V8 Design System | V8 tokens, shared components, Storybook and QA work are on `feature/design-system-v8` | Retain as the visual foundation; do not start another design system |
| Workspace foundation | Workspace chooser/overview/navigation and related services/tests are present on the feature branch | Audit actual routes and close demonstrated gaps; do not rebuild completed work |
| Platform security | P0.1 directory confidentiality and P0.2 invitation transaction/tenant-isolation reports exist | Preserve their security guarantees and regression tests |
| Stage 4 R4 Tasks | Owner-approved; server projection, security tests and Tasks UI are authorized; latest recovery checkpoint had not yet reported implementation | This is the immediate active work |
| Branch baseline | Feature branch was verified at `6bcb46d2c9a05d848069e159e3b098dbe29e9540` | Re-fetch and compare before editing |
| Develop baseline | Last verified `develop` was `b01f96f527f8e7b479136ea7eadda2d40f3672e4` | Re-fetch; do not assume it is still current |
| Production | `main` is production | Never change it directly |
| Deployment | No Vercel deployment unless the owner explicitly requests it | A merge or green CI is not deployment approval |

**Branch decision:** Stage 4 R4 is the final implementation milestone on `feature/design-system-v8`. Complete V8 + Tasks, run final regression and integration review, then open one PR from `feature/design-system-v8` into `develop`. Do not add Projects, Kanban, notifications or other future roadmap work to that branch. After the PR is reviewed and merged, start each later milestone from the updated `develop` on a new, narrowly scoped feature branch.

---

## 3. Delivery roadmap

Every phase has an outcome, ordered work and an exit gate. Re-audit the repository before each phase; mark a task complete only with code/test evidence. If a capability is already complete, verify it and record evidence instead of rebuilding it.

### Phase 1 — Finish V8 and the approved Tasks experience
**Status:** Active; Stage 4 R4 is authorized.  
**Branch:** `feature/design-system-v8` only.

1. Complete server-authorized projections: My Tasks = assigned to the authenticated viewer; My Requests = created by that viewer.
2. Enforce session, active workspace and current membership on list, detail, search, filters, counts, cursors, pagination, RSC/HTML, prefetch and mutation paths.
3. Resolve participant display names only through verified membership in the authorized workspace. Never fall back to global user lookup. Keep IDs, emails, membership handles and internal denial reasons out of client DTOs, HTML/RSC, cursors, analytics and logs.
4. Keep creator, assigner and recipient semantically distinct. Infer creator-as-assigner only for the verified atomic create-and-assign workflow.
5. Preserve personal-task permissions and Owner-only assignment to another member. Do not widen access for Owner or Platform Super Admin.
6. Use existing `done` status for the dedicated Completed section; implement independent search/filter/count and pagination as approved. No fake read receipts, reassignment history, new provenance model, dependency or migration.
7. Integrate the approved UX: equal-weight My Tasks/My Requests switcher, independent state, Active/Completed, task cards/details, assignment transparency and honest loading/empty/unavailable/error states.
8. Verify English LTR, Arabic RTL, light/dark, keyboard/screen-reader behavior, touch targets, supported viewport widths and mixed-direction metadata with real browser screenshots.
9. Run focused security tests, existing regressions, typecheck, lint and production build. Commit coherent milestones with explicit file staging; preserve the seven unrelated documentation edits on the canonical local checkout.
10. Review the full branch diff against current `develop`; open one PR to `develop` after the branch is coherent. Merge only after review and green required checks.

**Exit gate:** all R4 acceptance criteria and security regressions pass; visual evidence is reviewed; the entire branch diff is understood; one PR is merged into `develop`. This closes the V8 branch.

### Phase 2 — Integrate and establish a stable baseline
**Branch:** new integration/fix branch from updated `develop` only if fixes are required; otherwise use the merged baseline.

- Reconcile the actual merged tree and commit ancestry; record the new baseline.
- Run authentication, session, workspace switching, owner provisioning, invitation, membership, Platform and Tasks regressions together.
- Verify schema/migration history and environment assumptions using the approved development-only workflow.
- Resolve integration defects in a focused branch/PR. Do not use this phase to smuggle in unrelated features.

**Exit gate:** integrated `develop` passes the required cross-feature suites, with no unexplained migration, authorization or runtime regression.

### Phase 3 — Complete workspace management and membership
**Branch:** one focused feature branch per coherent milestone from updated `develop`.

- Verify first sign-in, workspace creation, Owner provisioning, chooser and safe workspace switching.
- Complete member roster and invitation lifecycle: create, accept, cancel/revoke, expiry, duplicate prevention and existing-account handling.
- Enforce the fixed Owner/Admin/Member policy, last-Owner protection, no self-promotion and immediate denial after membership revocation.
- Finish required workspace metadata/settings and auditable lifecycle actions.
- Keep Platform Super Admin separate from workspace membership and task access.

**Exit gate:** role matrix tests, invitation lifecycle tests, active-workspace race tests and cross-workspace negative tests pass.

### Phase 4 — Mature the core task workflow
- Audit actual task CRUD and complete only missing operations: edit, assign, priority, due date and canonical status transitions.
- Complete task details, comments and immutable activity history only against verified schema and approved permissions.
- Enforce optimistic concurrency/version checks, duplicate-submission protection and safe rollback.
- Complete server-side search, filters, counts, sorting and stable pagination.
- Keep creator, assigner and recipient attribution truthful; never fabricate historical provenance.

**Exit gate:** task operations are server-authorized, concurrency-safe and consistent across list, detail and Overview.

### Phase 5 — Projects and Kanban
- Define the minimal project model; projects are optional groupings inside a workspace, not a new permission boundary.
- Build real project list/detail/create/edit workflows with validated server operations.
- Add the approved Kanban library only after compatibility and accessibility review.
- Persist board moves through the same task service used by list/detail.
- Provide keyboard alternatives, screen-reader announcements, mobile behavior and rollback on failed mutations.

**Exit gate:** board, list and detail show the same authoritative task state; no N+1 regressions or inaccessible drag-only operation.

### Phase 6 — Collaboration and notifications
- Define a real domain-event catalogue for assignments, mentions, invitations and approved task/workspace changes.
- Build recipient-scoped notification inbox, unread counts and server-persisted read state.
- Choose realtime transport through an ADR based on actual need and measured performance.
- Persist events before delivery. Realtime messages are content-free hints; the receiver fetches current authorized state from the server.
- Test reconnect, missed events, duplicates, expiry, workspace switching and fallback behavior.

**Exit gate:** notification privacy, tenant scoping, read state and delivery recovery pass integration tests. Do not implement realtime cursors or chat.

### Phase 7 — Overview, reporting and platform operations
- Extend the existing Workspace Overview with useful metrics derived from real persisted data.
- Define reports and exports before implementation; scope all aggregates to workspace and role.
- Improve platform tools for approved company/workspace/user operations without tenant-data bypass.
- Keep Super Admin support access least-privilege, exceptional, approved and audited.
- Make audit history useful without storing secrets or unnecessary task content.

**Exit gate:** metrics reconcile with source data; reports and platform operations pass authorization and privacy tests.

### Phase 8 — Integrations and automation
- If Sales Hub integration remains required, define a versioned server-to-server API contract for the required entities.
- Keep Sales Hub and TWF databases separate. TWF must not query Sales Hub using cross-database SQL.
- Add scoped credentials, rotation, rate limits, timeouts, retries/backoff, idempotency, validation and safe audit logs.
- Automate only repetitive workflows backed by observed user value; retain manual fallback and a kill switch.
- Defer AI task generation or autonomous actions until separately specified and approved.

**Exit gate:** contract, security, idempotency and provider-outage tests pass; no unapproved credential or production configuration changes.

### Phase 9 — Production hardening and release readiness
- Complete threat-model review across auth, sessions, memberships, Server Actions, DAL, tasks, projects, invitations, notifications, platform operations and integrations.
- Review migration ordering, constraints, indexes, backups, retention and restore drills on isolated non-production data.
- Measure route latency, query counts, pagination, rendering, bundle size, workspace switching and notification delivery.
- Add structured redacted logs, error monitoring, health signals and incident ownership.
- Complete accessibility and visual-regression baselines across Arabic/English, themes and supported viewports.
- Require CI, security, E2E, build and migration gates appropriate to the release.
- Prepare rollback and release runbooks.

**Exit gate:** a documented release candidate passes all required gates. A merge to `main`, production migration and Vercel deployment are separate owner-approved actions. Never infer deployment approval from a successful PR.

### Phase 10 — Continuous improvement
- Keep system contract, architecture, security matrix, design-system guidance, ADRs and runbooks synchronized with implementation.
- Prioritize new work using real usage feedback, support issues, defects, measurable friction, dependencies and maintenance cost.
- Review deferred scope deliberately; do not silently add custom roles, billing, enterprise SSO, Gantt, rich block editor, public sharing, guest roles, file uploads, recurring tasks, subtasks, dependencies, AI task generation, chat, native apps or speculative analytics.
- Use the repeatable Issue-to-Codex loop below for every milestone.

**Exit gate:** every new milestone has a product outcome, scoped issue, owner-approved acceptance criteria and explicit branch/release decision.

---

## 4. Architecture guardrails

### Application architecture
- Modular monolith: one Next.js App Router application; no premature microservices or monorepo.
- TypeScript strict; React; approved Tailwind/shadcn/Radix/Lucide design system.
- PostgreSQL with Drizzle and the repository's approved migration workflow.
- Better Auth owns identity, sessions and Organization membership.
- Server Components handle initial authorized reads; Client Components handle interactive controls.
- Server Actions invoke domain services through a server-only DAL and shared validation.
- No direct browser-to-database access and no parallel API layer duplicating Server Action CRUD.

### Authorization and privacy
- Every action re-derives session, active workspace, membership and role on the server.
- Every tenant-owned query includes workspace/organization scope.
- Platform rights never imply workspace data rights.
- Never trust client actor, role, workspace, recipient, provenance, cursor or permission claims.
- Use safe DTOs and generic denial responses. Do not log tokens, credentials or private task content.
- Membership removal, session revocation and workspace switching must invalidate protected access immediately on the next server request.

### Data and migration
- Inspect current schema and migration history before every schema task.
- Prefer additive, backward-compatible migrations and explicit stop/go gates.
- Use disposable synthetic fixtures for integration tests.
- Never reset a shared database or access production data for routine tests.
- Production migration, cutover and rollback require separate reviewed runbooks and explicit approval.

### Design and accessibility
- Use the approved V8 tokens/components; no parallel visual system.
- Arabic RTL and English LTR must work across layouts, forms, menus, dates, mixed-script content and navigation.
- Test mobile first while retaining desktop/tablet quality.
- Keyboard, screen-reader, contrast, focus, reduced-motion and touch-target checks are release requirements.

---

## 5. Git and release policy

| Branch | Meaning | Rule |
|---|---|---|
| `main` | Production | Never edit directly; merge only through an approved PR |
| `develop` | Preview/integration | Receives reviewed feature PRs; no direct unreviewed commits |
| `feature/*` | One coherent milestone | Branch from the latest correct base; short-lived and narrowly scoped |

### Current V8 branch
- Finish Stage 4 R4 as the final implementation scope on `feature/design-system-v8`.
- Open one PR: `feature/design-system-v8` → `develop`.
- Do not add later Projects/Kanban/Notifications work to this branch.

### Later work
- Start the next feature branch from the updated `develop` after integration.
- Use one branch and one PR per coherent milestone.
- Use explicit path staging; never `git add -A` when unrelated user changes exist.
- Never force-push. Fetch and reconcile if the remote moves.
- Do not create a branch from stale local state.
- Do not delete or overwrite unrelated worktrees, stashes, untracked evidence or documentation edits.

### Deployment
- `develop` is the preview integration branch; `main` is production.
- Do not deploy to Vercel, alter production environment variables or trigger production migration unless the owner explicitly asks.
- A PR merge, a Vercel preview and a production deployment are distinct operations.

---

## 6. Standard Issue-to-Codex execution loop

Use this for every milestone so the owner does not need to re-explain the process.

1. **Issue first:** create/update one GitHub Issue with goal, current source paths, scope, exclusions, dependencies, acceptance criteria, security cases and exact test commands.
2. **Inspect:** Codex verifies repository, branch, HEAD, remotes, status, worktrees and current source. Preserve all existing local work.
3. **Plan only where needed:** provide a short implementation sequence. Require architecture review only for new data models, migrations, permission changes, external integrations or irreversible decisions.
4. **Implement:** work in coherent slices. Do not stop after a plan or routine preflight once the task is authorized.
5. **Verify:** run focused tests after each slice, then relevant regression, typecheck, lint and build. Browser/screenshot checks are required for UI work.
6. **Checkpoint:** commit only explicit files, push the same feature branch and report SHA, changed paths, commands/results, evidence, Git status, limitations and next step to the Issue.
7. **Review loop:** ChatGPT reads the Issue and actual diff/evidence, posts actionable corrections and the next instruction directly to the Issue. Codex continues without making the owner shuttle messages.
8. **PR:** open only when the milestone is coherent and required checks are green. Describe scope, tests, screenshots, risks and rollback.
9. **Merge:** merge only into the correct target branch after review and required checks. Production `main` requires an explicit release decision.
10. **Close:** update the roadmap and issue with the merged SHA, final evidence and next milestone.

**Routine checkpoints are not approval gates.** Stop only for a real blocker, security/scope discrepancy, failed acceptance criterion, destructive or irreversible action, migration, permission expansion, new dependency with material impact, production operation or a decision reserved to the owner.

---

## 7. Definition of done for every milestone

- [ ] The change solves the stated product outcome and stays within approved scope.
- [ ] Existing data, migrations, users and unrelated work are preserved.
- [ ] Server authorization and tenant isolation are enforced on every request path.
- [ ] Unit/integration/security tests cover positive and negative cases.
- [ ] Existing relevant regressions pass.
- [ ] TypeScript, lint and production build pass where applicable.
- [ ] UI work has inspected screenshots at supported widths, locales and themes.
- [ ] Accessibility and responsive checks pass.
- [ ] No secrets or sensitive payloads appear in client bundles, URLs, logs or issue comments.
- [ ] Git diff contains only intended files; commit and remote SHA are recorded.
- [ ] Documentation and roadmap status match the actual implementation.
- [ ] PR target and deployment permissions are correct.

---

## 8. Explicitly deferred / not authorized by this plan

This roadmap is a sequencing guide, not blanket implementation authorization. Separate owner approval is required for:
- New database migrations or destructive data operations beyond an already approved migration.
- Permission/role expansion, private-task policy changes or platform support access to tenant content.
- New external providers, dependencies, credentials or production environment changes.
- Vercel deployment, production migration, production cutover or merge to `main`.
- Billing, enterprise SSO, custom roles, rich block editor, Gantt, real-time cursors, public task sharing, guest roles, file uploads, recurring tasks, subtasks, dependencies, chat, native mobile applications and AI-generated/autonomous task actions.

When a source document conflicts with a newer explicit owner decision, follow the newest approved decision and update the system contract/ADR before implementation. Never silently resolve a material policy conflict.

---

## 9. Current next action

**Finish Stage 4 R4 on `feature/design-system-v8`** using GitHub Issue #31 as the shared handoff. The server-side task projection and security tests come first, then the approved Tasks UI, then full QA. After that, perform one final branch review and PR into `develop`. Do not start a new TWF feature branch until this branch has been integrated.

This document is the long-term reference. At the start of each future milestone, re-fetch the current repository state and update only the status/evidence—not the roadmap sequence—unless the product owner approves a change.
