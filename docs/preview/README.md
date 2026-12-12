# Plans · Visual review

[Issue 26](https://github.com/ahmedeid1103-dev/Plans/issues/26) · [System design](../SYSTEM_DESIGN.md) · [Original baseline](../phase0)

This standalone storyboard illustrates a signed-in workspace using sample plans and progress. The sync indicator represents a proposed state. Today the application uses Google, Drive App Data and Ably. The future system uses Google identity, PostgreSQL persistence and content-free Ably hints. This preview has no provider connections.

![English Home with plan library and a task to resume](screens/light-en-1440-home.png)

## Try the interactions

Open [index.html](index.html) from a local checkout, or serve only this folder from the repository root with `py -m http.server 8026 --bind 127.0.0.1 --directory docs/preview`. Visit [Home](http://127.0.0.1:8026/#home), [Roadmap](http://127.0.0.1:8026/#roadmap/ai) or [Editor](http://127.0.0.1:8026/#editor/ai) while that local server is running. GitHub displays the source file and the rendered gallery below.

- Select Resume, check a course, collapse a phase and edit the plan. Try changing the title, switching to ع and back to EN, then saving. Use the outline or section picker to edit individual phases.
- Search, filter by category or status, switch theme, or create a sample plan. The sample library lives in memory. Reload restores the examples. Only the preview language and theme preferences persist in dedicated browser keys.
- Use Tab then Left/Right, Enter or Space, or tap and drag the language control. Physical order is fixed. Reduced motion removes the transition.
- The first plan draws on the bundled Academy roadmap. The other examples illustrate density, long mixed-script labels and a completed plan. Course arrows open external resources. This is a visual proposal with selected interactions. Production validation, authentication, persistence, sync, backups, deletion, destructive confirmations and offline recovery belong to later implementation.

## Compare layouts

|Arabic Roadmap · 390px|English Editor · 390px|
|---|---|
|![Arabic roadmap](screens/light-ar-390-roadmap.png)|![English dark editor](screens/dark-en-390-editor.png)|

The 60 full-page PNGs use 900px-high browser viewports. Select any cell for full resolution.

### Light

|CSS px|English Home|Roadmap|Editor|العربية · خططي|المسار|التعديل|
|---|---|---|---|---|---|---|
|320|[Home](screens/light-en-320-home.png)|[Roadmap](screens/light-en-320-roadmap.png)|[Editor](screens/light-en-320-editor.png)|[خططي](screens/light-ar-320-home.png)|[المسار](screens/light-ar-320-roadmap.png)|[التعديل](screens/light-ar-320-editor.png)|
|390|[Home](screens/light-en-390-home.png)|[Roadmap](screens/light-en-390-roadmap.png)|[Editor](screens/light-en-390-editor.png)|[خططي](screens/light-ar-390-home.png)|[المسار](screens/light-ar-390-roadmap.png)|[التعديل](screens/light-ar-390-editor.png)|
|768|[Home](screens/light-en-768-home.png)|[Roadmap](screens/light-en-768-roadmap.png)|[Editor](screens/light-en-768-editor.png)|[خططي](screens/light-ar-768-home.png)|[المسار](screens/light-ar-768-roadmap.png)|[التعديل](screens/light-ar-768-editor.png)|
|1024|[Home](screens/light-en-1024-home.png)|[Roadmap](screens/light-en-1024-roadmap.png)|[Editor](screens/light-en-1024-editor.png)|[خططي](screens/light-ar-1024-home.png)|[المسار](screens/light-ar-1024-roadmap.png)|[التعديل](screens/light-ar-1024-editor.png)|
|1440|[Home](screens/light-en-1440-home.png)|[Roadmap](screens/light-en-1440-roadmap.png)|[Editor](screens/light-en-1440-editor.png)|[خططي](screens/light-ar-1440-home.png)|[المسار](screens/light-ar-1440-roadmap.png)|[التعديل](screens/light-ar-1440-editor.png)|

### Dark

|CSS px|English Home|Roadmap|Editor|العربية · خططي|المسار|التعديل|
|---|---|---|---|---|---|---|
|320|[Home](screens/dark-en-320-home.png)|[Roadmap](screens/dark-en-320-roadmap.png)|[Editor](screens/dark-en-320-editor.png)|[خططي](screens/dark-ar-320-home.png)|[المسار](screens/dark-ar-320-roadmap.png)|[التعديل](screens/dark-ar-320-editor.png)|
|390|[Home](screens/dark-en-390-home.png)|[Roadmap](screens/dark-en-390-roadmap.png)|[Editor](screens/dark-en-390-editor.png)|[خططي](screens/dark-ar-390-home.png)|[المسار](screens/dark-ar-390-roadmap.png)|[التعديل](screens/dark-ar-390-editor.png)|
|768|[Home](screens/dark-en-768-home.png)|[Roadmap](screens/dark-en-768-roadmap.png)|[Editor](screens/dark-en-768-editor.png)|[خططي](screens/dark-ar-768-home.png)|[المسار](screens/dark-ar-768-roadmap.png)|[التعديل](screens/dark-ar-768-editor.png)|
|1024|[Home](screens/dark-en-1024-home.png)|[Roadmap](screens/dark-en-1024-roadmap.png)|[Editor](screens/dark-en-1024-editor.png)|[خططي](screens/dark-ar-1024-home.png)|[المسار](screens/dark-ar-1024-roadmap.png)|[التعديل](screens/dark-ar-1024-editor.png)|
|1440|[Home](screens/dark-en-1440-home.png)|[Roadmap](screens/dark-en-1440-roadmap.png)|[Editor](screens/dark-en-1440-editor.png)|[خططي](screens/dark-ar-1440-home.png)|[المسار](screens/dark-ar-1440-roadmap.png)|[التعديل](screens/dark-ar-1440-editor.png)|

Additional checks · [Keyboard focus and long bilingual draft at 390px](screens/focus-long-ar.png) · [Arabic phase and task fields at 320px](screens/phase-edit-ar.png)

## Visual decisions for review

|Surface|What changed from the baseline|What to review|
|---|---|---|
|Home|One illustrated resume action above a searchable library. The grid has one column at 320/390, two at 768 and three at 1024/1440. Equal progress baselines help compare plans. Green indicates completion.|The resume panel uses the first in-progress example. Choose whether the product should prioritize last activity or user pinning. Small screens trade some list density for a direct next step.|
|Roadmap|The first unfinished phase opens. Completed phases compress. At 320 the first actionable course fits in the initial viewport. At 768 the progress bar spans the page, while 1024 and 1440 add a mirrored outline. Each original English course name stays under its Arabic title. The external link is separate from the checkbox.|Review whether to show original English names by default. The longest bilingual tasks need several lines on phones. Keep the full label tappable.|
|Editor|Separate plan details and phase editing. A section picker replaces the side outline at 920px and below. Growing text fields reveal long titles, URLs and mixed-language text. On phones the back link takes the place of a second cancel control.|Review the extra step to change phase versus scrolling through an entire 70-task form. Confirm discard and error flows separately before implementation.|
|Header|Same mark, theme action and physical EN / ع switch positions in both directions. Two 44px choices share an animated 200ms thumb. Arrow keys use physical direction. The saved-language thumb is placed before enabling motion.|A focus outline surrounds the active keyboard choice. Verify drag thresholds on real mobile devices before shipping.|

The preview uses graphite text, white or charcoal surfaces and indigo actions (#5044D7 light, #B5B0FF dark). Body text starts at 15px English / 16px Arabic, with 1.55 / 1.65 leading, respectively. Arabic headings have natural tracking, 600 weight and 1.4 leading. Inputs are 16px. Desktop content is capped at 1120px, with 16px phone gutters. The preview explores slightly larger 62/72px headers and a 200ms switch relative to the initial Phase 0 guidelines.

The approved production direction is Tailwind v4, shadcn/ui with Base UI, and named Lucide React icons. The visual study uses standalone HTML, CSS and JavaScript with local assets. Use the [component map](../SYSTEM_DESIGN.md#product-and-components) to assess the later React work separately.

## Verification and limits

Reviewed all 60 renders in grouped comparisons and inspected representative full-size views. Chrome 159.0.8154.58 via the existing local Playwright setup, served on loopback. The final matrix checked document width, visible content overflow, initial direction, loaded fonts, logo and switch positions, and selected-thumb alignment. All 60 passed. During review we corrected the search icon collision, made the brand row independent of language metrics, removed initial thumb movement and made the mixed-script fields grow.

Across all five widths, repeated language changes on all three screens retained the route, selected plan and typed draft. Keyboard focus, arrows and pointer clicks passed. Additional checks exercised drag and reload persistence, touch taps with reduced motion at 320px, phase collapse, progress, search/empty/filter states, editing a second plan and in-memory creation. These checks concern this design study. Screen-reader testing, real touch hardware, other engines, live providers, production performance and the actual future components remain separate gates.

## Assets

The Plans mark is a copy of the [existing brand asset](../../assets/plans-icon.svg). The stair illustration is original to this preview. Inter and IBM Plex Sans Arabic came from the [historical design reference](https://github.com/ahmedeid1103-dev/Plans/tree/d82f63e5073363581b12de08dfd538b98bac405f/assets/fonts) with their [Inter](fonts/OFL-Inter.txt) and [Plex](fonts/OFL-Plex.txt) licenses. The icon symbols use paths from the [Lucide repository](https://github.com/lucide-icons/lucide/tree/main/icons) under the [included license](LUCIDE-LICENSE.txt).
