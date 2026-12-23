# Lean

A personal fitness web app for planning workouts, logging meals and tracking recovery, with an AI coach that asks before it changes anything.

**[Open the live app](https://lean-personal-app.pages.dev)**. You can try it as a guest without an account. Entries are saved in your browser.

![Lean home screen on desktop, showing today's workout, the day's plan and a daily check-in](docs/screenshots/home-desktop.png)

## What it does

- **Workouts:** builds sessions around your goal, schedule and home or gym equipment, and suggests progression from the sets you log.
- **Weekly plan:** combines strength, running, swimming, padel and other activities, and counts a session even if you do it on a different day.
- **Mobility:** guides you through timed stretching sessions for posture, hips, shoulders or the full body.
- **Food:** logs meals and macros by search, barcode or photo, and builds meal plans and shopping lists around your targets.
- **Body:** tracks weight, waist, sleep, soreness and estimated muscle recovery.
- **Coach:** answers questions and suggests changes by text or voice. You review each change before it is saved.

| Weekly plan | Mobility | Meal plan | Coach review |
|---|---|---|---|
| <img src="docs/screenshots/week.png" width="200" alt="Weekly plan with strength, swimming and running sessions"> | <img src="docs/screenshots/mobility.png" width="200" alt="Guided mobility routines with a choice of session length"> | <img src="docs/screenshots/meal-plan.png" width="200" alt="Remaining calories and macros above the meal plan"> | <img src="docs/screenshots/coach-review.png" width="200" alt="A proposed running log waiting for approval"> |

The screenshots use sample data.

## How it is built

- **App:** React, TypeScript and Vite, installable as a PWA
- **Storage:** IndexedDB through Dexie, so logging works offline
- **Accounts and sync:** Supabase, optional
- **AI:** a Supabase Edge Function that keeps provider keys on the server
- **Tests:** Vitest

The web app is in `apps/web`. Workout, food, recovery, data and AI logic is in `packages`.

## Run it locally

You need Node.js 22.16 or later.

```sh
npm ci --legacy-peer-deps
npm run dev
```

Run the linter, type check, tests and build with:

```sh
npm run ci
```

Guest mode needs no setup. To use your own Supabase project, copy `.env.example` to `.env.local` and add its URL and publishable key. You also need to apply the files in `supabase/migrations`, deploy the `lean-ai` function and set its server secrets. Never put provider or service-role keys in a `VITE_` variable, because those are visible in the browser.

## Good to know

- Cloud sync, online AI and photo recognition need an approved account and depend on free provider limits. Signing up does not grant access automatically.
- Camera and voice support varies by browser.
- Calories, recovery and photo portions are estimates. Lean is not medical advice.
- Some early commits were reconstructed from local work, so their dates may not match when the work was done.
