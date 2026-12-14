# TWF Product Benchmark and Feature Discovery

**Date:** 14 December 2026  
**Product:** TWF — Work-only, Workspace-led task and workflow management  
**TWF code baseline:** `develop` at `419443fe636ff9b508f1532333fbc27af8adb999`  
**Roadmap source:** `ahmedeid1103-dev/Plans`  
**Roadmap baseline:** 18 stages, 87 existing task IDs  
**Decision:** retain all 18 stages and all existing task IDs; add 20 new uncompleted tasks (107 total).

---

## Executive decision

TWF should learn from Odoo's connected business workflows, not attempt to become an ERP. The most valuable additions are:

1. A richer but still accountable task model: subtasks, checklists, dependencies, recurrence, templates, scheduling and safe bulk actions.
2. Project structure that helps teams execute repeatable work: project templates, milestones and dated status updates.
3. Better ways to view the same work: calendar, timeline and saved views.
4. Collaboration around work: attachments, follow-up activities, watchers and mentions.
5. Reliable workflow intake: internal requests, triage, approvals and bounded automation.
6. Management visibility: workload/capacity and authorized global search.
7. Stronger governance: a workspace administrative audit trail separate from the user-facing activity feed.

The benchmark approves 20 roadmap tasks across existing Stages 06–12 and 15. It does not authorize implementation, database migrations, provider changes, Vercel deployments or a commercial launch.

**Keep the product boundary:** Work-only; one Workspace tenant; Owner/Admin/Member; Platform Super Admin separate; invitation-only onboarding; one accountable assignee; canonical task statuses remain `backlog`, `todo`, `in_progress`, `done`. Request and approval states must not be mixed into task statuses.

## 1. Scope, method and evidence rules

This review compares official product documentation and feature references for:

- Odoo 19 Project, Approvals, Helpdesk, Planning, Timesheets, Activities, Documents and Automation Rules.
- Asana work/project management, forms, approvals, views and workload.
- ClickUp tasks, hierarchy, recurrence, templates, time tracking and knowledge features.
- Linear issues, triage, projects, initiatives, cycles and saved views.
- monday.com WorkForms, automations and workload/capacity.

It then compares those capabilities with the actual TWF source at the pinned develop commit and the current 18-stage roadmap.

Evidence classifications used:

- **Implemented:** visible in the pinned TWF source and backed by a real path/service/schema.
- **Partial:** a real implementation exists but the full lifecycle or expected operation is missing.
- **Planned:** present in the approved roadmap but not implemented in the pinned develop source.
- **New:** not in the existing roadmap and selected for addition.
- **Deferred / not recommended:** intentionally excluded from the current V1 delivery sequence.

Marketing pages are useful for discovering capabilities; implementation decisions are grounded in product documentation, source code, schema and the existing product contract. Availability and pricing can vary by vendor plan.

## 2. Verified TWF baseline

### 2.1 Existing product foundation

The pinned develop tree contains:

- Better Auth identity, sessions and account/security flows.
- Platform Super Admin routes and protected platform directories.
- Owner invitation and onboarding flows.
- Workspace context, membership and member invitation functionality.
- Workspace Overview based on persisted task data.
- My Tasks and My Requests with workspace-scoped projections, search/filter inputs, cursor pagination, task detail and completion.
- V8-related design foundations and shared UI code present in the current repository tree.

The roadmap already covers projects, Kanban, collaboration, comments, notifications, reporting, integrations and release readiness. Those planned capabilities must not be counted as implemented merely because their roadmap tasks exist.

### 2.2 Task implementation gaps confirmed in source

The current workspace task schema contains the task identifier, workspace/organization ID, creator, assignee, title, description, date-only due date, canonical status and timestamps. In this baseline:

- The task schema does not yet contain a priority column, start date, due time, project relation, parent-task relation, dependency relation, recurrence definition, template reference or attachment metadata.
- The task read projection returns the task fields currently present and exposes the task to its creator and/or assignee under the active workspace.
- The task service supports task creation and completion. The current create flow supports personal creation and Owner-authorized assignment to another workspace member.
- The task completion service permits the assigned user to complete the task.
- The current UI includes My Tasks / My Requests, active/completed sections, search, status filtering, pagination, task detail and task creation. It is not a full edit/priority workflow.
- The Workspace Overview currently summarizes the signed-in user's assigned/created tasks and recent task activity; it is not yet a complete team analytics dashboard.

**Important reconciliation:** the roadmap product contract names priorities (low, medium, high, urgent), but the pinned task table does not yet persist a priority field. Priority therefore remains a planned task capability, not a verified implemented one.

### 2.3 Security and infrastructure gates

The database architecture review in TWF Issue #34 identifies important gates that remain separate from feature design:

- Positive evidence of the effective develop database binding is still required; masked Vercel secrets cannot be inferred to be empty or valid.
- Runtime-role provisioning and the migration history need a reproducible source of truth.
- Application/service-level workspace authorization exists, but database-enforced tenant isolation has not yet been independently proven by direct SQL tests under the restricted runtime role.
- The current reviewed RLS policies do not independently prove tenant isolation; do not treat “RLS enabled” as proof that cross-workspace reads/writes are blocked.
- A repeatable backup and restore procedure is not yet verified.
- The current infrastructure constraint is $0/month for approximately 12 months. The existing Supabase Free topology has no approved Production database; the current two project slots are occupied.
- Supabase Free has no provider-managed PITR/automatic downloadable backups. Database dumps do not include object-storage files, so attachment backups need a separate verified process.

**Release rule:** do not add new tenant-scoped tables or enable file uploads until the relevant migration, least-privilege, tenant-isolation, quota and recovery gates have been designed and tested on disposable PostgreSQL 17 data. Do not point Production at either existing Development or Preview database.

## 3. Odoo benchmark: what is worth adopting

### 3.1 Odoo Project

Odoo Project connects projects, tasks, milestones, project templates, subtasks, recurring tasks, dependencies, project dashboards and project updates.

**Adopt:**

- Parent/child subtasks and lightweight checklists.
- Task dependencies with explicit blocked semantics.
- Recurring task definitions with predictable instance creation.
- Reusable task and project templates.
- Milestones and dated project status snapshots.
- Project dashboards based on real task and milestone records.

**Do not copy blindly:**

- Project profitability, budgets, sales orders and accounting integration. These belong to ERP/service billing and are outside TWF's current Work-only purpose.
- Every Odoo project setting or configurable stage. TWF should preserve its approved task lifecycle and fixed role policy.

### 3.2 Odoo Approvals

The Odoo Approvals app demonstrates that a request for approval is a distinct record with a request type, approvers, required/optional decisions, discussion and supporting documents. Odoo Studio also provides approval rules attached to specific buttons/actions; this is a separate mechanism and may require Studio/Custom-plan capabilities.

**Adopt:** a dedicated approval request and approval-step model, explicit approver policy, sequential/parallel steps, required/optional approvers, rejection reason and attributable history.

**Do not adopt:** a generic arbitrary rule that can block every application button before TWF has a proven use case and a safe permission model. Approval state must not be represented as a task status.

### 3.3 Odoo Helpdesk

Odoo Helpdesk provides ticket pipelines, stages, ticket assignment, workload/expertise-based assignment and SLA targets.

**Adopt:** the intake and triage pattern for internal work requests: capture the request, clarify it, accept/decline/duplicate it, then create or link a task.

**Defer:** customer-facing portals, external ticket channels and formal SLA calendars until TWF has a proven internal request use case and a separate external-customer product decision. A future SLA extension would need working calendars, pause/exclusion rules, response/resolution targets, escalation and reporting; it is not part of the 20 current roadmap additions. Automatic assignment must not silently override the current Owner-only assignment rule.

### 3.4 Odoo Planning

Odoo Planning is principally a shift/resource scheduling system. It models people/material resources, roles, working hours, leave, published shifts, conflicts and auto-planning.

**Adopt only the narrower lesson:** show workload and capacity using task effort estimates, dates and explicitly configured capacity.

**Do not import:** HR shifts, attendance, time off, contracts or automatic workforce scheduling into the current TWF product. Those would turn TWF toward workforce/ERP management.

### 3.5 Odoo Timesheets

Odoo Timesheets logs and validates employee time with separate access levels for own entries, all entries and administration.

**Decision:** defer actual time tracking/timesheets. First establish task estimates and workload visibility. Actual time logging needs a clear business need, privacy policy, role matrix and retention rules; it should not become employee surveillance by default.

### 3.6 Odoo Activities

Odoo Activities are follow-up actions linked to business records, with types such as To-do, Email, Call, Meeting, Document and Signature, plus an assignee and due date.

**Adopt:** a lightweight Follow-up Activity record for calls, meetings, reviews and next actions. It is not a task and should not duplicate the task lifecycle.

### 3.7 Odoo Documents

Odoo Documents centralizes folders/files, access rights, versions, linked records and file requests.

**Adopt only:** secure task/project attachments and links to existing documents.

**Defer:** a full document-management product with folders, public sharing, document workflows, signature and version-control UX. File uploads require private storage, quota controls and a separate object-storage backup plan first.

### 3.8 Odoo Automation Rules

Odoo Automation Rules use triggers, conditions and actions, including record updates, scheduled triggers and webhooks. Some advanced/custom-code options have plan or maintenance implications.

**Adopt:** a bounded trigger-condition-action engine for a small allowlist of proven workflows.

**Do not adopt:** arbitrary user code, unrestricted webhooks or an unbounded no-code workflow builder. Require idempotency, run history, rate limits, owner controls and a kill switch.

### 3.9 Odoo commercial/plan caveat

Odoo's pricing page distinguishes One App Free, Standard and Custom. Studio and external API are listed with Custom, while other application capabilities vary by edition and plan. Some Odoo examples therefore demonstrate product behavior, not a promise that every capability is free or available in every edition. TWF should implement its own scoped capabilities and must not depend on paid Odoo services.

## 4. Lessons from other work-management products

### Asana

Useful patterns include forms linked to projects, start/due dates and times, timeline, dependencies, attachments, rules, templates, approvals, goals, portfolios and workload.

**TWF lesson:** structured intake and approval should connect to execution without merging their lifecycles. Start with personal and workspace-level views before strategic portfolio features.

### Approval-model trade-off

Asana represents approvals as a task type with decisions such as Approved, Request changes and Rejected. That is a useful UX pattern for an approval that is itself a piece of work. TWF's first approval engine should instead keep the approval request and its decision steps as a separate domain record, because TWF must support multi-step decisions on internal requests and sensitive actions without adding approval states to the four canonical task statuses. A later UI may still show an approval card or linked task.

### ClickUp

Useful patterns include task hierarchy, checklists, task templates, recurring tasks, dependencies, time estimates, timesheets, docs, custom fields and automation.

**TWF lesson:** task depth is useful, but copying the full feature surface would create configuration overload. TWF should adopt a small set of coherent capabilities and keep the default interface simple.

### Linear

Useful patterns include a single work-item model, triage inbox, projects, cycles, initiatives and durable custom views.

**TWF lesson:** separate incoming work from accepted work. Triage should make a deliberate decision about whether a request becomes a task. Saved views should be reusable filters over the same underlying records, not duplicate data.

### monday.com

Useful patterns include WorkForms that create structured board items, trigger-condition-action automation, automation run history, and workload calculations using people, dates, effort and configured work schedules.

**TWF lesson:** workload needs an explicit effort/capacity basis; counting tasks alone is not a reliable measure. Forms should create structured requests, and automations need run history and limits. monday documents Workload as a Pro/Enterprise feature, illustrating that feature availability can be tier-dependent.

## 5. Candidate decision matrix

The original 32 candidate ideas have been reconciled against the current roadmap and the product constraints.

| # | Candidate | Decision | Roadmap location / reason |
|---:|---|---|---|
| 1 | Calendar view and due reminders | Adopt | Stage 08 for calendar; Stage 10 for reminders |
| 2 | Task and project templates | Adopt | Stage 06 task templates; Stage 07 project templates |
| 3 | Saved views and custom filters | Adopt | Stage 08; personal views first |
| 4 | Global workspace search | Adopt | Stage 11; authorized entities only |
| 5 | Bulk task actions | Adopt | Stage 06; per-record server authorization |
| 6 | Request forms and triage inbox | Adopt | Stage 12; authenticated internal members only |
| 7 | Notification preferences | Adopt | Stage 10; mandatory security notices remain |
| 8 | Start dates and due times | Adopt | Stage 06/08; preserve all-day date semantics |
| 9 | Subtasks and checklists | Adopt | Stage 06; bounded hierarchy |
| 10 | Task dependencies | Adopt | Stage 06; derived blocked indicator, no fifth status |
| 11 | Recurring tasks | Adopt | Stage 06; idempotent generation |
| 12 | File attachments | Adopt with gate | Stage 09; private storage, quota and backup first |
| 13 | Task watchers | Adopt | Stage 09; one accountable assignee remains |
| 14 | Approval workflows | Adopt | Stage 12; separate approval model |
| 15 | Time tracking and timesheets | Defer | Reassess after effort estimates/workload and privacy policy |
| 16 | Workload management | Adopt, limited | Stage 11; visibility/capacity first, no HR shift planner |
| 17 | Milestones and project timeline | Adopt | Stage 07 milestones; Stage 08 timeline |
| 18 | Workspace audit log | Adopt | Stage 15; immutable admin/security history |
| 19 | Goals, OKRs and portfolios | Defer | Requires multiple proven projects and management demand |
| 20 | Workplace chat | Defer | Separate product surface, retention and moderation burden |
| 21 | PWA and push notifications | Defer | Reassess after in-app notification usage and delivery reliability |
| 22 | Import and export | Partial | Export is already planned in Stage 11; structured import is deferred until validation/mapping rules exist |
| 23 | AI task assistant | Defer | Requires usage evidence, evaluation, privacy controls and a funded model budget |
| 24 | External integrations | Keep current boundary | Sales Hub boundary remains in Stage 12; additional connectors need demand and provider decisions |
| 25 | Self-service Owner onboarding | Defer | Current invite-only onboarding remains the approved policy |
| 26 | Billing and subscriptions | Defer | Separate commercial SaaS milestone after production topology and pricing decision |
| 27 | SSO and SCIM | Defer | Enterprise demand and identity-provider requirements first |
| 28 | Guest access | Defer | Requires external identity, resource visibility and revocation design |
| 29 | Custom fields and arbitrary workflows | Defer | Prefer fixed domain fields and bounded automations until a real need is proven |
| 30 | Full docs/knowledge base | Not recommended for V1 | Avoid turning TWF into a Notion/wiki product; use linked documents |
| 31 | Native iOS/Android apps | Defer | Responsive web first; consider PWA before native apps |
| 32 | Multiple assignees | Not recommended for current model | Keep one accountable assignee plus watchers to preserve ownership and permission clarity |

The 17 adopted candidate groups are represented by 20 roadmap tasks because several candidates split into separate task/project or view/reminder deliverables.

## 6. The 20 roadmap additions

All additions are appended to existing stages. Existing stage names and existing task IDs remain unchanged.

### Stage 06 — Complete Task Management (6 additions)

1. Subtasks and checklists with bounded hierarchy.
2. Task dependencies and explicit blocker semantics.
3. Idempotent recurring task schedules.
4. Reusable task templates.
5. Safe bulk task actions.
6. Start-date, due-time and timezone semantics.

**Prerequisite:** complete the existing task CRUD/detail/edit/priority lifecycle and database isolation gates before building these extensions.

### Stage 07 — Project Management (2 additions)

7. Reusable project templates.
8. Project milestones and periodic status snapshots.

**Prerequisite:** the project model, workspace permissions and task/project relationship must be reviewed first.

### Stage 08 — Task Views and Kanban (2 additions)

9. Calendar and timeline/Gantt views over authoritative task records.
10. Saved views and reusable filters.

**Prerequisite:** reliable date/time semantics and dependencies. Personal saved views precede shared workspace views.

### Stage 09 — Collaboration, Comments and Activity (3 additions)

11. Secure task attachments and linked documents.
12. Lightweight follow-up activities.
13. Task watchers and secure mentions.

**Prerequisite:** comment/participant authorization, notification privacy and storage/recovery policy. Attachments remain disabled until object-storage backup and quota controls are verified.

### Stage 10 — Notifications and Realtime Updates (1 addition)

14. Notification preferences and scheduled reminders.

**Prerequisite:** recipient-scoped notifications and the transactional outbox. Begin with in-app delivery; email/push requires a separate provider and cost decision.

### Stage 11 — Dashboard, Reporting and Analytics (2 additions)

15. Workload and capacity visibility.
16. Authorized workspace-wide search.

**Prerequisite:** task estimates, explicit capacity settings and entity-specific authorization. Workload is not an attendance or HR schedule.

### Stage 12 — Integrations and Automation (3 additions)

17. Authenticated internal request forms and triage.
18. Workspace approval workflows.
19. Bounded, auditable workflow automations.

**Prerequisite:** distinct request and approval domain models, role policy, event catalogue, outbox, idempotency and run-history design. No anonymous public forms or arbitrary user code.

### Stage 15 — Security, Privacy and Data Integrity (1 addition)

20. Immutable workspace administrative audit trail, separate from the user-facing activity feed.

**Prerequisite:** actor attribution, redacted before/after metadata, retention and role-scoped read access.

## 7. Dependency order and implementation gates

Feature order is not interchangeable. Use these gates before implementation:

### Gate 0 — Database and tenant safety

- Verify the actual develop database binding and runtime role without exposing credentials.
- Reconcile migration source, mirror and applied database state.
- Track runtime-role provisioning reproducibly.
- Prove database-enforced workspace isolation using direct SQL under the restricted runtime role, including missing/forged context and pooled-connection reuse.
- Align CI to PostgreSQL 17 and prove migration parity.
- Test backup/restore with disposable data.
- Obtain a reviewed domain model and additive migration plan.

No new persistent tenant-scoped feature should bypass this gate.

### Gate 1 — Complete the task foundation

- Task create/read/update/complete and priority semantics.
- Start/due date and timezone rules.
- Subtasks/checklists.
- Dependencies and recurrence.
- Task templates and bulk actions.

### Gate 2 — Projects and views

- Project model and task association.
- Project templates and milestones/status snapshots.
- Kanban, calendar, timeline and saved views.

### Gate 3 — Collaboration and delivery

- Comments and truthful activity history.
- Watchers/mentions.
- Follow-up activities.
- Notification preferences/reminders.
- Attachments only after storage and backup readiness.

### Gate 4 — Internal workflow

- Request intake and triage.
- Approval engine.
- Bounded automation with run history and kill switch.

### Gate 5 — Management visibility

- Workload/capacity.
- Global search.
- Reports and exports reconciled with authoritative records.

### Gate 6 — Pilot and evidence

- Test with real workspace members and realistic workflows.
- Measure adoption, task completion time, overdue work, request conversion, approval latency, notification usefulness and workload imbalance.
- Reprioritize deferred capabilities from observed usage rather than competitor feature count.

## 8. Domain-model implications (design guidance, not an approved schema)

The following concepts should be considered in the logical model when their stage is reached:

- **Task extensions:** priority, start/due time, parent task, task template and recurrence reference.
- **Task relationships:** dependency edges with same-workspace constraints and cycle prevention; checklist items with stable ordering.
- **Projects:** project, project template, milestone and dated project update.
- **Collaboration:** comments, watchers, mentions and follow-up activities.
- **Files:** attachment metadata with object key, content type, size, uploader, workspace ID, retention state and access checks. File bytes live in private object storage, not in a public bucket.
- **Notifications:** recipient-scoped notification, user preferences, scheduled reminder and transactional outbox.
- **Requests:** internal request, request form definition and triage decision. Request status is separate from task status.
- **Approvals:** approval request and ordered approval steps. Approval decision is separate from task status.
- **Automation:** rule definition, allowlisted trigger/condition/action and immutable run history.
- **Audit:** immutable workspace audit event with actor, target, timestamp and redacted metadata.

Every tenant-owned record must carry the canonical Workspace/Organization identity and be protected by server authorization and database policy. Use same-workspace foreign-key integrity where practical, transaction boundaries, idempotency keys, concurrency controls and additive migrations. Do not introduce a parallel Company or membership authority.

## 9. Explicit non-goals and product guardrails

- No ERP modules: accounting, inventory, payroll, purchasing or sales invoicing.
- No HR shift scheduling, attendance, leave or employee contracts.
- No public self-signup or anonymous request forms in the current invite-only scope.
- No custom role builder; preserve Owner/Admin/Member.
- No multiple primary assignees; one accountable assignee plus watchers.
- No full chat, wiki or knowledge base in V1.
- No arbitrary custom code or unrestricted workflow/webhook builder.
- No paid AI, email, push or third-party service assumption under the current $0/month infrastructure constraint.
- No Production launch using Development or Preview databases.
- No change to TWF main/develop, no merge, no hosted migration and no Vercel deployment as part of this planning update.

## 10. Success measures

Evaluate new capabilities using operational outcomes:

- Task completion lead time and overdue rate.
- Percentage of tasks with clear owners and valid dates.
- Number of blocked tasks and average blocker resolution time.
- Recurring-task duplicate/missed occurrence rate.
- Project milestone predictability and status-update freshness.
- Request triage time, acceptance/decline rate and request-to-task conversion.
- Approval cycle time and rejected/returned request rate.
- Notification delivery, read and mute rates.
- Workload over-capacity frequency, based on explicit estimates/capacity.
- Search success and zero cross-workspace disclosure.
- Attachment quota, backup and restore success.
- Automation success/failure rate, duplicate actions and manual fallback use.

Do not use vanity feature counts as the primary success metric.

## 11. Source register

### Odoo official sources

- [Odoo 19 Project](https://www.odoo.com/documentation/19.0/applications/services/project.html)
- [Odoo 19 Project task management](https://www.odoo.com/documentation/19.0/applications/services/project/tasks.html)
- [Odoo 19 Sub-tasks](https://www.odoo.com/documentation/19.0/applications/services/project/tasks/sub-tasks.html)
- [Odoo 19 Task dependencies](https://www.odoo.com/documentation/19.0/applications/services/project/tasks/task_dependencies.html)
- [Odoo 19 Recurring tasks](https://www.odoo.com/documentation/19.0/applications/services/project/tasks/recurring_tasks.html)
- [Odoo 19 Project templates](https://www.odoo.com/documentation/19.0/applications/services/project/project_management/project_templates.html)
- [Odoo 19 Project dashboard and updates](https://www.odoo.com/documentation/19.0/applications/services/project/project_management/project_dashboard.html)
- [Odoo Approvals feature overview](https://www.odoo.com/app/approvals-features)
- [Odoo Approvals documentation, SaaS 19.4](https://www.odoo.com/documentation/saas-19.4/applications/hr/approvals.html)
- [Odoo 19 Studio approval rules](https://www.odoo.com/documentation/19.0/applications/studio/approval_rules.html)
- [Odoo 19 Helpdesk](https://www.odoo.com/documentation/19.0/applications/services/helpdesk.html)
- [Odoo 19 Helpdesk SLA](https://www.odoo.com/documentation/19.0/applications/services/helpdesk/overview/sla.html)
- [Odoo 19 Planning](https://www.odoo.com/documentation/19.0/applications/services/planning.html)
- [Odoo 19 Timesheets](https://www.odoo.com/documentation/19.0/applications/services/timesheets.html)
- [Odoo 19 Activities](https://www.odoo.com/documentation/19.0/applications/essentials/activities.html)
- [Odoo 19 Documents](https://www.odoo.com/documentation/19.0/applications/productivity/documents.html)
- [Odoo 19 Automation Rules](https://www.odoo.com/documentation/19.0/applications/studio/automated_actions.html)
- [Odoo pricing and plan comparison](https://www.odoo.com/pricing?currency=USD)

## 4.5 Community signals (non-authoritative)

Community discussions are useful for identifying friction, but they are self-selected anecdotes rather than controlled product research:

- Several 2026 ClickUp discussions describe perceived feature overload, navigation complexity and performance delays. This is not proof that ClickUp is generally slow; it is a warning against exposing every module by default and against shipping features without performance budgets.
- A practitioner discussion in the Odoo community emphasizes mapping the real business process and decision ownership before customization. This supports designing TWF request/approval lifecycles before writing a generic workflow engine.
- A Linear discussion highlights that issue/project state can drift from conversations and merged work when people do not update the tracker. TWF should make events and state transitions attributable and reliable; it should not fabricate synchronization or assume an external system is authoritative.

Product implication: progressive disclosure, explicit workflow ownership, accurate state and performance are product requirements—not polish to postpone until after feature expansion.

### Other work-management product sources

- [Asana feature catalogue](https://help.asana.com/s/article/all-asana-features)
- [Asana approvals](https://help.asana.com/s/article/approvals)
- [Asana Business features](https://help.asana.com/s/article/learn-about-asana-business-features)
- [ClickUp feature catalogue](https://clickup.com/features)
- [ClickUp recurring tasks](https://help.clickup.com/hc/en-us/articles/6309885016471-Use-recurring-tasks)
- [ClickUp task creation and supported task fields](https://help.clickup.com/hc/en-us/articles/6309647350807-Create-a-task)
- [Linear conceptual model](https://linear.app/docs/conceptual-model)
- [Linear triage inbox](https://linear.app/docs/triage)
- [Linear custom views](https://linear.app/docs/custom-views)
- [Linear triage](https://linear.app/docs/triage)
- [Linear projects](https://linear.app/docs/projects)
- [Linear initiatives](https://linear.app/docs/initiatives)
- [Linear custom views](https://linear.app/docs/custom-views)
- [monday Workload Widget](https://support.monday.com/hc/en-us/articles/360010699760-The-Workload-Widget)
- [monday WorkForms](https://support.monday.com/hc/en-us/articles/360000358700-Get-started-with-WorkForms)
- [monday automations](https://support.monday.com/hc/en-us/articles/360001222900-Get-started-with-monday-automations)

### TWF internal evidence

- [TWF develop baseline](https://github.com/ahmedeid1103-dev/TWF/tree/419443fe636ff9b508f1532333fbc27af8adb999)
- [TWF database architecture audit — Issue #34](https://github.com/ahmedeid1103-dev/TWF/issues/34)
- [TWF approved Workspace architecture](https://github.com/ahmedeid1103-dev/TWF/blob/419443fe636ff9b508f1532333fbc27af8adb999/docs/WORKSPACE_FOUNDATION.md)
- [TWF database schema](https://github.com/ahmedeid1103-dev/TWF/blob/419443fe636ff9b508f1532333fbc27af8adb999/src/lib/db/schema.ts)
- [TWF task data service](https://github.com/ahmedeid1103-dev/TWF/blob/419443fe636ff9b508f1532333fbc27af8adb999/src/features/workspaces/data/workspace-task-data.ts)
- [TWF task projection](https://github.com/ahmedeid1103-dev/TWF/blob/419443fe636ff9b508f1532333fbc27af8adb999/src/features/workspaces/data/workspace-task-projection.ts)
- [TWF task actions](https://github.com/ahmedeid1103-dev/TWF/blob/419443fe636ff9b508f1532333fbc27af8adb999/src/features/workspaces/actions/workspace-task-actions.ts)

---

**Final recommendation:** TWF should become a focused work operating system for companies: tasks are the execution unit, projects provide structure, requests provide intake, approvals govern sensitive decisions, activities drive follow-up, notifications keep people informed, and reports reveal operational health. Odoo is a useful benchmark for connecting these workflows, but TWF should implement only the smallest coherent subset that fits its Workspace security model, Work-only scope and zero-cost infrastructure constraint.
