# Architecture (as implemented at Phase 02)

Status words: **implemented** = code exists and is tested; **specified** = designed in `PHASE-01-GAP-ANALYSIS.md`, not built.

## Layers

| Layer (spec §15.2) | Phase 02 status | Where |
|---|---|---|
| Presentation: Student UI | Implemented (shell only) | `src/screens/`, `src/components/` |
| Presentation: 3D World | Specified (Phase 03); slot reserved inside an error boundary + Suspense | `GameShell.tsx` `scene` prop |
| Presentation: Teacher Dashboard | Specified (Phase 08); entry `#teacher` works | placeholder |
| Application: Learning Cycle Controller | Implemented (order + locks); stage completion rules come in Phases 04–07 | `learning/cycle/wordLinkLife.ts`, `app/store.ts` |
| Application: screen/boot machines | Implemented | `app/screens.ts`, `app/store.ts` |
| Domain: vocabulary, sentence tasks, mission rules, assessment, review | Specified | — |
| Infrastructure: local storage | Implemented (versioned, migrations, safe reset) | `storage/persist.ts` |
| Infrastructure: offline shell | Implemented (Workbox precache via vite-plugin-pwa) | `vite.config.ts` |

**Rule:** `learning/`, `data/`, `storage/` and `app/screens.ts` import neither React nor Three.js. They are pure and unit-tested.
The Zustand store (`app/store.ts`) only wires pure functions together and persists after each change.

## State machines implemented

### WORD–LINK–LIFE (`learning/cycle/wordLinkLife.ts`)

`encounter → notice → retrieve → build → personalise → interact → transfer → (mapCompleted)`

| Transition | Guard | Rejection code |
|---|---|---|
| `enterStage(s)` | `s` is completed or is the frontier | `STAGE_LOCKED`, `UNKNOWN_STAGE` |
| `completeStage(s, evidenceRef)` | `s` is the frontier; evidence reference non-empty; not already done | `OUT_OF_ORDER`, `MISSING_EVIDENCE`, `ALREADY_COMPLETED` |

`mapCompleted` becomes true only when Transfer completes. In Phase 02 **no UI path completes any stage**: the completion rules arrive with each stage's activity.

### Screens (`app/screens.ts`)

16 screens (spec §6.1). Each has a gate: `none` (splash, welcome, teacher), `learner`, `stage:<id>`, or `mapCompleted` (summary).
There is no URL router. On load and on `hashchange`, only `#teacher` is honoured; every other hash shows "That link cannot open a stage" and is removed from the address bar.

### Boot (`app/store.ts`)

`loading → ready`, or `loading → resetOffered` when stored data is unreadable, invalid, from a newer schema, or cannot be migrated. In the reset case the original text is copied to `sanor-word2world:state-backup` and can be downloaded before starting fresh.

## Stored data (Phase 02)

Key `sanor-word2world:state`, `schemaVersion: 1`, validated with Zod on every load:
`learner` (LearnerProfile), `session` (LearningSession), `briefingAcknowledged`, `cycle`, `rewards` (XP/stars/badges, motivation only), `settings`.
Adding fields later = bump `SCHEMA_VERSION` + add `MIGRATIONS[1]`.

## Dependencies (and why)

| Package | Why |
|---|---|
| react, react-dom 19 | UI |
| zustand 5 | small typed store; rules stay in pure modules |
| zod 4 | runtime validation of stored state (and content from Phase 04) |
| @fontsource-variable/lexend, noto-sans-thai | self-hosted fonts so the app works offline; Lexend was designed for reading fluency |
| vite 8, @vitejs/plugin-react, typescript 5 (strict) | build and type checking |
| vite-plugin-pwa + workbox-window | manifest, service worker, offline shell |
| vitest, jsdom, @testing-library/* | unit and integration tests |
| @playwright/test 1.63, @axe-core/playwright | E2E and automated accessibility checks |

Three.js / React Three Fiber are **not** installed yet; they arrive in Phase 03.

## Design system

`design-system/tokens.css` holds the 8 locked brand colours plus derived, contrast-measured tokens. Visual motif: a canteen order ticket (cream paper, perforated edge) for panels, and the seven stages as stops on a route.
Accessibility settings set `data-motion`, `data-contrast`, `data-text` on `<html>`; CSS reacts to those attributes. Reduced motion follows the device unless the learner overrides it.
Layout: HUD → stage rail → stage area → mission panel (bottom sheet). In landscape phones the mission panel moves to the side.
Safe areas use `env(safe-area-inset-*)` with `viewport-fit=cover`; height uses `100dvh`.
