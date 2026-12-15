# SANOR WORD2WORLD: Pair & Speak Adventure

**From Words to the Real World**

A mobile-first 3D English-learning game for Thai Grade 8 learners (CEFR A1–A2).
This repository contains the **Map 01: School Canteen — Lunch Mission** vertical slice.

> Learn the word → Build the sentence → Complete the mission → Speak in real life
> เรียนรู้คำศัพท์ → สร้างประโยค → ทำภารกิจ → นำไปพูดในชีวิตจริง

The authoritative specification is [`CLAUDE_MASTER_BUILD_PROMPT_SANOR_WORD2WORLD.md`](CLAUDE_MASTER_BUILD_PROMPT_SANOR_WORD2WORLD.md).

## Current status: Phase 05 (Retrieve and Build)

| Works now | Not built yet |
|---|---|
| Splash, learner card (pseudonymous ID), mission briefing, in-game shell, 7-stage WORD–LINK–LIFE rail with locks, accessibility settings, offline install, safe reset. Explorable 3D canteen with Object list and no-WebGL list mode. **Stage 1 Encounter** (clue cards, meaning predictions) and **Stage 2 Notice** (ten word cards with Thai meaning, syllables, example, en-GB audio with slow replay and transcripts). **Stage 3 Retrieve** (15 practice items in six types, answer before feedback, hints and retries recorded) and **Stage 4 Build** (word order, missing word and pattern choice with the six core patterns). Local evidence log for every learning event. | Stages 5–7 (Phases 06–07), speaking evidence, report and teacher dashboard (Phase 08), recorded audio files |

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
npm run icons        # regenerate PNG app icons from public/icons/icon.svg
```

## Project layout

```text
src/
  app/            boot + screen state machine (screens.ts), store wiring (store.ts), App.tsx
  components/     HUD, StageRail, MissionSheet, Dialog, menus, error boundaries, icons
  design-system/  tokens.css (brand palette, type, spacing, motion), global.css
  learning/       WORD–LINK–LIFE machine, Encounter and Notice rules (pure TypeScript)
  data/           brand/naming lock, Zod schemas for stored state
  missions/       map01-canteen/content.ts: the locked words, patterns, menu and budget
  evidence/       event contract (spec §14) and the local evidence log
  audio/          recorded clip → en-GB speech → transcript fallback
  rewards/        XP values (motivation only)
  storage/        versioned local persistence, migrations, safe reset
  screens/        Splash, Welcome, Briefing, GameShell, placeholders, reset screen
  game3d/         3D canteen: manifest, camera maths, marker layout, scene events (pure),
                  entities + scene (Three.js / React Three Fiber, lazy-loaded), object list
tests/
  unit/           pure logic (cycle, navigation locks, persistence, schemas, camera, markers)
  integration/    React + store (jsdom)
  e2e/            Playwright: journeys, locks, responsive, accessibility, offline, 3D scene, no-WebGL
docs/             gap analysis, architecture, decisions, QA results, deliverables,
                  content audit, alignment matrix
```

## Privacy in this phase

Only an optional nickname (max 30 characters, kept on this device) and a language level are asked for.
The learner gets a random pseudonymous ID. Nothing is sent to any server. "Erase my data on this device" is in the pause menu.
Learning events (spec §14) are stored only on this device. Their payloads hold ids, codes, numbers and true/false values only: no name, no free text, no audio (enforced by the event schema and tested).
Typed practice answers are kept only as a single normalised English word, or `other`.
