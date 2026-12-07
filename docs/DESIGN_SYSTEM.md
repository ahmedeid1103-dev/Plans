# Plans — Design System v1.0

Status: reference for the responsive UI branch; validate changes before merging into main.
Source of truth: `styles.css`, `index.html`, `views.js`, and `tests/browser.cjs`.
This document describes the implemented UI, not a proposed redesign.

## 1. Principles
- Minimal personal planner: task-first, calm neutral surfaces, readable content, no decorative shadows or unnecessary separators.
- Mobile first, but design for available space rather than device names.
- Preserve the original SVG brand, language toggle, existing functionality, and persisted user data.
- English and Arabic have equal priority. Use logical CSS properties and natural direction for user content.
- No feature, theme, dependency, or navigation redesign is required to extend this system.

## 2. Foundations
| Token | CSS / value | Use |
|---|---|---|
| Background | --bg #fafafa | App and seamless header |
| Surface | --paper #fff | Panels, cards, form fields |
| Text | --ink #202124 | Primary content |
| Secondary text | --muted #62666c | Labels, metadata |
| Border | --line #e5e6e8 | Cards and input boundaries |
| Accent | --accent #35634d | Progress and task completion |
| Soft surface | --soft #f3f5f3 | Subtle neutral treatment |
| Primary action | #242628 | New plan, Save plan |
| Category | #e7f2eb / #276044 | Background / text |
| Danger | #a32929 | Destructive actions and errors |
| Focus | #5c9c83 | Visible focus ring |
| Shell max | --shell-max 1280px | Shared header and main |
| Shell gutter | --shell-gutter clamp(16px,3.5vw,48px) | Responsive horizontal padding; 12px at <=350px |
| Layout gap | --layout-gap clamp(16px,2vw,28px) | Grid and desktop detail |
| Motion | --motion-fast 120ms; --motion-view 180ms | Short feedback and view transitions |
| Motion easing | --motion-ease cubic-bezier(.2,.75,.25,1) | Consistent interaction |

Typography: system-ui, -apple-system, BlinkMacSystemFont, Segoe UI for English; Tahoma, Arial, system-ui for Arabic. Body 15px, 1.6 line-height (Arabic 1.75); home heading 32px (27px at <=760px, 24px at <=350px); detail heading clamp(26px,4vw,36px); cards 19px (18px at <=760px); metadata 12–13px. Do not apply negative letter spacing to Arabic. Use flexible wrapping for long titles and notes.

Spacing: prefer 4px-based increments where practical; existing compact 6/9/10/14px component spacing is intentional. Radius: buttons 7px, fields 8px, panels 10px, plan cards 12px. No new font downloads.

## 3. Responsive layout contract
All widths are CSS viewport pixels. Header and main share a centered shell (1280px maximum). Editor content is centered with 960px maximum.
| Width | Plan cards | Plan details | Editor |
|---|---|---|---|
| 320–599 | 1 column | Progress first, tasks second, supporting panels last | 1 column; task fields stack |
| 600–899 | 2 columns | Stacked; progress first | 2 columns; task fields on one row |
| 900–1099 | 2 columns | Main task column plus sticky progress sidebar | 2 columns |
| 1100+ | 3 columns | Main task column plus wider sticky sidebar | 2 columns; capped editor width |

At <=350px stack search and category filter and reduce shell/panel padding. On touch pointers use 16px form input text. At all widths ensure no document-level horizontal scroll, avoid fixed-width text containers and keep menus inside the viewport. Support landscape and resize without losing state. Keep the mobile reading order task-first after progress.

## 4. Component rules
- Header: original 30px SVG (`assets/plans-icon.svg`), wordmark Plans, clickable home link with unsaved-draft protection. Keep brand left and language right in both languages. Header 64px (60px on <=760px), no bottom border.
- Language: compact 34px visible height, 13px text, minimum 64px width, extended 44px hit area. Do not enlarge the visual button.
- Primary button: 44px minimum height, 18px icon, dark fill, clear focus; align New plan vertically with My plans. Count on next row.
- Search/filter: flexible search, optional category filter, logical icon placement. Search icon 18px; inputs at least 44px high.
- Plan card: white surface, 12px radius, 44px symbol, category label, title/description, metadata, progress and directional arrow. Entire card is keyboard-operable; avoid nested interactive controls.
- Detail: back link, heading, edit and more actions; progress sidebar only from 900px; menu anchored within viewport. Tasks have checkbox plus wrapping text, minimum 44px row height. Destructive operations require existing confirmation.
- Editor: labeled inputs, optional fields, phases and tasks, safe cancel/save. Long text wraps. Keep errors and status readable; never truncate required field labels.
- Editor Category dropdown: use the 44px field surface (white, `--line` border, 8px radius, visible focus ring) as its trigger; anchor the options menu using the existing `.action-menu` border, radius and subtle shadow. Keep the check state, keyboard navigation, Escape/outside-click dismissal, and RTL alignment consistent.
- States: empty, focus, hover (fine pointer), active, checked, error, unsaved, disabled when applicable. Respect prefers-reduced-motion. Do not rely solely on color for status.
- RTL: mirror content layout and directional arrows, keep header physically LTR. Use padding-inline, margin-inline, inset-inline, text-align:start and dir=auto for user-authored content. Progress fill follows reading direction.

## 5. Accessibility and verification
Use semantic HTML, keyboard-visible focus, accessible labels, and at least 44px practical interaction targets. Test contrast and actual keyboard order when changing components; this document does not claim a formal WCAG audit.
The browser regression suite tests 15 widths (320, 375, 390, 599, 600, 760, 768, 899, 900, 1024, 1099, 1100, 1280, 1440, 1920) in both directions across Home, Detail, and Editor, including grid counts, menu bounds, heading alignment, and overflow. These are planned/implemented automated assertions; passing status is established only by actual test runs. Also manually review representative phone, tablet portrait/landscape and desktop in both languages; check long content, touch controls, focus, zoom, and actual screenshots.

## 6. Governance
1. Create a feature branch from latest main; do not push directly to main.
2. Reuse the existing tokens and component patterns before adding new CSS.
3. Update this file and tests in the same change when UI rules change. Remove conflicting overrides when refactoring; do not change the original brand or compact language control without approval.
4. Run regression tests and review a Vercel Preview. Do not label untested changes as verified.
5. Merge only after review and explicit approval. Main remains production.

## Header stability and favicon addendum

- Keep the approved 30px header brand asset in the application header.
- Use a dedicated vector asset, assets/plans-favicon.svg, for the browser tab. It is an icon-only, high-contrast black rounded square with a white plan-list/check silhouette, optimized for 16px and 32px. No wordmark, gradient, or 3D detail.
- Reserve a stable scrollbar gutter on both inline edges so route-height changes do not shift the centered header or shell.
- Keep the language control at a fixed 80px inline size in both English and Arabic.
- Do not use translate/scale transforms or movement animations for route changes, header controls, cards, or pressed states. Use color/border feedback only; retain the progress fill and directional RTL transforms.
- Verify header geometry on Home, Plan detail, and Editor in EN and AR at 320, 375, 390, 599, 600, 760, 768, 899, 900, 1024, 1099, 1100, 1280, 1440, and 1920px.
