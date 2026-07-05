# Ember — Day Page

React implementation of the Ember design handoff (turn 4/5 screens: 4a Day Page, 4b onboarding, 5a week in review). Built with Vite + React; all state is client-side and matches the shapes described in the handoff README (`tasks[]`, `projects[]`, `reminder`, `ui`).

## Run it

**No tooling needed:** open `dist/index.html` in a browser (it's a prebuilt bundle; fonts load from Google Fonts).

**For development** (requires Node 18+):

```sh
npm install
npm run dev      # dev server at http://localhost:5173
npm run build    # rebuild dist/
```

## What's implemented

- **Onboarding (4b)** — welcome with pulsing ember orb, sign-in (email / Apple / Google, UI only), reminder setup (shared state with the bell sheet), "The desk is set". A dark "Open today's page" button on the last step enters the app (added — the prototype only had a replay link).
- **Today (4a)** — task rows with checkboxes, due/recurring/steps chips, priority dots; swipe right = done, swipe left = move to tomorrow (±110 px clamp, 70 px commit threshold, 8 px tap suppression); add-task row commits on Enter; "The day's words" journal card.
- **Projects** — accordion shelves with progress dots and checkable tasks.
- **Week** — 7-day selector with task dots, per-day task lists, empty state. The `Review` button (added for navigation) opens…
- **Week in review (5a)** — tappable mood bars, selected-day panel, stat cards, most-tended-shelf insight.
- **Task detail sheet** — priority segmented control, steps checklist (live "N of M steps" in the list), move to tomorrow / bring back.
- **Reminders sheet** — on/off switch, time + day pickers (dimmed when off), summary line.

## Backend

The app persists through the API in `../backend` (see its README). In dev, Vite proxies `/api` to the local server on :8787 — start it with `node ../backend/local/server.js`. Auth is faked locally via an `x-user` header (the onboarding email). If no backend responds (e.g. opening `dist/index.html` directly with no session), the app falls back to seed data and keeps changes in memory for the session.

**Cloud mode:** building with `VITE_API_URL=<ApiUrl>` targets the deployed AWS backend with real Cognito auth — the onboarding sign-in step does SRP sign-in/sign-up (email verification code) via `amazon-cognito-identity-js` (`src/auth.js`), and API calls carry the JWT. `npx vite --mode cloud` runs the dev server in this mode (`.env.cloud`).
