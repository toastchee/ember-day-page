# Handoff: Ember — Day Page (todos + journaling)

## Overview
Ember is a personal, warm-toned mobile app that mixes a daily todo list with journaling: one "day page" holds the day's tasks and the day's words. This package covers the chosen direction (option **4a "Day Page"** and its siblings) plus supporting screens: onboarding/sign-in, task detail, week-in-review, and reminders. The intended backend is a serverless AWS stack (see "AWS architecture notes").

## About the Design Files
The files in this bundle are **design references created in HTML** — prototypes showing intended look and behavior, not production code to copy directly. Your task is to **recreate these designs in the target codebase's existing environment** (React Native, SwiftUI, Flutter, React web, etc.) using its established patterns and libraries. If no environment exists yet, choose the most appropriate mobile framework and implement the designs there.

`Journaling App.dc.html` contains multiple design turns; the shipped direction is the **turn 4 and turn 5 screens** (badges 4a, 4b, 5a). Turns 1–3 are earlier explorations kept for history.

## Fidelity
**High-fidelity.** Colors, typography, spacing, radii and copy are final intent. Recreate pixel-perfectly using your platform's primitives.

## Design Tokens
Colors (warm neutrals + clay):
- Background gradient: `#FBF7EE → #F6EFE1` (vertical)
- Card / surface: `#FFFDF8`, border `#E8DDC9` (muted variant `#F0E7D6`)
- Ink (primary text): `#2E2620`
- Muted text: `#8A7A6A`; faint: `#A4906F`; disabled/washed: `#B3A184`, `#C3B394`, `#D9CDB4`
- Accent (clay): `#B4573E`; accent tint bg: `rgba(180,87,62,.10)`
- Highlight panel: `#F1E6D2`
- Mood/priority scale: low `#D9CDB4` · medium `#C8A24E` · warm `#D0703F` · high/glowing `#B4573E`; garden green `#7A8C4E`
- Dark button: `#2E2620` bg, `#F6EFE1` text

Typography:
- UI: **Karla** (Google Fonts) — 400/500/600/700
- Writing & headings: **Newsreader** (Google Fonts) — 400/500, italic for prompts/notes
- Scale: screen title 28px/500 Newsreader; eyebrow 11px/600 Karla, letter-spacing .14em, uppercase; task text 15px/500 Karla; journal body 15–17px/400 Newsreader, line-height 1.6; chips 10–12px/600 Karla

Shape & elevation:
- Radii: cards 14–16px; sheets 24px top corners; chips/pills 999px; checkboxes 7–8px
- Shadow: `0 2px 10px rgba(120,90,50,.06)` on cards; `0 -8px 30px rgba(60,40,20,.18)` on bottom sheets
- Spacing: 22px horizontal screen padding; 6–10px gaps in lists; 44px+ hit targets

## Screens / Views

### 1. Today (Day Page) — badge 4a
- Header: eyebrow date ("FRIDAY · JULY 4") + "The day's plan" title; bell button (40×40, radius 12, surface bg) top-right with a 7px clay dot when reminders are on.
- Progress line: e.g. "2 of 5 done — the rest can wait" (12px, faint).
- Task rows (card per row): 24px rounded-square checkbox (clay fill + white ✓ when done), task text (strikethrough + washed color when done), meta chips below (due chip in clay tint pill, "↻ weekly" for recurring, "N of M steps" for subtasks), 6px priority dot on the right (color by priority; hidden when done/moved).
- Add-task row: dashed border (1.5px `#D8C8A8`), "+ Add to today…" input; Enter commits a new task (priority low, no due).
- "The day's words": journal card with uppercase label + Newsreader textarea placeholder "How did it all go?".
- Tab bar: three pills (Today / Projects / Week); active = dark bg `#2E2620`, light text.

### 2. Projects — inside 4a
- "The shelves" list: each project card has a 10px color square, name (17px Newsreader), progress dots (one per task; filled when done, outlined otherwise, in project color), "N left" count. Tapping a header expands its task list (checkable rows with due labels). One shelf open at a time. Dashed "+ new shelf" row at the bottom.

### 3. Week — inside 4a
- 7-day selector strip (FRI 4 → THU 10): each cell shows weekday + date, small dot when the day has tasks; selected cell inverts to dark. Below, the selected day's tasks as rows (project color square, task text, ↻ if recurring, time/when label). Empty state: "Nothing scheduled — a day for the journal."

### 4. Task detail (bottom sheet) — inside 4a
- Opens on tapping a task's text. Scrim `rgba(46,38,32,.35)` + blur(2px); sheet slides from bottom.
- Contains: grabber, title (22px Newsreader), project + due chips, ↻ if recurring; Priority segmented control (low/medium/high, fills with priority color); Steps checklist (subtasks, toggleable — parent list shows "N of M steps" live); footer buttons: "› Move to tomorrow" (outline) and "Done" (dark).
- "Move to tomorrow" dims the row in Today and swaps its checkbox glyph to `›` with a "› tomorrow" chip; the same button becomes "‹ Bring back to today".

### 5. Swipe gestures — on Today task rows
- Drag a row horizontally (pointer events, `touch-action: pan-y`, clamp ±110px).
- Underlay revealed behind the row: green `#7A8C4E` with "✓ done" (swiping right), clay `#B4573E` with "tomorrow ›" (swiping left); opacity ramps to full at 70px.
- Release past +70px toggles done; past −70px toggles moved-to-tomorrow. Under threshold springs back (200ms ease). A drag >8px suppresses the row's tap actions.

### 6. Reminders (bottom sheet) — bell
- "Daily check-in" title + on/off switch (46×27 pill, knob slides, clay when on).
- Summary line, e.g. "A gentle nudge at 9:00 pm, 5 days a week." / "Reminders are off — the journal will stay quiet."
- Time: 4 segmented options (8:00 am / 12:30 pm / 6:30 pm / 9:00 pm); Days: 7 single-letter toggles (clay when active). Controls dim to 45% opacity when the switch is off. Dark "Done" button closes.

### 7. Onboarding & sign-in — badge 4b
Four steps with progress dots (active dot stretches to 18px, clay):
1. **Welcome** — pulsing ember orb (radial clay gradient, 3.5s opacity pulse), "Ember" wordmark, tagline. CTA "Begin".
2. **Sign-in** — email field + "Continue with email" (dark), divider, "Continue with Apple" / "G · Continue with Google" (outline). All routes go through Cognito.
3. **Reminder setup** — same time/day controls as the reminders sheet (shared state).
4. **Done** — clay ✓ badge, "The desk is set", the reminder summary line.

### 8. Week in review — badge 5a
- "The week, folded up" + date range eyebrow.
- Mood bar chart: 7 tappable bars, height = 10 + mood×13 px, color = mood color, selected bar gets a 2px ink outline; day labels beneath.
- Selected-day panel (highlight bg `#F1E6D2`): day name, meta ("2 tasks · page written"), italic journal excerpt.
- Three stat cards: tasks finished / pages written (5/7) / carried over (4 ›).
- Footer insight card: most-tended shelf with its color square.

## Interactions & Behavior
- All toggles/selections animate at 180–250ms ease; sheet scrims fade; ember orb pulses via keyframes (55%↔100% opacity, 3.5s).
- Enter key commits the add-task input.
- One project shelf expanded at a time (accordion).
- Checking a moved task clears its moved state and vice versa.
- Recurring tasks appear on their scheduled days in Week view.

## State Management
- `tasks[]`: { text, done, moved, priority(1–3), due, recurring, project, subtasks[{text,done}] }
- `projects[]`: { name, color, tasks[] }
- `reminder`: { on, time, dayFlags[7] } — shared between the bell sheet and onboarding step 3
- `ui`: active tab, selected week day, open shelf index, open task-detail index, swipe (index, dx), onboarding step
- Derived: progress counts, "N of M steps", due-today aggregation across projects, week-review stats

## AWS architecture notes (from the design's 1d/3d cards)
- Static app: S3 + CloudFront (Route 53 domain); Cognito for auth (email + Apple/Google federation); API Gateway (JWT-validated) → Lambda CRUD → DynamoDB.
- DynamoDB single table: Task (PK user, SK task-id; project, due, priority, subtasks, recurrence), Day note (PK user, SK date), Project (name, color, order); GSI on due date for "due today".
- EventBridge: nightly roll-over Lambda (materialize recurring tasks, migrate unfinished to today) + per-task one-shot due-date schedules → notifier Lambda → SNS push. Daily check-in reminder = one schedule per user, written when the user saves reminder settings.
- Photos (day notes): private S3 bucket, pre-signed upload/view URLs from Lambda.
- Deploy: one CDK/SAM stack; GitHub Actions builds, syncs to S3, invalidates CloudFront.

## Assets
- No image assets. Fonts from Google Fonts (Karla, Newsreader). Icons are text glyphs (✓ › ‹ ↻ 🔔 ⌕) — replace with your platform's icon set.
- `ios-frame.jsx` renders the device bezel in the prototype only; do not reproduce it.

## Files
- `Journaling App.dc.html` — full prototype (all turns; turn 4–5 are the shipped direction). Open in a browser; interactions work.
- `ios-frame.jsx` — device frame dependency for the prototype.
