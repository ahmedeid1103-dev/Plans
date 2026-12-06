# Plans

A lightweight bilingual planning workspace for organizing learning roadmaps, work initiatives, and personal goals. Plans presents each roadmap as an interactive card and lets you manage its phases, tasks, and completion progress from one responsive interface.

**Languages:** English (LTR) and Arabic (RTL)  
**Stack:** HTML5, CSS3, Vanilla JavaScript  
**Runtime:** Static site; no build step, framework, backend, account, or external dependency required.

## Features

- Switch between English and Arabic with native LTR/RTL layout.
- Browse starter plans, including an AI learning roadmap.
- Create, edit, duplicate, and delete plans.
- Organize plans into phases and actionable tasks.
- Track progress at plan and task level.
- Search plans and filter by category.
- Export and import JSON backups with validation and confirmation.
- Persist plans, progress, and language preference in browser local storage.
- Responsive layout for mobile, tablet, and desktop.
- Keyboard-accessible controls and status feedback.

## Run locally

Open `index.html` directly in a browser, or start a local static server:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Deploy to Vercel

1. Import this GitHub repository into Vercel.
2. Choose **Other** as the framework preset (or let Vercel detect a static site).
3. Set the root directory to `.`.
4. Leave the build command and output directory empty; serve the repository root.
5. Deploy.

No environment variables or build command are required.

## Data and privacy

Plans are stored in `localStorage` for the current browser and website origin. They are not synchronized across devices or browsers. Clearing site data may remove saved plans, so export JSON backups regularly. Importing a backup replaces the current plan collection after confirmation. Do not commit personal plan backups to the repository. The app has no authentication and is not intended to store sensitive information.

## Bilingual behavior

The interface and bundled starter-plan content are translated into English and Arabic. Switching languages changes the interface direction and preserves the same underlying plans and progress. Official English course names remain available in Arabic mode where useful. User-created text is stored exactly as entered and is not automatically translated.

## Validation

JavaScript syntax checks:

```bash
node --check app.js
node --check data.js
node --check i18n.js
```

The app is dependency-free and can be hosted as a static site. Real cross-device synchronization, authentication, and server-side storage are not included in this version.

## License

MIT (or choose a license before public distribution).
