# TWF Product Development Master Plan

**Purpose:** One product-wide, execution-ready roadmap for taking TWF from its verified repository baseline through a complete Work-only product, production readiness, launch and continuous operation.

**Repository:** [ahmedeid1103-dev/TWF](https://github.com/ahmedeid1103-dev/TWF)  
**Product owner:** Product owner; implementation by Codex under review.  
**Roadmap:** 18 gated stages.  
**Scope:** The TWF product only. This document lives in the Plans repository; updating it does not authorize or modify TWF code.

---

## 1. Product direction

TWF is an Arabic-first, multi-workspace collaboration and task-management SaaS. The first rollout is **Work-only**. Family/Friends workspaces are deferred. Keep TWF a focused productivity application, not a general-purpose Notion clone.

### Core outcomes

- Users authenticate, create or join a Workspace, and safely switch between workspaces.
- Owners, Admins and Members collaborate under a fixed, server-enforced permission model.
- Users create, assign, prioritize, update and complete tasks.
- Projects optionally group workspace tasks.
- Lists, details and boards display the same persisted task state.
- Comments, activity and notifications are derived from real domain events.
- Workspace and platform administration respect separate security boundaries.
- The application works in Arabic RTL and English LTR, on mobile, tablet and desktop.
- Production operation includes monitoring, recovery, support and evidence-based maintenance.

### Product invariants

1. **Workspace isolation:** every protected read and write is scoped to the authenticated session, requested/active Workspace and current membership.
2. **Roles:** workspace roles remain Owner, Admin and Member unless a separate policy decision is approved.
3. **Platform boundary:** Platform Super Admin is not a workspace role and does not automatically gain access to tenant task content.
4. **Task domain:** canonical statuses are \`backlog\`, \`todo\`, \`in_progress\`, \`done\`; priorities are \`low\`, \`medium\`, \`high\`, \`urgent\`.
5. **Server authority:** client controls are presentation only. Server Actions, services and DAL queries re-check identity, membership, role and resource scope.
6. **Data safety:** preserve user data, migration history and compatibility. No production migration, provider cutover or destructive operation without a separate reviewed runbook and approval.
7. **Design consistency:** use the approved V8 tokens, shared components and Lucide. Arabic typography, RTL, accessibility and responsive layouts are first-class.
8. **No fake functionality:** no fixture counters in production, fake notification states, fabricated activity or UI actions without real authorized operations.

---

## 2. Verified starting position

Snapshot: **14 December 2026**. The latest verified TWF integration baseline for this refresh is develop at 419443fe636ff9b508f1532333fbc27af8adb999. Re-fetch GitHub before executing any stage; this snapshot is a planning aid, not proof of current runtime state.

| Area | Evidence / current assessment | Planning consequence |
|---|---|---|
| V8 Design System | V8 tokens, shared components, Storybook and QA work are present on \`feature/design-system-v8\` | Retain as the visual foundation; do not start another design system |
| Workspace foundation | Workspace chooser, overview, navigation and related services/tests exist on the feature branch | Verify and close demonstrated gaps; do not rebuild completed work |
| Platform security | Directory confidentiality and invitation transaction/tenant-isolation work has been reported | Preserve security guarantees and regression tests |
| Tasks R4 | Commit \`86b067b0c9436ec52e0121598a3bb9a92826a777\` was reported pushed on \`feature/design-system-v8\`; 75 unit tests, PostgreSQL security tests, 72 responsive list combinations and 36 creation-form combinations were reported passing; TypeScript and production build passed, with one existing lint warning | Review the actual diff and CI evidence; physical-device and screen-reader testing remain unverified |
| Design QA | Responsive browser checks and V8 QA artifacts exist | Continue manual accessibility and visual review |
| Production | \`main\` is production; \`develop\` is integration/preview | Never change \`main\` directly |
| Deployment | No Vercel deployment unless the owner explicitly requests it | A green PR or merge is not deployment approval |

**Immediate sequence:** complete the authorized V8/Tasks review and integration gate first. Do not add Projects, Kanban, notifications or unrelated roadmap features to \`feature/design-system-v8\`. After the correct integration baseline is available, start later milestones from the updated \`develop\` on focused feature branches.

---

## 2.1 Product benchmark and feature-discovery decision

A focused benchmark of Odoo 19, Asana, ClickUp, Linear and monday.com has been completed against the verified TWF develop baseline. The detailed evidence and 32-candidate decision matrix are maintained in [TWF Product Benchmark and Feature Discovery](TWF_PRODUCT_BENCHMARK_AND_FEATURE_DISCOVERY.md).

**Roadmap decision:** retain the 18 existing stages and every existing task ID. Add 20 new, uncompleted tasks to Stages 06–12 and 15. The existing 87 tasks remain unchanged; the roadmap now contains 107 tasks. The Plans migration upgrades the existing TWF plan by stable task ID, preserves each existing done state and carries forward unmatched legacy/user-created tasks. New tasks begin incomplete.

**Product boundary:** TWF remains a focused, Work-only, Workspace-led product, not an ERP clone. Request, approval, activity and task lifecycles remain distinct. The four canonical task statuses remain backlog, todo, in_progress and done; one accountable assignee remains the default. Public self-registration, anonymous external forms, custom roles, multi-assignee tasks, full accounting/inventory/payroll, chat and a full knowledge base are not part of the current V1 scope.

**Critical implementation gates:** the latest database review still requires positive evidence for the develop database binding, reproducible runtime-role provisioning, database-enforced tenant isolation, migration provenance and a tested backup/restore workflow. File uploads additionally require a separate object-storage backup and quota policy. Do not introduce new tenant-scoped feature tables or enable uploads before the relevant reviewed security and recovery gates pass. The current $0/month infrastructure constraint and lack of an approved Production database remain in force.

## 3. The 18-stage product roadmap

Each stage has a product outcome, ordered work and an exit gate. Re-audit the repository before implementation. If a capability already works, verify it and record evidence rather than rebuilding it.

### Stage 00 — Product Audit and Scope Definition

**Outcome:** one verified baseline and a complete product delivery sequence.

- Audit repository branches, routes, modules, schemas, migrations, permissions, tests, documentation and open issues.
- Reconcile implemented, partial, documented-only and unverified capabilities against the approved product contract.
- Reconcile the completed feature with the actual latest \`develop\` baseline.
- Record SHAs, test evidence, blockers and dependencies.
- Prioritize from real user evidence and product risk.
- Close the V8 branch through one reviewed PR when its acceptance gate is met.

**Exit gate:** product inventory, architecture gaps, release scope and dependency order are documented; the correct integration baseline is verified.

### Stage 01 — Design System and Application Shell

**Outcome:** one consistent design foundation for every module.

- Complete V8 tokens, semantic roles, shared components and Storybook.
- Complete the authenticated Workspace-led shell, shared header and responsive navigation.
- Standardize page frames, settings entry points, component APIs and loading boundaries.
- Preserve approved Login and Account compositions.
- Verify light/dark themes, Arabic/English, responsive widths and component states.

**Exit gate:** new modules can use the shared foundation without inventing separate navigation or component systems.

### Stage 02 — Authentication and Account Management

**Outcome:** secure identity and session lifecycle.

- Complete sign-in, invitation-gated registration, email verification policy, password change and recovery.
- Complete profile, active-session and device management.
- Verify logout, session expiry, revocation and account switching.
- Test browser history, stale cookies, direct URLs and cached payloads.
- Keep registration policy and session lifetime aligned with approved decisions.

**Exit gate:** the account lifecycle works end-to-end and every protected request independently verifies the current session.

### Stage 03 — Platform Super Admin and Owner Onboarding

**Outcome:** reliable platform bootstrap and customer onboarding.

- Complete protected platform directories and operations.
- Complete Owner invitation creation, normalization, expiry, cancellation and one-time acceptance.
- Support matching existing accounts and invitation-gated new accounts.
- Provision the Workspace and initial Owner membership atomically.
- Complete safe platform audit events and operational history.

**Exit gate:** Super Admin can onboard and operate the platform without automatic access to private workspace content.

### Stage 04 — Workspace Management

**Outcome:** reliable multi-workspace context and isolation.

- Complete workspace creation, chooser, active selection and safe switching.
- Complete required workspace settings and auditable lifecycle actions.
- Handle no workspace, one workspace, multiple workspaces, long names, loading and errors.
- Verify stale context and cache invalidation during switching.
- Keep the Better Auth Organization as the authoritative tenant identity.

**Exit gate:** workspace operations are reliable and all workspace-owned records remain isolated.

### Stage 05 — Members, Teams and Permissions

**Outcome:** complete people and access management.

- Complete member roster and invitation lifecycle.
- Enforce Owner/Admin/Member and last-Owner protection.
- Implement team membership and team visibility only after explicit policy decisions.
- Define team assignment and hierarchy rules separately from security roles.
- Test member removal, role changes, invitation escalation and immediate permission revocation.

**Exit gate:** every member/team operation is server-authorized and the role matrix passes positive and negative tests.

### Stage 06 — Complete Task Management

**Outcome:** a complete, dependable task lifecycle.

- Complete My Tasks and My Requests with server-authorized projections.
- Complete task creation, editing, assignment, priority, due date and canonical status transitions.
- Complete task detail and honest loading, empty, unavailable and error states.
- Complete search, filters, counts, sorting and stable pagination.
- Preserve creator, assigner and recipient semantics; do not invent historical provenance.
- Ensure task operations are concurrency-safe and workspace-scoped.

- Add bounded parent/child subtasks and checklists, with same-workspace integrity and explicit parent completion rules.
- Add task dependencies with cycle detection and derived blocker indicators; preserve the four canonical task statuses.
- Add idempotent recurring schedules, reusable task templates and safe server-authorized bulk actions.
- Define start-date, due-time and timezone semantics without changing existing all-day due-date behavior.
**Exit gate:** task CRUD, priority, hierarchy, dependencies, recurrence, templates, scheduling and bulk operations work end-to-end under server authorization and reflect the same authoritative records in every task view.

### Stage 07 — Project Management

**Outcome:** optional project organization for workspace tasks.

- Define the minimal project model and permissions.
- Implement project listing, creation, editing, details and archive behavior.
- Associate tasks with projects.
- Add project filtering and progress based on real records.
- Verify project scope, retention and cross-workspace denial.

- Add project templates that instantiate fresh workspace-scoped records rather than copying history or stale member identifiers.
- Add milestones and immutable, dated project status updates with explicit authorship and honest progress semantics.
**Exit gate:** projects group tasks with templates, milestones and truthful status snapshots without becoming a second tenant or an unapproved permission boundary.

### Stage 08 — Task Views and Kanban

**Outcome:** accessible multiple views over one task model.

- Implement the persisted Kanban board after library compatibility review.
- Keep board, list and task details synchronized.
- Provide keyboard alternatives and screen-reader announcements.
- Make narrow-screen navigation intentional.
- Test failed moves, rollback, stale versions and concurrent edits.

- Add calendar and timeline/Gantt views over the same authoritative task records after date and dependency semantics are stable.
- Add personal saved views first; workspace-shared views require an explicit permission policy.
**Exit gate:** list, Kanban, calendar, timeline and saved views show the same persisted task state; drag-and-drop is not the only available interaction.

### Stage 09 — Collaboration, Comments and Activity

**Outcome:** trustworthy task discussion and history.

- Complete task comments and detail context.
- Define the real domain-event catalogue.
- Implement comment permissions and truthful attribution.
- Preserve useful activity history with safe metadata.
- Define retention and edit/delete rules.

- Add secure task/project attachments and linked documents only after storage quota, private access and separate object-storage backup are verified.
- Add lightweight follow-up activities (to-do, call, meeting, review) as records distinct from tasks.
- Add task watchers and secure mentions while retaining one accountable assignee per task.
**Exit gate:** comments, mentions, watchers, attachments and follow-up activities are persisted, authorized, correctly attributed and privacy-safe; storage recovery is verified before uploads.

### Stage 10 — Notifications and Realtime Updates

**Outcome:** reliable user notifications and recoverable updates.

- Build a server-backed recipient-scoped notification inbox.
- Persist read/unread state and secure destination links.
- Select realtime delivery through an ADR based on measured need.
- Persist events before delivery; realtime payloads are content-free hints.
- Test reconnect, missed-event recovery, duplicates, account/workspace switching and fallback behavior.

- Add per-user notification preferences and scheduled reminders, beginning with in-app delivery and retaining mandatory security notices.
**Exit gate:** notification privacy, tenant scoping, user preferences, scheduled reminders, read state and delivery recovery pass integration tests. Do not add chat or realtime cursors.

### Stage 11 — Dashboard, Reporting and Analytics

**Outcome:** accurate operational visibility.

- Complete Workspace Overview using real persisted metrics.
- Deliver role-scoped workspace reports.
- Add exports only for defined user needs.
- Reconcile aggregates with source records.
- Keep Platform reporting separate from private workspace content.

- Add role-scoped workload visibility based on optional effort estimates and explicitly configured capacity; do not build HR shift or attendance planning.
- Add workspace-wide search across implemented entities with strict authorization and bounded results.
**Exit gate:** metrics, workload/capacity and global search reconcile with source data and pass authorization, performance and privacy tests.

### Stage 12 — Integrations and Automation

**Outcome:** safe, useful external integrations.

- Define the Sales Hub integration boundary and versioned API contract if still required.
- Keep Sales Hub and TWF databases separate; no cross-database SQL.
- Use scoped credentials, rotation, rate limits, timeouts, retries, idempotency and redacted audit logs.
- Automate only proven repetitive workflows.
- Retain manual fallback and operational kill switches.

- Add authenticated internal request forms and a triage inbox; accepted requests may create/link tasks while keeping request states separate.
- Add a distinct approval request/step model with required/optional approvers, sequential/parallel decisions and attributed outcomes.
- Add bounded trigger-condition-action automations with an allowlist, idempotency, run history, rate limits and a kill switch.
**Exit gate:** request intake, approval decisions and bounded automations pass authorization, idempotency, audit, failure-recovery and manual-fallback tests. No unapproved credentials or production configuration changes.

### Stage 13 — Complete UX and Accessibility

**Outcome:** one professional and accessible experience.

- Apply V8 consistently across implemented modules.
- Verify Arabic RTL and English LTR, light/dark and responsive layouts.
- Complete keyboard, focus, labels, contrast and reduced-motion checks.
- Establish reviewed visual-regression baselines.
- Perform screen-reader and physical-device testing.
- Standardize empty, loading, error and unavailable states.

**Exit gate:** supported locales, themes, viewports and interaction methods pass automated and manual review.

### Stage 14 — Performance and Reliability

**Outcome:** measurable speed and dependable recovery.

- Harden concurrent edits and task state consistency.
- Measure route latency, query counts, bundle size and workspace switching.
- Remove N+1 queries, unbounded fetches and unnecessary client code.
- Test slow networks, offline transitions, retries and stale tabs.
- Establish structured, redacted observability and actionable health signals.

**Exit gate:** agreed performance targets pass in repeatable conditions and critical flows recover safely from failures.

### Stage 15 — Security, Privacy and Data Integrity

**Outcome:** independent proof of security and recoverability.

- Review every protected read, Server Action, service and DAL query.
- Test cross-workspace IDOR, role escalation, stale context and revoked membership.
- Verify RLS, restricted database grants, secret handling, headers and redacted logging.
- Audit migration ordering, constraints, indexes and environment separation.
- Test backup integrity, restore drills and migration rollback using disposable synthetic data.
- Close critical and high-severity security findings.

- Maintain an immutable workspace administrative audit trail separate from the user-facing activity feed, with redacted metadata and role-scoped access.
**Exit gate:** tenant isolation, permission enforcement, immutable audit integrity, storage privacy, migration safety and recovery pass independent negative tests.

### Stage 16 — Production Infrastructure and Release Readiness

**Outcome:** a release candidate that can be launched safely after approval.

- Complete CI, staging and release decision checks.
- Separate development, staging and production resources.
- Define secrets, least-privilege roles and rotation.
- Complete health checks, monitoring, alert ownership and incident runbooks.
- Prepare migration, backup recovery and rollback procedures.
- Prepare release notes, known-risk register and owner approval checklist.

**Exit gate:** production-like staging passes all release gates. PR, merge to \`main\`, hosted migration and Vercel deployment remain separate owner-approved actions.

### Stage 17 — Pilot, Launch and Continuous Operations

**Outcome:** controlled launch and sustainable product operation.

- Keep architecture decisions and living documentation current.
- Use the repeatable Issue-to-Codex delivery loop.
- After separate release approval, run a controlled pilot and collect user feedback.
- Monitor errors, security, performance, support and reliability.
- Prioritize maintenance and product improvements from evidence.
- Maintain incident ownership, recovery and release discipline.

**Exit gate:** after explicit release approval, TWF is operating with monitoring, support, recovery and a continuous improvement cycle.

---

## 4. Work-only V1 scope

### Included in the first production release

- Authentication and Account management.
- Platform Super Admin and Owner onboarding.
- Workspaces and workspace switching.
- Members, teams and approved permissions.
- Tasks, My Tasks and My Requests.
- Projects and Kanban.
- Comments and activity.
- Notifications and approved realtime updates.
- Workspace Overview and defined reports.
- Arabic/English, light/dark and responsive experience.
- Security, backups, monitoring and production operations.

### Explicitly deferred unless separately approved

Family/Friends workspaces, billing, enterprise SSO, custom role builder, rich block editor, Gantt, real-time cursors, public task sharing, guest roles, file uploads, recurring tasks, subtasks, dependencies, chat, native mobile applications, AI task generation and speculative analytics.

---

## 5. Architecture and security guardrails

### Application architecture

- Modular monolith: one Next.js App Router application and one deployable product.
- TypeScript strict, PostgreSQL, Drizzle and the approved migration workflow.
- Better Auth owns identity, sessions, Organizations and memberships.
- Server Components handle initial authorized reads; Client Components handle interactive controls.
- Typed Server Actions call domain services through a server-only, organization-scoped DAL.
- No direct browser-to-database access and no duplicate REST CRUD layer.

### Authorization and privacy

- Re-derive session, active Workspace, membership and role on every protected request.
- Scope every tenant-owned query to the verified organization ID.
- Platform rights never imply workspace data rights.
- Never trust client actor, role, workspace, recipient, provenance or permission claims.
- Use safe DTOs and generic denial responses.
- Do not log credentials, tokens or private task content.
- Membership removal and session revocation must deny protected access on the next server request.

### Data and migration

- Inspect schema and migration history before every schema task.
- Prefer additive, backward-compatible migrations and explicit stop/go gates.
- Use disposable synthetic fixtures for integration tests.
- Never reset a shared database or access production data for routine tests.
- Production migration, cutover and rollback require separate reviewed runbooks and explicit approval.

### Design and accessibility

- Use approved V8 tokens and shared components.
- Arabic RTL and English LTR must work across layouts, forms, menus, dates and mixed-script content.
- Verify mobile, tablet and desktop.
- Keyboard, screen-reader, contrast, focus, reduced-motion and touch-target checks are release requirements.

---

## 6. Git, review and release policy

| Branch | Meaning | Rule |
|---|---|---|
| \`main\` | Production | Never edit directly; merge only through an approved PR |
| \`develop\` | Integration/preview | Receives reviewed feature PRs |
| \`feature/*\` | One coherent milestone | Branch from the latest correct base; keep scope narrow |

- Use one feature branch and one PR per coherent milestone.
- Review the actual diff, test evidence and branch ancestry.
- Never force-push or overwrite unrelated work.
- Use explicit path staging when working in a local checkout with unrelated changes.
- Do not deploy to Vercel, change production secrets, run production migrations or merge to \`main\` without explicit approval.
- A green CI run, an open PR or a merge is not deployment authorization.

---

## 7. Standard Issue-to-Codex execution loop

1. **Issue first:** define goal, context, source paths, scope, exclusions, dependencies, acceptance criteria, security cases and exact test commands.
2. **Inspect:** Codex verifies repository, branch, HEAD, remotes, status and worktrees. Preserve existing local work.
3. **Plan:** request architecture review for new models, migrations, permission changes, external integrations or irreversible decisions.
4. **Implement:** work in coherent slices and keep changes within the approved scope.
5. **Verify:** run focused tests, regressions, typecheck, lint and build. UI work also requires browser evidence and visual review.
6. **Checkpoint:** report SHA, changed paths, commands/results, screenshots, limitations and final Git status to the Issue.
7. **Review loop:** inspect actual diffs and evidence; add actionable corrections to the Issue.
8. **PR:** open only when the milestone is coherent and required checks are green.
9. **Merge:** merge only to the correct target branch after owner review and approval.
10. **Close:** update roadmap status and evidence only after verified completion.

Routine checkpoints do not require repeated permission. Stop for a real blocker, security/scope discrepancy, failed acceptance criterion, destructive action, unapproved migration, permission expansion, production operation or owner-reserved decision.

---

## 8. Definition of done

- [ ] The product outcome and scope are satisfied.
- [ ] Existing users, data, migrations and unrelated work are preserved.
- [ ] Server authorization and workspace isolation are enforced on every request path.
- [ ] Unit, integration and negative security tests pass.
- [ ] Relevant existing regressions pass.
- [ ] TypeScript, lint and production build pass where applicable.
- [ ] UI evidence covers supported locales, themes and viewports.
- [ ] Accessibility and responsive checks pass.
- [ ] No secrets or sensitive payloads appear in client bundles, URLs, logs or issues.
- [ ] The Git diff contains only intended changes.
- [ ] Documentation and roadmap status match verified implementation.
- [ ] PR target and deployment permissions are correct.

---

## 9. Current next action

Complete the existing V8/Tasks review and integration gate using the actual TWF repository state. Do not rebuild verified work. Once the integration baseline is approved, begin the next authorized stage on a focused feature branch from the correct updated base.

This roadmap is the single product-wide source of truth. Update progress from evidence; change its sequence or scope only after product-owner approval.
