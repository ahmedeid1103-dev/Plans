// Practical AI-assisted software engineering and Codex learning roadmap.
(() => {
  const task = (title, description, resourceUrl) => ({ title, description, resourceUrl });
  const phase = (title, time, practice, tasks) => ({ title, time, practice, tasks });

  const phases = [
    phase("GitHub Fundamentals & the Development Lifecycle", "Week 1 · Foundations",
      "Deliverable: create a small practice repository, write one issue, make a feature branch, commit a focused change, and open a practice pull request. Do not use production repositories for exercises.",
      [
        task("Understand Git and version-control fundamentals", "Learn repositories, working trees, staging, commits, HEAD, history, and why version control makes changes traceable.", "https://git-scm.com/book/en/v2/Getting-Started-About-Version-Control"),
        task("Work confidently with branches and commits", "Practice creating a branch, making small descriptive commits, inspecting status and diffs, and switching safely between branches.", "https://docs.github.com/en/get-started/using-git/about-git"),
        task("Use GitHub Issues to track work", "Learn issue titles, descriptions, labels, assignees, milestones, comments, and how to keep task discussion connected to the work.", "https://docs.github.com/en/issues/tracking-your-work-with-issues/about-issues"),
        task("Understand pull requests, reviews, and merges", "Distinguish an Issue from a Pull Request. Learn base and head branches, diffs, review states, merge methods, and why main should stay protected.", "https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/about-pull-requests")
      ]),
    phase("Professional Requirements & Issue Writing", "Week 2 · Requirements",
      "Deliverable: write a complete, reviewable GitHub Issue for one realistic feature or bug. A teammate should understand the goal and how to verify success without needing a meeting.",
      [
        task("Translate a business request into an engineering problem", "Write the user, situation, pain point, desired outcome, and measurable benefit. Separate observed facts from assumptions.", "https://docs.github.com/en/issues/tracking-your-work-with-issues/about-issues"),
        task("Write testable acceptance criteria", "Describe observable outcomes using clear conditions. Cover normal behavior, edge cases, errors, permissions, and accessibility where relevant.", "https://www.atlassian.com/agile/project-management/acceptance-criteria"),
        task("Define scope, non-goals, dependencies, and risks", "State what is included and excluded, identify affected systems and data, list dependencies, and describe the risks of changing existing behavior.", "https://docs.github.com/en/issues/tracking-your-work-with-issues/creating-an-issue"),
        task("Create reusable Issue templates", "Build a consistent structure for bug reports and feature requests, including reproduction steps, expected behavior, acceptance criteria, and evidence.", "https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/using-issue-templates")
      ]),
    phase("Codex & AI Agent Direction", "Week 3 · Agent management",
      "Deliverable: create a repository-specific agent instruction sheet and a reusable task prompt. Test them with a read-only Codex investigation before authorizing any edits.",
      [
        task("Understand Codex and its working modes", "Learn how Codex inspects repositories, edits files, runs commands, uses tools, and reports work. Understand the permissions and environment you are using.", "https://developers.openai.com/learn/codex"),
        task("Write clear, bounded instructions for Codex", "Give the agent the goal, repository context, constraints, non-goals, expected output, and verification requirements. Avoid vague requests such as 'make it better'.", "https://developers.openai.com/cookbook/examples/gpt-5/codex_prompting_guide"),
        task("Use AGENTS.md as durable repository guidance", "Learn what belongs in AGENTS.md: architecture pointers, coding conventions, test commands, safety rules, and approval boundaries. Keep task-specific requirements in the Issue.", "https://developers.openai.com/cookbook/examples/codex/iterating-development-workflows-with-codex"),
        task("Control autonomy, permissions, and approval gates", "Separate read-only inspection from file edits, commits, pushes, external actions, merges, and deployments. Authorize each high-impact action explicitly.", "https://developers.openai.com/learn/codex")
      ]),
    phase("Repository Investigation & Technical Planning", "Week 4 · Investigation",
      "Deliverable: produce a concise investigation report with the current behavior, reproducible evidence, root cause, affected files, options, risks, and a sequenced implementation plan.",
      [
        task("Map the repository before changing code", "Find entry points, key modules, data flows, integrations, configuration, tests, and project instructions. Explain where the relevant behavior lives.", "https://docs.github.com/en/repositories/working-with-files/using-files/navigating-code-on-github"),
        task("Reproduce the problem and gather evidence", "Record exact steps, inputs, environment, expected versus actual behavior, errors, logs, screenshots, and whether the issue is repeatable.", "https://nodejs.org/en/learn/getting-started/debugging"),
        task("Trace the root cause across the system", "Follow the request or event through UI, state, API, persistence, and integrations. Distinguish the root cause from symptoms and secondary effects.", "https://sre.google/sre-book/effective-troubleshooting/"),
        task("Write an implementation plan before high-impact edits", "Compare viable solutions, explain trade-offs, list files and tests likely to change, identify migration and rollback concerns, and define approval checkpoints.", "https://developers.openai.com/cookbook/articles/codex_exec_plans")
      ]),
    phase("Issue-Driven Execution & Progress Communication", "Week 5 · Execution",
      "Deliverable: complete a small issue on an isolated branch. Keep the Issue updated with meaningful progress, commit references, evidence, and a clear review request.",
      [
        task("Break work into small, reviewable implementation steps", "Turn the approved plan into independent steps with clear outputs. Keep changes focused and avoid unrelated refactoring or scope expansion.", "https://developers.openai.com/cookbook/examples/codex/iterating-development-workflows-with-codex"),
        task("Use an isolated feature branch safely", "Start from the correct base branch, use a descriptive branch name, keep main untouched, and check the working tree before and after each task.", "https://docs.github.com/en/get-started/using-git/about-git"),
        task("Write useful progress comments", "Report what was inspected, what changed, what remains, blockers, and the next checkpoint. Avoid noisy comments that repeat earlier updates.", "https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/creating-an-issue"),
        task("Attach review evidence to the Issue", "Provide relevant screenshots, logs, test summaries, changed-file lists, and commit or PR links. Keep source code in Git commits rather than pasting whole files into comments.", "https://docs.github.com/en/issues/tracking-your-work-with-issues/about-issues")
      ]),
    phase("Code Review & Corrective Feedback", "Week 6 · Review",
      "Deliverable: review a real or practice pull request. Write findings by severity, point to exact files and lines, explain user impact, and verify the fixes in a follow-up review.",
      [
        task("Read a pull request diff systematically", "Check every changed file, understand additions and deletions, compare behavior with the Issue, and look for unrelated or unexpectedly broad changes.", "https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/reviewing-proposed-changes-in-a-pull-request"),
        task("Review correctness, maintainability, and regressions", "Check edge cases, state transitions, error handling, compatibility, naming, duplication, performance, and whether the change solves the stated problem.", "https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/about-pull-request-reviews"),
        task("Review security and data-handling risks", "Look for exposed secrets, unsafe input handling, broken authorization, data leakage, insecure URLs, and risky dependency or configuration changes.", "https://owasp.org/www-project-code-review-guide/"),
        task("Give Codex actionable review feedback", "Describe each finding, its impact, the evidence, and the expected correction. Ask Codex to address findings and report the exact tests rerun.", "https://developers.openai.com/cookbook/examples/codex/iterating-development-workflows-with-codex")
      ]),
    phase("Testing, Quality Assurance & CI", "Week 7 · Verification",
      "Deliverable: create a test checklist for one feature, run the appropriate automated tests, inspect the CI result, and write an evidence-based QA report.",
      [
        task("Choose the right test level", "Understand unit, integration, end-to-end, smoke, and regression tests. Match each acceptance criterion to the cheapest reliable test.", "https://nodejs.org/api/test.html"),
        task("Test user journeys with browser automation", "Learn browser assertions, setup and teardown, deterministic test data, accessibility checks, responsive viewports, and avoiding flaky tests.", "https://playwright.dev/docs/intro"),
        task("Run and interpret continuous integration", "Understand workflow triggers, jobs, steps, artifacts, logs, status checks, and why a green workflow is evidence only for the checks it actually runs.", "https://docs.github.com/en/actions"),
        task("Build an honest verification report", "List each command, environment, pass/fail result, skipped test, limitation, and remaining risk. Never claim a test passed unless it was executed.", "https://docs.github.com/en/pull-requests/collaborating-with-pull-requests")
      ]),
    phase("Architecture, Security & Data Integrity", "Week 8 · Engineering design",
      "Deliverable: write a short architecture decision record for a proposed change. Include alternatives, consequences, security considerations, migration safety, and how the decision will be tested.",
      [
        task("Understand system boundaries and data flow", "Map UI, application logic, APIs, persistence, integrations, and trust boundaries. Keep responsibilities clear and avoid accidental coupling.", "https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/"),
        task("Record important decisions with an ADR", "Document the context, decision, alternatives, and consequences of a meaningful technical choice. Keep the record concise and update it when decisions change.", "https://adr.github.io/"),
        task("Protect identity, authorization, and sensitive data", "Review authentication versus authorization, least privilege, tenant boundaries, validation, secret handling, and safe logging.", "https://owasp.org/www-project-application-security-verification-standard/"),
        task("Plan safe schema and data migrations", "Make migrations backward-compatible where possible. Consider existing users, old data, rollout order, recovery, backups, and tests against realistic records.", "https://www.postgresql.org/docs/current/ddl-alter.html")
      ]),
    phase("Git Strategy, Pull Requests & Release Management", "Week 9 · Delivery",
      "Deliverable: take a practice change from branch creation through PR review and merge-readiness. Write a release checklist that separates preview, production, and rollback decisions.",
      [
        task("Choose a safe branch and commit strategy", "Use short-lived feature branches, focused commits, clear messages, and explicit base branches. Avoid force-pushing shared work without coordination.", "https://docs.github.com/en/get-started/using-git/about-git"),
        task("Prepare a professional pull request", "Explain the problem, solution, scope, screenshots, test evidence, risks, and linked Issue. Make the PR easy to review and verify.", "https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/about-pull-requests"),
        task("Protect main with review and status-check rules", "Understand required reviews, required CI checks, resolved conversations, merge queues, and how branch protection reduces accidental releases.", "https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches"),
        task("Understand merge strategies and release gates", "Compare merge commits, squash, and rebase. Define who approves merge and deployment, how preview is verified, and how to respond to a failed release.", "https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/about-pull-request-merges")
      ]),
    phase("AI Engineering Leadership & Capstone", "Week 10 · Professional practice",
      "Capstone: manage one small, real, low-risk improvement from business request to Issue, investigation, approved plan, Codex implementation, tests, review, PR, and merge-readiness. Do not deploy without separate approval.",
      [
        task("Coordinate multiple agents without conflicting edits", "Split independent work by clear ownership and interfaces. Use separate branches or worktrees, avoid simultaneous edits to shared files, and integrate through review.", "https://developers.openai.com/cookbook/topic/codex"),
        task("Maintain a reusable engineering playbook", "Create and refine Issue templates, AGENTS.md guidance, review checklists, QA report formats, and decision records. Remove stale or contradictory instructions.", "https://developers.openai.com/cookbook/examples/codex/iterating-development-workflows-with-codex"),
        task("Measure quality and improve the agent workflow", "Track escaped defects, review rework, test reliability, lead time, and recurring agent mistakes. Improve the process using evidence rather than prompt length.", "https://developers.openai.com/cookbook/topic/codex"),
        task("Complete the end-to-end engineering capstone", "Demonstrate clear requirements, safe branch work, progress evidence, reviewed diffs, passing checks, a complete PR, and a documented merge or release decision.", "https://docs.github.com/en/pull-requests")
      ])
  ];

  const translations = {
    "AI Engineering & Codex Mastery": "إتقان هندسة البرمجيات بالذكاء الاصطناعي وCodex",
    "A practical 10-week program for managing AI coding agents, shipping reliable changes, and leading software delivery.": "برنامج عملي لمدة ١٠ أسابيع لإدارة وكلاء البرمجة بالذكاء الاصطناعي وتنفيذ تغييرات موثوقة وقيادة تسليم البرمجيات.",
    "10 weeks · 40 sessions": "١٠ أسابيع · ٤٠ جلسة",
    "Study four focused sessions per week, around 60–90 minutes each. Learn the concept, practice it in a low-risk repository or branch, and save the resulting artifact. Use TWF, Plans, and AG Tec only within their approved workflows. Never make production changes, merge, or deploy unless the relevant approval is explicit. The official documentation linked in each task is the primary learning material; no paid course is required.": "ادرس أربع جلسات مركزة أسبوعيًا، مدة كل جلسة نحو ٦٠ إلى ٩٠ دقيقة. تعلّم المفهوم ثم طبّقه في مستودع أو فرع منخفض المخاطر واحفظ الناتج العملي. استخدم TWF وPlans وAG Tec وفق قواعد العمل المعتمدة لكل مشروع. لا تُجرِ تغييرات على الإنتاج أو دمجًا أو نشرًا دون موافقة صريحة. التوثيق الرسمي المرتبط بكل مهمة هو المصدر الأساسي للتعلم ولا تحتاج إلى دورة مدفوعة.",
    "Week 1 · Foundations": "الأسبوع الأول · الأساسيات",
    "Week 2 · Requirements": "الأسبوع الثاني · المتطلبات",
    "Week 3 · Agent management": "الأسبوع الثالث · إدارة الوكلاء",
    "Week 4 · Investigation": "الأسبوع الرابع · التحقيق التقني",
    "Week 5 · Execution": "الأسبوع الخامس · التنفيذ",
    "Week 6 · Review": "الأسبوع السادس · المراجعة",
    "Week 7 · Verification": "الأسبوع السابع · التحقق",
    "Week 8 · Engineering design": "الأسبوع الثامن · التصميم الهندسي",
    "Week 9 · Delivery": "الأسبوع التاسع · التسليم",
    "Week 10 · Professional practice": "الأسبوع العاشر · الممارسة الاحترافية",
    "GitHub Fundamentals & the Development Lifecycle": "أساسيات GitHub ودورة حياة التطوير",
    "Professional Requirements & Issue Writing": "كتابة المتطلبات والـ Issues باحترافية",
    "Codex & AI Agent Direction": "توجيه Codex ووكلاء الذكاء الاصطناعي",
    "Repository Investigation & Technical Planning": "فحص المستودع والتخطيط التقني",
    "Issue-Driven Execution & Progress Communication": "التنفيذ عبر Issues والتواصل عن التقدم",
    "Code Review & Corrective Feedback": "مراجعة الكود والتغذية الراجعة التصحيحية",
    "Testing, Quality Assurance & CI": "الاختبارات وضمان الجودة والتكامل المستمر",
    "Architecture, Security & Data Integrity": "المعمارية والأمان وسلامة البيانات",
    "Git Strategy, Pull Requests & Release Management": "استراتيجية Git وPull Requests وإدارة الإصدارات",
    "AI Engineering Leadership & Capstone": "قيادة هندسة الذكاء الاصطناعي والمشروع الختامي",
    "Deliverable: create a small practice repository, write one issue, make a feature branch, commit a focused change, and open a practice pull request. Do not use production repositories for exercises.": "الناتج: أنشئ مستودعًا تدريبيًا صغيرًا، واكتب Issue، وأنشئ فرع ميزة، وسجل تغييرًا محددًا في Commit، وافتح Pull Request تدريبيًا. لا تستخدم مستودعات الإنتاج في التمارين.",
    "Deliverable: write a complete, reviewable GitHub Issue for one realistic feature or bug. A teammate should understand the goal and how to verify success without needing a meeting.": "الناتج: اكتب GitHub Issue مكتملًا وقابلًا للمراجعة لميزة أو عطل واقعي. يجب أن يفهم زميلك الهدف وطريقة التحقق من النجاح دون الحاجة إلى اجتماع.",
    "Deliverable: create a repository-specific agent instruction sheet and a reusable task prompt. Test them with a read-only Codex investigation before authorizing any edits.": "الناتج: أنشئ تعليمات خاصة بالوكيل داخل المستودع وقالبًا قابلًا لإعادة الاستخدام للمهام. اختبرهما بفحص قراءة فقط عبر Codex قبل السماح بأي تعديل.",
    "Deliverable: produce a concise investigation report with the current behavior, reproducible evidence, root cause, affected files, options, risks, and a sequenced implementation plan.": "الناتج: أعد تقرير فحص مختصرًا يوضح السلوك الحالي والأدلة القابلة لإعادة الإنتاج والسبب الجذري والملفات المتأثرة والخيارات والمخاطر وخطة تنفيذ مرتبة.",
    "Deliverable: complete a small issue on an isolated branch. Keep the Issue updated with meaningful progress, commit references, evidence, and a clear review request.": "الناتج: أكمل Issue صغيرة على فرع معزول. حدّث الـ Issue بتقدم مفيد ومراجع الـ Commits والأدلة وطلب مراجعة واضح.",
    "Deliverable: review a real or practice pull request. Write findings by severity, point to exact files and lines, explain user impact, and verify the fixes in a follow-up review.": "الناتج: راجع Pull Request حقيقية أو تدريبية. رتّب الملاحظات حسب الخطورة وحدد الملفات والأسطر واشرح تأثيرها على المستخدم وتحقق من الإصلاحات في مراجعة لاحقة.",
    "Deliverable: create a test checklist for one feature, run the appropriate automated tests, inspect the CI result, and write an evidence-based QA report.": "الناتج: أنشئ قائمة اختبارات لميزة واحدة وشغّل الاختبارات الآلية المناسبة وافحص نتيجة CI واكتب تقرير QA مبنيًا على الأدلة.",
    "Deliverable: write a short architecture decision record for a proposed change. Include alternatives, consequences, security considerations, migration safety, and how the decision will be tested.": "الناتج: اكتب سجل قرار معماري مختصرًا لتغيير مقترح، يتضمن البدائل والنتائج المتوقعة واعتبارات الأمان وسلامة الترحيل وكيفية اختبار القرار.",
    "Deliverable: take a practice change from branch creation through PR review and merge-readiness. Write a release checklist that separates preview, production, and rollback decisions.": "الناتج: نفّذ تغييرًا تدريبيًا من إنشاء الفرع حتى مراجعة PR والجاهزية للدمج. اكتب قائمة إصدار تفصل بين قرارات Preview وProduction والتراجع عن الإصدار.",
    "Capstone: manage one small, real, low-risk improvement from business request to Issue, investigation, approved plan, Codex implementation, tests, review, PR, and merge-readiness. Do not deploy without separate approval.": "المشروع الختامي: أدر تحسينًا حقيقيًا صغيرًا ومنخفض المخاطر بدءًا من طلب العمل ثم Issue والفحص والخطة المعتمدة وتنفيذ Codex والاختبارات والمراجعة وPR والجاهزية للدمج. لا تنشر دون موافقة منفصلة."
  };

  phases.forEach(p => {
    translations[p.title] = ({
      "GitHub Fundamentals & the Development Lifecycle": "أساسيات GitHub ودورة حياة التطوير",
      "Professional Requirements & Issue Writing": "كتابة المتطلبات والـ Issues باحترافية",
      "Codex & AI Agent Direction": "توجيه Codex ووكلاء الذكاء الاصطناعي",
      "Repository Investigation & Technical Planning": "فحص المستودع والتخطيط التقني",
      "Issue-Driven Execution & Progress Communication": "التنفيذ عبر Issues والتواصل عن التقدم",
      "Code Review & Corrective Feedback": "مراجعة الكود والتغذية الراجعة التصحيحية",
      "Testing, Quality Assurance & CI": "الاختبارات وضمان الجودة والتكامل المستمر",
      "Architecture, Security & Data Integrity": "المعمارية والأمان وسلامة البيانات",
      "Git Strategy, Pull Requests & Release Management": "استراتيجية Git وPull Requests وإدارة الإصدارات",
      "AI Engineering Leadership & Capstone": "قيادة هندسة الذكاء الاصطناعي والمشروع الختامي"
    })[p.title];
    translations[p.time] = ({
      "Week 1 · Foundations": "الأسبوع الأول · الأساسيات",
      "Week 2 · Requirements": "الأسبوع الثاني · المتطلبات",
      "Week 3 · Agent management": "الأسبوع الثالث · إدارة الوكلاء",
      "Week 4 · Investigation": "الأسبوع الرابع · التحقيق التقني",
      "Week 5 · Execution": "الأسبوع الخامس · التنفيذ",
      "Week 6 · Review": "الأسبوع السادس · المراجعة",
      "Week 7 · Verification": "الأسبوع السابع · التحقق",
      "Week 8 · Engineering design": "الأسبوع الثامن · التصميم الهندسي",
      "Week 9 · Delivery": "الأسبوع التاسع · التسليم",
      "Week 10 · Professional practice": "الأسبوع العاشر · الممارسة الاحترافية"
    })[p.time];
    translations[p.practice] = ({
      "Deliverable: create a small practice repository, write one issue, make a feature branch, commit a focused change, and open a practice pull request. Do not use production repositories for exercises.": "الناتج: أنشئ مستودعًا تدريبيًا صغيرًا، واكتب Issue، وأنشئ فرع ميزة، وسجل تغييرًا محددًا في Commit، وافتح Pull Request تدريبيًا. لا تستخدم مستودعات الإنتاج في التمارين.",
      "Deliverable: write a complete, reviewable GitHub Issue for one realistic feature or bug. A teammate should understand the goal and how to verify success without needing a meeting.": "الناتج: اكتب GitHub Issue مكتملًا وقابلًا للمراجعة لميزة أو عطل واقعي. يجب أن يفهم زميلك الهدف وطريقة التحقق من النجاح دون الحاجة إلى اجتماع.",
      "Deliverable: create a repository-specific agent instruction sheet and a reusable task prompt. Test them with a read-only Codex investigation before authorizing any edits.": "الناتج: أنشئ تعليمات خاصة بالوكيل داخل المستودع وقالبًا قابلًا لإعادة الاستخدام للمهام. اختبرهما بفحص قراءة فقط عبر Codex قبل السماح بأي تعديل.",
      "Deliverable: produce a concise investigation report with the current behavior, reproducible evidence, root cause, affected files, options, risks, and a sequenced implementation plan.": "الناتج: أعد تقرير فحص مختصرًا يوضح السلوك الحالي والأدلة القابلة لإعادة الإنتاج والسبب الجذري والملفات المتأثرة والخيارات والمخاطر وخطة تنفيذ مرتبة.",
      "Deliverable: complete a small issue on an isolated branch. Keep the Issue updated with meaningful progress, commit references, evidence, and a clear review request.": "الناتج: أكمل Issue صغيرة على فرع معزول. حدّث الـ Issue بتقدم مفيد ومراجع الـ Commits والأدلة وطلب مراجعة واضح.",
      "Deliverable: review a real or practice pull request. Write findings by severity, point to exact files and lines, explain user impact, and verify the fixes in a follow-up review.": "الناتج: راجع Pull Request حقيقية أو تدريبية. رتّب الملاحظات حسب الخطورة وحدد الملفات والأسطر واشرح تأثيرها على المستخدم وتحقق من الإصلاحات في مراجعة لاحقة.",
      "Deliverable: create a test checklist for one feature, run the appropriate automated tests, inspect the CI result, and write an evidence-based QA report.": "الناتج: أنشئ قائمة اختبارات لميزة واحدة وشغّل الاختبارات الآلية المناسبة وافحص نتيجة CI واكتب تقرير QA مبنيًا على الأدلة.",
      "Deliverable: write a short architecture decision record for a proposed change. Include alternatives, consequences, security considerations, migration safety, and how the decision will be tested.": "الناتج: اكتب سجل قرار معماري مختصرًا لتغيير مقترح، يتضمن البدائل والنتائج المتوقعة واعتبارات الأمان وسلامة الترحيل وكيفية اختبار القرار.",
      "Deliverable: take a practice change from branch creation through PR review and merge-readiness. Write a release checklist that separates preview, production, and rollback decisions.": "الناتج: نفّذ تغييرًا تدريبيًا من إنشاء الفرع حتى مراجعة PR والجاهزية للدمج. اكتب قائمة إصدار تفصل بين قرارات Preview وProduction والتراجع عن الإصدار.",
      "Capstone: manage one small, real, low-risk improvement from business request to Issue, investigation, approved plan, Codex implementation, tests, review, PR, and merge-readiness. Do not deploy without separate approval.": "المشروع الختامي: أدر تحسينًا حقيقيًا صغيرًا ومنخفض المخاطر بدءًا من طلب العمل ثم Issue والفحص والخطة المعتمدة وتنفيذ Codex والاختبارات والمراجعة وPR والجاهزية للدمج. لا تنشر دون موافقة منفصلة."
    })[p.practice];
    p.tasks.forEach(t => {
      translations[t.title] = taskTranslations[t.title]?.title || translations[t.title];
      translations[t.description] = taskTranslations[t.title]?.description || translations[t.description];
    });
  });

  const taskTranslations = {
    "Understand Git and version-control fundamentals": {title:"افهم Git وأساسيات التحكم في الإصدارات",description:"تعلم المستودعات وشجرة العمل ومنطقة التجهيز وCommits وHEAD وسجل التغييرات ولماذا يجعل التحكم في الإصدارات التعديلات قابلة للتتبع."},
    "Work confidently with branches and commits": {title:"استخدم الفروع وCommits بثقة",description:"تدرّب على إنشاء فرع وكتابة Commits صغيرة وواضحة وفحص الحالة والاختلافات والتنقل بأمان بين الفروع."},
    "Use GitHub Issues to track work": {title:"استخدم GitHub Issues لمتابعة العمل",description:"تعلم عناوين Issues وأوصافها وتصنيفاتها والمسؤولين عنها والمراحل والتعليقات وكيفية ربط النقاش بالعمل."},
    "Understand pull requests, reviews, and merges": {title:"افهم Pull Requests والمراجعات والدمج",description:"ميّز بين Issue وPull Request وتعلم الفروع الأساسية والفرعية والاختلافات وحالات المراجعة وطرق الدمج وحماية main."},
    "Translate a business request into an engineering problem": {title:"حوّل طلب العمل إلى مشكلة هندسية",description:"اكتب المستخدم والموقف والمشكلة والنتيجة المطلوبة والفائدة القابلة للقياس، وافصل الحقائق الملحوظة عن الافتراضات."},
    "Write testable acceptance criteria": {title:"اكتب معايير قبول قابلة للاختبار",description:"صف نتائج يمكن ملاحظتها بشروط واضحة. غطِّ السلوك الطبيعي والحالات الطرفية والأخطاء والصلاحيات وإمكانية الوصول عند الحاجة."},
    "Define scope, non-goals, dependencies, and risks": {title:"حدد النطاق وما هو خارج النطاق والاعتماديات والمخاطر",description:"وضح ما يدخل في المهمة وما لا يدخل، وحدد الأنظمة والبيانات المتأثرة والاعتماديات ومخاطر تغيير السلوك الحالي."},
    "Create reusable Issue templates": {title:"أنشئ قوالب Issues قابلة لإعادة الاستخدام",description:"أنشئ هيكلًا موحدًا لبلاغات الأعطال وطلبات الميزات، يتضمن خطوات إعادة الإنتاج والسلوك المتوقع ومعايير القبول والأدلة."},
    "Understand Codex and its working modes": {title:"افهم Codex وطرق عمله",description:"تعلم كيف يفحص Codex المستودعات ويعدل الملفات ويشغّل الأوامر ويستخدم الأدوات ويعرض النتائج، وافهم الصلاحيات والبيئة المستخدمة."},
    "Write clear, bounded instructions for Codex": {title:"اكتب تعليمات واضحة ومحددة لـCodex",description:"امنح الوكيل الهدف وسياق المستودع والقيود وما هو خارج النطاق والمخرجات المتوقعة ومتطلبات التحقق. تجنب الطلبات الغامضة مثل حسّن التطبيق."},
    "Use AGENTS.md as durable repository guidance": {title:"استخدم AGENTS.md كتعليمات دائمة للمستودع",description:"تعلم ما يوضع في AGENTS.md: مراجع المعمارية وأسلوب كتابة الكود وأوامر الاختبار وقواعد الأمان وحدود الموافقات. ضع متطلبات المهمة في Issue."},
    "Control autonomy, permissions, and approval gates": {title:"تحكم في الاستقلالية والصلاحيات ونقاط الموافقة",description:"افصل بين الفحص للقراءة فقط وتعديل الملفات وCommits وPush والإجراءات الخارجية والدمج والنشر. اطلب موافقة صريحة لكل إجراء عالي التأثير."},
    "Map the repository before changing code": {title:"ارسم خريطة المستودع قبل تعديل الكود",description:"حدد نقاط الدخول والوحدات الأساسية وتدفقات البيانات والتكاملات والإعدادات والاختبارات وتعليمات المشروع. اشرح مكان السلوك المطلوب."},
    "Reproduce the problem and gather evidence": {title:"أعد إنتاج المشكلة واجمع الأدلة",description:"سجل الخطوات والمدخلات والبيئة والسلوك المتوقع والفعلي والأخطاء والسجلات والصور، وحدد هل يمكن تكرار المشكلة."},
    "Trace the root cause across the system": {title:"تتبع السبب الجذري عبر النظام",description:"تتبع الطلب أو الحدث عبر الواجهة والحالة وAPI والتخزين والتكاملات. ميّز السبب الجذري عن الأعراض والآثار الثانوية."},
    "Write an implementation plan before high-impact edits": {title:"اكتب خطة تنفيذ قبل التعديلات عالية التأثير",description:"قارن الحلول الممكنة واشرح المفاضلات والملفات والاختبارات المتوقعة ومخاطر الترحيل والتراجع وحدد نقاط الموافقة."},
    "Break work into small, reviewable implementation steps": {title:"قسّم العمل إلى خطوات تنفيذ صغيرة قابلة للمراجعة",description:"حوّل الخطة المعتمدة إلى خطوات مستقلة ذات نتائج واضحة. اجعل التغييرات مركزة وتجنب إعادة الهيكلة غير المرتبطة أو توسيع النطاق."},
    "Use an isolated feature branch safely": {title:"استخدم فرع ميزة معزولًا بأمان",description:"ابدأ من الفرع الأساسي الصحيح واستخدم اسمًا واضحًا لفرع الميزة وأبقِ main دون تعديل وافحص حالة مجلد العمل قبل المهمة وبعدها."},
    "Write useful progress comments": {title:"اكتب تعليقات تقدم مفيدة",description:"أبلغ عما تم فحصه وما تغير وما تبقى والعوائق ونقطة المتابعة التالية. تجنب التعليقات المتكررة التي تعيد ما سبق."},
    "Attach review evidence to the Issue": {title:"أرفق أدلة المراجعة بالـ Issue",description:"أرفق الصور والسجلات وملخص الاختبارات وقائمة الملفات المتغيرة وروابط Commit أو PR. اترك الكود الفعلي في Git بدل لصق الملفات كاملة في التعليقات."},
    "Read a pull request diff systematically": {title:"اقرأ اختلافات Pull Request بطريقة منهجية",description:"افحص كل ملف متغير وافهم الإضافات والحذف وقارن السلوك بالـ Issue وابحث عن تغييرات غير مرتبطة أو أوسع من المتوقع."},
    "Review correctness, maintainability, and regressions": {title:"راجع الصحة وقابلية الصيانة والتراجعات",description:"افحص الحالات الطرفية وانتقالات الحالة ومعالجة الأخطاء والتوافق والتسمية والتكرار والأداء وهل يحل التغيير المشكلة المطلوبة."},
    "Review security and data-handling risks": {title:"راجع مخاطر الأمان والتعامل مع البيانات",description:"ابحث عن الأسرار المكشوفة والتحقق غير الآمن من المدخلات والصلاحيات المعطلة وتسرب البيانات والروابط غير الآمنة وتغييرات الاعتماديات."},
    "Give Codex actionable review feedback": {title:"قدم لـCodex ملاحظات مراجعة قابلة للتنفيذ",description:"اشرح كل ملاحظة وتأثيرها والدليل عليها والتصحيح المتوقع. اطلب من Codex معالجة الملاحظات وذكر الاختبارات التي أعاد تشغيلها."},
    "Choose the right test level": {title:"اختر مستوى الاختبار المناسب",description:"افهم اختبارات الوحدة والتكامل والنهاية إلى النهاية والدخان والتراجع. اربط كل معيار قبول بأقل اختبار موثوق تكلفة."},
    "Test user journeys with browser automation": {title:"اختبر رحلات المستخدم بأتمتة المتصفح",description:"تعلم تأكيدات المتصفح والإعداد والتنظيف وبيانات الاختبار الثابتة وفحوص إمكانية الوصول ومقاسات الشاشات وتجنب الاختبارات غير المستقرة."},
    "Run and interpret continuous integration": {title:"شغّل وافهم التكامل المستمر",description:"افهم محفزات Workflow والمهام والخطوات والملفات الناتجة والسجلات وفحوص الحالة ولماذا لا يثبت نجاح CI إلا الاختبارات التي شغّلها فعلًا."},
    "Build an honest verification report": {title:"أعد تقرير تحقق دقيقًا",description:"اذكر كل أمر وبيئة ونتيجة نجاح أو فشل واختبار متخطى وقيد ومخاطرة متبقية. لا تقل إن اختبارًا نجح ما لم تشغله بالفعل."},
    "Understand system boundaries and data flow": {title:"افهم حدود النظام وتدفق البيانات",description:"ارسم الواجهة ومنطق التطبيق وواجهات API والتخزين والتكاملات وحدود الثقة. حافظ على وضوح المسؤوليات وتجنب الترابط غير المقصود."},
    "Record important decisions with an ADR": {title:"وثّق القرارات المهمة باستخدام ADR",description:"وثق السياق والقرار والبدائل والنتائج المترتبة على اختيار تقني مهم. اجعل السجل مختصرًا وحدّثه عندما تتغير القرارات."},
    "Protect identity, authorization, and sensitive data": {title:"احمِ الهوية والصلاحيات والبيانات الحساسة",description:"راجع الفرق بين المصادقة والتفويض وأقل الصلاحيات وحدود المستأجرين والتحقق من المدخلات وإدارة الأسرار والتسجيل الآمن."},
    "Plan safe schema and data migrations": {title:"خطط لترحيل آمن للمخططات والبيانات",description:"اجعل الترحيلات متوافقة مع الإصدارات السابقة قدر الإمكان. راعِ المستخدمين الحاليين والبيانات القديمة وترتيب النشر والاستعادة والنسخ الاحتياطية والاختبارات."},
    "Choose a safe branch and commit strategy": {title:"اختر استراتيجية آمنة للفروع وCommits",description:"استخدم فروع ميزات قصيرة العمر وCommits مركزة ورسائل واضحة وفروعًا أساسية محددة. تجنب Force Push للعمل المشترك دون تنسيق."},
    "Prepare a professional pull request": {title:"جهز Pull Request احترافية",description:"اشرح المشكلة والحل والنطاق والصور وأدلة الاختبار والمخاطر والـ Issue المرتبطة. اجعل PR سهلة المراجعة والتحقق."},
    "Protect main with review and status-check rules": {title:"احمِ main بقواعد المراجعة وفحوص الحالة",description:"افهم المراجعات المطلوبة وفحوص CI ومناقشات المراجعة التي يجب حلها وقوائم الدمج وكيف تمنع حماية الفرع الإصدارات غير المقصودة."},
    "Understand merge strategies and release gates": {title:"افهم طرق الدمج وبوابات الإصدار",description:"قارن Merge Commit وSquash وRebase. حدد من يوافق على الدمج والنشر وكيفية فحص Preview والاستجابة لإصدار فاشل."},
    "Coordinate multiple agents without conflicting edits": {title:"نسّق عدة وكلاء دون تعارض التعديلات",description:"قسّم العمل المستقل حسب المسؤولية والواجهات الواضحة. استخدم فروعًا أو Worktrees منفصلة وتجنب تعديل الملفات المشتركة بالتزامن وادمج عبر المراجعة."},
    "Maintain a reusable engineering playbook": {title:"حافظ على دليل هندسي قابل لإعادة الاستخدام",description:"أنشئ وطوّر قوالب Issues وتعليمات AGENTS.md وقوائم مراجعة الكود وتقارير QA وسجلات القرارات. احذف التعليمات القديمة أو المتعارضة."},
    "Measure quality and improve the agent workflow": {title:"قِس الجودة وحسّن مسار عمل الوكيل",description:"تابع العيوب التي تصل للإنتاج وإعادة العمل في المراجعة وموثوقية الاختبارات ومدة التسليم وأخطاء الوكيل المتكررة. حسّن العملية بالأدلة لا بطول التعليمات."},
    "Complete the end-to-end engineering capstone": {title:"أكمل المشروع الهندسي الختامي من البداية للنهاية",description:"أثبت وضوح المتطلبات والعمل الآمن على فرع وأدلة التقدم ومراجعة الاختلافات ونجاح الفحوص وPR مكتملة وقرار دمج أو إصدار موثق."}
  };

  phases.forEach(p => p.tasks.forEach(t => {
    translations[t.title] = taskTranslations[t.title].title;
    translations[t.description] = taskTranslations[t.title].description;
  }));

  window.PLAN_SEEDS.push({
    id: "ai-engineering-workflow",
    category: "Learning",
    title: "AI Engineering & Codex Mastery",
    description: "A practical 10-week program for managing AI coding agents, shipping reliable changes, and leading software delivery.",
    duration: "10 weeks · 40 sessions",
    unit: "tasks",
    intro: "Study four focused sessions per week, around 60–90 minutes each. Learn the concept, practice it in a low-risk repository or branch, and save the resulting artifact. Use TWF, Plans, and AG Tec only within their approved workflows. Never make production changes, merge, or deploy unless the relevant approval is explicit. The official documentation linked in each task is the primary learning material; no paid course is required.",
    link: "https://developers.openai.com/learn/codex",
    phases: phases.map(p => ({
      title: p.title,
      time: p.time,
      practice: p.practice,
      tasks: p.tasks
    }))
  });
  Object.assign(window.PLAN_SEED_AR, translations);
})();
