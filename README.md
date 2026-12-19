# SANOR WORD2WORD: Pair & Speak Adventure

**From Words to the Real World**

A mobile-first 3D English-learning game for Thai Grade 8 learners (CEFR A1–A2).
This repository contains the **Map 01: School Canteen — Lunch Mission** vertical slice.

> Learn the word → Build the sentence → Complete the mission → Speak in real life
> เรียนรู้คำศัพท์ → สร้างประโยค → ทำภารกิจ → นำไปพูดในชีวิตจริง

The authoritative specification is [`CLAUDE_MASTER_BUILD_PROMPT_SANOR_WORD2WORLD.md`](CLAUDE_MASTER_BUILD_PROMPT_SANOR_WORD2WORLD.md).

## Current status: build 0.12.0, Map 01 vertical slice accepted (Phase 10); landscape-only play; owner's brand artwork

Learner screens are played **sideways (landscape)**: on a phone held upright the game asks the learner to turn it There is no portrait escape (owner's decision; WCAG 1.3.4 is not met, see `docs/KNOWN-LIMITATIONS.md` B12). The Teacher Dashboard works either way.

The game is named **SANOR WORD2WORD** (owner's decision in 0.12.0, replacing the specification's WORD2WORLD; see `docs/DECISIONS.md`). Internal storage keys keep the old `sanor-word2world` prefix so saved progress is not lost. The owner's master artwork is in `design/brand/`.

**Live site:** https://khunphibun1234-design.github.io/sanor-word2word/ (GitHub Pages, one-phone and two-phone play).
Final QA documents: [`docs/QA-RESULTS.md`](docs/QA-RESULTS.md) (all test runs and the device matrix), [`docs/KNOWN-LIMITATIONS.md`](docs/KNOWN-LIMITATIONS.md), [`docs/ALIGNMENT-MATRIX.md`](docs/ALIGNMENT-MATRIX.md), [`docs/CONTENT-AUDIT.md`](docs/CONTENT-AUDIT.md), [`docs/DELIVERABLES.md`](docs/DELIVERABLES.md).

| Works now | Not built yet |
|---|---|
| Splash, learner card (pseudonymous ID), mission briefing, in-game shell, 7-stage WORD–LINK–LIFE rail with locks, accessibility settings, offline install, safe reset. Explorable 3D canteen with Object list and no-WebGL list mode. **Stage 1 Encounter** (clue cards, meaning predictions) and **Stage 2 Notice** (ten word cards with Thai meaning, syllables, example, en-GB audio with slow replay and transcripts). **Stage 3 Retrieve** (15 practice items in six types, answer before feedback, hints and retries recorded) and **Stage 4 Build** (word order, missing word and pattern choice with the six core patterns). **Stage 5 Personalise** (the learner's own private Customer card) and **Stage 6 Interact**: local pass-and-play Lunch Mission on one device with a private pair code, hide-and-handoff, private Customer and Vendor cards, the sold-out problem, spice check, total, payment and change, four hint levels, and a role swap. **Stage 7 Transfer**: choose a trusted partner type or the classroom activity, change at least two details, a talk card, partner-confirmed evidence and a six-statement Can-do reflection. **Learning Summary** with seven word-learning dimensions and a **spaced review** queue (end of lesson, next day, day 3, day 7). **Speaking evidence** after the mission: teacher observation, a partner checklist, or an optional on-device recording (switched on per device by the teacher, then the learner's own Yes, max 60 s, never uploaded, delete or redo). **Learning Report** (print / save as PDF, or a file for the teacher). **Teacher Dashboard** at `#teacher` (local PIN; import learner files; filters; 16-point speaking rubric with first and latest attempts; notes; CSV; print). Speaking is shown as "not assessed" until a teacher scores it. Local evidence log for every learning event. **Two phones** (Phase 09, only in a build configured with the backend): private code or QR link, each phone sees only its own role, the server checks every step, reconnection, rooms expire. | Recorded audio files, Support/Core/Challenge levels, real-device test results (see `docs/KNOWN-LIMITATIONS.md`) |

Screens whose content belongs to a later phase show a labelled "Not built yet · Phase NN" panel. They do not pretend to work.
See [`docs/DELIVERABLES.md`](docs/DELIVERABLES.md) for the status of every deliverable.

## Requirements

- Node.js 20 or newer (developed on 22)
- For end-to-end tests: Playwright's Chromium (`npx playwright install chromium` if it is not already installed)

## Commands

```bash
npm install          # install dependencies
npm run dev          # development server at http://localhost:5173 (no service worker)
npm run build        # type check + production build into dist/
npm run preview      # serve dist/ at http://localhost:4173 (service worker active)
npm run typecheck    # TypeScript strict mode, no emit
npm test             # unit + integration tests (Vitest, jsdom)
npm run e2e          # end-to-end tests (Playwright) against the production build; run `npm run build` first
npm run verify       # all of the above in order
npm run icons        # build web-sized logos, splash art and app icons from design/brand/
npm run build:edge   # bundle the `pair` Edge Function into supabase/functions/pair/dist/index.js
npm run e2e:pair     # two-browser pairing E2E against a local test server (builds into dist-pairtest/)
```

### Two-phone backend (optional)

Without configuration the app offers one-phone play only, and the build contains no backend code.
To enable two phones, create `.env.local` (git-ignored) with the project's **public** values from the Supabase Dashboard (Project Settings → API):

```bash
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Never put a secret or service-role key in the app or in git: the Edge Function reads its keys from its own Supabase environment.
Database: apply `supabase/migrations/*.sql`. Function: `npm run build:edge`, then deploy `supabase/functions/pair/dist/index.js` as function `pair` with JWT verification on. Enable anonymous sign-ins in Supabase Auth.

### Web deployment (GitHub Pages)

`.github/workflows/deploy-pages.yml` builds and publishes on every push to `main` (unit tests must pass) at `https://<owner>.github.io/<repository>/`.
One-time setup: Settings → Pages → Build and deployment → Source: **GitHub Actions** (a private repository needs a paid GitHub plan).

### Web deployment (Vercel, optional)

`vercel.json` sets the Vite build (`npm ci`, `npm run build`, output `dist`), serves `index.html` for any other path
(the app routes by `#hash`), caches hashed `assets/` for a year and always revalidates `sw.js`, `index.html` and the
web manifest so a new version reaches players. The base path is `/` (leave `BASE_PATH` unset).

One-time setup: vercel.com → Add New → Project → import this repository. For two-phone play add the environment
variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (publishable key only — never a service-role or
secret key). Without them the game runs in one-phone mode. `main` becomes the production site; every pull request gets
a preview link. Learner progress is stored per domain, so progress on GitHub Pages does not appear on the Vercel domain
(use the in-game export/import).

## Project layout

```text
src/
  app/            boot + screen state machine (screens.ts), store wiring (store.ts), App.tsx
  components/     HUD, StageRail, MissionSheet, Dialog, menus, error boundaries, icons
  design-system/  tokens.css (brand palette, type, spacing, motion), global.css
  learning/       WORD–LINK–LIFE machine; Encounter, Notice, Retrieve, Build, Personalise and mission rules (pure TypeScript)
  pair/           PairRoomService interface, local pass-and-play adapter, real-time stub
  data/           brand/naming lock, Zod schemas for stored state
  missions/       map01-canteen: locked words, patterns, menu and budget; practice set; mission turn protocol
  evidence/       event contract (spec §14) and the local evidence log
  audio/          recorded clip → en-GB speech → transcript fallback
  rewards/        XP values (motivation only)
  assessment/     speaking evidence, recorder state machine, 16-point rubric (pure)
  report/         learner report (schema, build, file import) and download helper
  teacher/        Teacher Dashboard logic (roster, filters, CSV, PIN) and its store
  storage/        versioned local persistence, migrations, safe reset
  screens/        Splash, Welcome, Briefing, GameShell, practice/ (Retrieve, Build), interact/ (Personalise, Pair Mission), placeholders, reset screen
  game3d/         3D canteen: manifest, camera maths, marker layout, scene events (pure),
                  entities + scene (Three.js / React Three Fiber, lazy-loaded), object list
tests/
  unit/           pure logic (cycle, navigation locks, persistence, schemas, camera, markers)
  integration/    React + store (jsdom)
  e2e/            Playwright: journeys, locks, responsive, accessibility, offline, 3D scene, no-WebGL
  e2e-pair/       Playwright: two browser contexts as two phones (local test server)
docs/             gap analysis, architecture, decisions, QA results, deliverables,
                  content audit, alignment matrix
```

## Privacy in this phase

Only an optional nickname (max 30 characters, kept on this device) and a language level are asked for.
The learner gets a random pseudonymous ID. Nothing is sent to any server, except the two-phone room data when learners choose two phones. "Erase my data on this device" is in the pause menu.
Learning events (spec §14) are stored only on this device. Their payloads hold ids, codes, numbers and true/false values only: no name, no free text, no audio (enforced by the event schema and tested).
Typed practice answers are kept only as a single normalised English word, or `other`.
The optional card name and food note (Personalise) stay in local state only; events record only whether they were given.
Pairing is a private 6-character code (or a QR link, on two phones) between two people who are together: no matchmaking, no room list, no public profiles, no chat, no location. The secret room token is never stored (only its hash). On two phones only ids and numbers go to the server (Singapore); card name and note stay on the phone; rooms are deleted within 24 h.
Speaking recordings are optional, need an explicit Yes, stay on this device (IndexedDB) and are never uploaded; refusing or withdrawing consent deletes them. The report file for the teacher has no free text and no audio; the nickname is included only if the learner ticks it.
Teacher data (PIN hash, imported reports, scores, notes) is kept separately on the teacher's device and has its own erase button.
Every stored field, its purpose, retention and deletion: [`docs/PRIVACY-DATA-INVENTORY.md`](docs/PRIVACY-DATA-INVENTORY.md).
