# Plans — Code & UI/UX review

**Review date:** 2026-12-06  
**Branch:** `feature/clean-plans-ui`  
**Reviewed commit:** [`c1a9fd6`](https://github.com/ahmedeid1103-dev/Plans/commit/c1a9fd6266993905192a0b9393234cef1b511211)  
**Reviewed preview:** https://plans-ooiv6gvd3-ahmedeid1103-1655.vercel.app  
**Verdict:** Preserve the current minimal design. Address the P1 reliability and accessibility issues before merging. No rewrite or additional product features are recommended.

## Scope and evidence

Reviewed the current branch's HTML, JavaScript, CSS, translations, seed data and README. The preview returned HTTP 200 for HTML and all four application assets. CSS, JS, data and translations exactly matched the reviewed commit; the HTML matched with Vercel's feedback script appended. Direct browser navigation was blocked in this environment (DNS resolution failed); no live screenshots, rendered interaction tests, accessibility certification or performance measurements were obtained. UI findings below are source-based risks and recommendations, not claims of a completed visual audit.

## What is working well in the source

- Simple dependency-free architecture; no framework or animation package is necessary.
- Consistent SVG outline icons, restrained green category labels and clear card metadata.
- Header explicitly stays LTR while the document mirrors in Arabic.
- Native buttons, labels, progress semantics on the detail view, focus-visible styles, reduced-motion handling, and explicit RTL arrow/progress direction.
- HTML escaping, validation of loaded records, HTTP(S)-only resource URLs, and `noopener noreferrer` on external links.
- Single bundled AI plan, with the ability to create future plans retained.

## P1 — Resolve before merge

### 1. Saving can report success when persistence fails
**Evidence:** [app.js L52–53](https://github.com/ahmedeid1103-dev/Plans/blob/c1a9fd6266993905192a0b9393234cef1b511211/app.js#L52-L53), [L87](https://github.com/ahmedeid1103-dev/Plans/blob/c1a9fd6266993905192a0b9393234cef1b511211/app.js#L87), [L93](https://github.com/ahmedeid1103-dev/Plans/blob/c1a9fd6266993905192a0b9393234cef1b511211/app.js#L93).
`save()` catches storage failures and sets `storageOK=false`, but callers still announce "Plan saved", "Plan deleted", or "Progress reset". Checkbox changes also remain in memory only. This is a real reliability issue, not just cosmetic feedback.
**Recommendation:** Return an explicit persistence result and distinguish "saved to device" from "changed for this session only". Keep the warning persistent across language changes, preserve any existing raw data, and provide a safe retry path. Do not reintroduce import/export controls.
**Acceptance:** Test blocked storage, quota exhaustion and malformed JSON; no false success notification; previously saved data remains untouched.

### 2. Multiple tabs can overwrite each other's progress
**Evidence:** [app.js L52–53](https://github.com/ahmedeid1103-dev/Plans/blob/c1a9fd6266993905192a0b9393234cef1b511211/app.js#L52-L53), [L97](https://github.com/ahmedeid1103-dev/Plans/blob/c1a9fd6266993905192a0b9393234cef1b511211/app.js#L97).
Each tab loads one snapshot and later writes the entire collection. There is no storage-event reconciliation or revision check.
**Recommendation:** Add a revision or updated timestamp, listen for storage changes, and reconcile or warn before writing stale data. Avoid destructive automatic merging.
**Acceptance:** Check a course in tab A, then edit a different plan in tab B; progress in A must not be silently overwritten.

### 3. The old sample-plan migration can erase edited sample content
**Evidence:** [app.js L52](https://github.com/ahmedeid1103-dev/Plans/blob/c1a9fd6266993905192a0b9393234cef1b511211/app.js#L52).
The current migration removes every record with ID `work` or `personal`, regardless of whether the user modified it.
**Recommendation:** Keep AI as the only bundled plan; remove untouched old samples, but preserve edited versions under a user-owned ID or make deletion explicit. Version the migration; retain AI completion and user-created plans.
**Acceptance:** Test a fresh install, untouched old samples, edited old samples, completed AI tasks and custom plans. No unrelated user changes disappear.

### 4. Keyboard focus is not restored when navigating back to the list
**Evidence:** [app.js L58–85](https://github.com/ahmedeid1103-dev/Plans/blob/c1a9fd6266993905192a0b9393234cef1b511211/app.js#L58-L85), [L87–95](https://github.com/ahmedeid1103-dev/Plans/blob/c1a9fd6266993905192a0b9393234cef1b511211/app.js#L87-L95).
Detail/editor headings receive focus, but returning home hides the old focused control and recreates cards without moving focus back to a meaningful location. Card `aria-label` only contains the title; it overrides the visible duration and progress for the accessible name.
**Recommendation:** Remember the triggering card or New plan control, restore focus after returning, and expose card progress via `aria-describedby` or a clear accessible name/description. Preserve native button semantics and focus indicators.
**Acceptance:** Navigate home → detail → back and home → editor → cancel using keyboard only; focus remains predictable and screen readers announce progress.

## P2 — High-value polish and maintainability

### 5. Make mobile detail content task-first
**Evidence:** [styles.css L1](https://github.com/ahmedeid1103-dev/Plans/blob/c1a9fd6266993905192a0b9393234cef1b511211/styles.css#L1) and [app.js L87](https://github.com/ahmedeid1103-dev/Plans/blob/c1a9fd6266993905192a0b9393234cef1b511211/app.js#L87).
At mobile widths, `.side{grid-row:1}` moves progress, daily routine and resource cards above the course list. This may put too much scrolling between opening a roadmap and checking the next task.
**Recommendation:** Keep a compact progress summary above the course list, move routine/resource details below or into a compact secondary section. Keep desktop sidebar. Verify at 320/375/768/1280 px before changing layout. No extra dashboard.

### 6. Complete the bilingual model
**Evidence:** [app.js L8–12](https://github.com/ahmedeid1103-dev/Plans/blob/c1a9fd6266993905192a0b9393234cef1b511211/app.js#L8-L12), [L87–96](https://github.com/ahmedeid1103-dev/Plans/blob/c1a9fd6266993905192a0b9393234cef1b511211/app.js#L87-L96), [index.html](https://github.com/ahmedeid1103-dev/Plans/blob/c1a9fd6266993905192a0b9393234cef1b511211/index.html), [i18n.js](https://github.com/ahmedeid1103-dev/Plans/blob/c1a9fd6266993905192a0b9393234cef1b511211/i18n.js).
The editor's category datalist uses English values; duplicate suffixes are stored in the active language; dictionary lookup is by raw string, so a custom title matching a translated seed string can be translated unintentionally. Inherited object keys such as `constructor` can also yield non-string lookup results.
**Recommendation:** Use own-property checks for dictionaries, stable category IDs with localized labels, seed-only translation keys, and consistent locale-aware counts. Preserve custom content as authored. Keep the fixed LTR header and text-only language switch.
**Acceptance:** Switch languages on home/detail/editor with unsaved input, custom text matching seed text, and mixed Arabic/English labels.

### 7. Make destructive actions secondary and context-aware
**Evidence:** [app.js L87–89](https://github.com/ahmedeid1103-dev/Plans/blob/c1a9fd6266993905192a0b9393234cef1b511211/app.js#L87-L89).
Edit, Duplicate, Delete and Reset are all visible; native confirms prevent some accidental actions, but add friction and can expose browser-language dialog chrome. Removing a task/phase is less explicit.
**Recommendation:** Keep Edit visible; place less frequent actions behind one accessible More menu only if visual testing shows crowding. Use a consistent confirmation pattern for deletion/reset and inline feedback near the relevant editor control. Maintain the existing simple interface.
**Acceptance:** Keyboard, touch, Arabic, focus restoration, cancel behavior and irreversible actions tested.

### 8. Split responsibilities without adopting a framework
**Evidence:** [app.js L45–97](https://github.com/ahmedeid1103-dev/Plans/blob/c1a9fd6266993905192a0b9393234cef1b511211/app.js#L45-L97), [styles.css](https://github.com/ahmedeid1103-dev/Plans/blob/c1a9fd6266993905192a0b9393234cef1b511211/styles.css).
Persistence, validation, translation, routing and UI rendering are coupled in one script; CSS has repeated overrides accumulated across iterations. This makes behavior harder to test and changes harder to review.
**Recommendation:** Keep vanilla JS. Extract small storage/model, localization and rendering modules; format source and consolidate CSS rules into tokens, components and responsive sections. Use a shared SVG icon helper. Keep this refactor separate from fixes.

### 9. Add a minimal automated regression suite
**Evidence:** [README.md](https://github.com/ahmedeid1103-dev/Plans/blob/c1a9fd6266993905192a0b9393234cef1b511211/README.md) only documents syntax checks; no automated test files were present in the reviewed app.
**Recommendation:** Add tests for validation, storage migration, storage failure, duplicate limits, safe URL handling, progress and localization, then a small Playwright suite for plan navigation, CRUD, reload, language switching, keyboard focus and reduced motion. Gate future merges on these tests. No new runtime dependencies.
**Acceptance:** Tests pass on the exact preview commit; verify horizontal overflow, touch targets and both languages; check Lighthouse or equivalent on a throttled mobile profile before making performance claims.

## P3 — Later cleanup

- Prefer event delegation and cached searchable text only if profiling shows a need; do not over-engineer search for a single-plan application.
- Normalize category labels and remove unused old-sample translation entries once migration compatibility is settled.
- Update README to state that browser-local data is isolated by origin; a preview URL and production URL do not share progress. Clarify that no license has been selected rather than implying MIT licensing without an actual license file.
- Keep individual Academy course URLs and availability as a separate content-verification task if requested; no assumptions about course availability were made during this review.

## Proposed implementation order

1. Persistence correctness, safe migration, cross-tab protection.
2. Keyboard/focus and localization fixes.
3. Mobile detail hierarchy and action polish, after a visual check.
4. Small automated test suite and source cleanup.
5. Publish preview and obtain approval before any PR or merge.

## Release gate

- [ ] No data loss or false saved-state feedback.
- [ ] All key flows tested in English and Arabic; header positions remain fixed.
- [ ] Keyboard navigation, focus, accessible names and reduced motion verified.
- [ ] Responsive layout and motion tested on a real browser.
- [ ] Production remains untouched pending explicit approval.

This document records recommendations only. No application implementation changes are included in this review.
