# Plans

A lightweight bilingual planning workspace for organizing learning roadmaps, work initiatives, and personal goals. Plans presents each roadmap as an interactive card and lets you manage its phases, tasks, and completion progress from one responsive interface.

**Languages:** English (LTR) and Arabic (RTL)  
**Stack:** HTML5, CSS3, Vanilla JavaScript  
**Runtime:** Static HTML/CSS/JavaScript hosted on Vercel, with Vercel serverless API routes for Google Drive OAuth and Ably authentication/notifications. No frontend framework or build step is required.
**Realtime:** Ably Pub/Sub v3 is loaded from the official CDN only while Google Drive is connected.

## Features

- Switch between English and Arabic with native LTR/RTL layout.
- Includes the AI learning roadmap, a 14-week Next.js mastery roadmap built around TWF, a 10-week AI Engineering & Codex Mastery roadmap, the gated Plans development roadmap, and the TWF Product Development Master Plan. New bundled roadmaps are added to existing saved data without overwriting user progress.
- Create, edit, duplicate, and delete plans.
- Organize plans into phases and actionable tasks.
- Track progress at plan and task level.
- Search plans and filter by category.
- Persist plans, progress, and language preference in browser local storage.
- Responsive layout for mobile, tablet, and desktop.
- Keyboard-accessible controls and status feedback.

## Run locally

Open `index.html` directly in a browser, or start a local static server for UI-only development:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`. Google Drive OAuth and Ably realtime require the Vercel API routes and their environment variables, so those integrations are not available from this static local server.

## Deploy to Vercel

1. Import this GitHub repository into Vercel.
2. Choose **Other** as the framework preset (or let Vercel detect a static site).
3. Set the root directory to `.`.
4. Leave the build command and output directory empty; serve the repository root.
5. Deploy.

No build command is required. Configure the existing Google Drive OAuth/session variables and `ABLY_API_KEY` in Vercel; keep `ABLY_API_KEY` encrypted and server-side only.

## Data and privacy

Plans are stored in `localStorage` per browser and website origin. When Google Drive is connected, the app maintains a separate `appDataFolder` cloud copy for cross-device recovery and synchronization; without Drive connection, progress remains local to that browser. Clearing site data may remove the local copy, so connect Drive and confirm a successful sync before changing devices. Storage schema v8 upgrades the existing TWF Product Development Master Plan with Database Audit & Architecture milestones and feature-level database work while retaining the same 18 stages. It preserves completion state for every pre-existing TWF task ID, carries forward user-added tasks, and leaves every unrelated plan unchanged. Users who deleted the TWF plan after schema v6 keep it deleted. Existing Drive backups in schemas v3-v7 are normalized through the same migration on read; the upgraded v8 payload is written on the next explicit save. Earlier migrations add the roadmaps introduced by their respective schema versions. Once a roadmap migration has been applied, deleted plans remain deleted. Writes compare the previously loaded snapshot and Drive ETag so stale tabs or concurrent cloud edits cannot silently overwrite newer progress. Preview and production origins have separate browser storage. Plans has no separate application account system; Google Drive OAuth authorizes each device's access to its own cloud copy. Do not use it to store highly sensitive information. Ably Pub/Sub sends content-free change notifications only after a successful Google Drive save; Google Drive remains the source of truth and periodic Drive checks provide recovery if Ably is unavailable. Channels are derived server-side from the authenticated Google Drive account permission ID, so separate Google accounts do not receive one another's notifications. The browser receives a short-lived, subscribe-only JWT from `/api/ably-token`, authenticated by the existing Google Drive session. The `ABLY_API_KEY` secret is server-side only and should be configured in Vercel Production.

## Bilingual behavior

The interface and bundled starter-plan content are translated into English and Arabic. Switching languages changes the interface direction and preserves the same underlying plans and progress. Official English course names remain available in Arabic mode where useful. User-created text is stored exactly as entered and is not automatically translated.

## Validation

JavaScript syntax checks:

```bash
node --check app.js
node --check data.js
node --check nextjs-plan.js
node --check codex-engineering-plan.js
node --check plans-development-roadmap.js
node --check twf-development-master-plan.js
node --check i18n.js
node --check model.js
node --check locale.js
node --check views.js
node --check drive-sync.js
node --check ably-sync.js
node --check api/drive-auth.js
node --check api/ably-token.js
node --check api/ably-publish.js
node --test tests/*.test.cjs
```

For browser regression tests (development only):

```bash
npm install --no-save --no-package-lock playwright@1.51.1
npx playwright install chromium
node tests/browser.cjs
```

The browser suite runs against a local static server and mocks the external integrations. Production cross-device synchronization uses Google Drive as the source of truth and Ably for content-free realtime notifications; a 15-second Drive check remains as a recovery fallback.

## License

No license has been specified.
