# Architecture (as implemented at Phase 05)

Status words: **implemented** = code exists and is tested; **specified** = designed in `PHASE-01-GAP-ANALYSIS.md`, not built.

## Layers

| Layer (spec §15.2) | Status (Phase 04) | Where |
|---|---|---|
| Presentation: Student UI | Implemented: shell, Encounter clue cards, Notice word cards | `src/screens/`, `src/components/` |
| Presentation: 3D World | Implemented; object selection opens Encounter clues | `src/game3d/` |
| Presentation: Teacher Dashboard | Specified (Phase 08); entry `#teacher` works | placeholder |
| Application: Learning Cycle Controller | Implemented (order + locks); completion rules for Encounter and Notice; later stages in Phases 05–07 | `learning/cycle/wordLinkLife.ts`, `learning/encounter/`, `learning/vocabulary/`, `app/store.ts` |
| Application: screen/boot machines | Implemented | `app/screens.ts`, `app/store.ts` |
| Domain: content lock, vocabulary exposure | Implemented | `missions/map01-canteen/content.ts`, `learning/vocabulary/exposure.ts` |
| Domain: sentence tasks, mission rules, assessment, review | Specified | — |
| Evidence: event contract + local log | Implemented | `evidence/eventContract.ts`, `evidence/recorder.ts` |
| Audio: recorded clip → en-GB speech → transcript | Implemented (no recordings yet) | `audio/audio.ts`, `audio/useAudio.ts` |
| Infrastructure: local storage | Implemented (versioned, migrations, safe reset) | `storage/persist.ts` |
| Infrastructure: offline shell | Implemented (Workbox precache via vite-plugin-pwa) | `vite.config.ts` |

**Rule:** `learning/`, `missions/`, `evidence/`, `rewards/`, `audio/audio.ts`, `data/`, `storage/`, `app/screens.ts` and `game3d/{assets,camera,interactions}/` import neither React nor Three.js. They are pure and unit-tested.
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

## Stored data

Key `sanor-word2world:state`, `schemaVersion` (now 3), validated with Zod on every load:
`learner` (LearnerProfile), `session` (LearningSession), `briefingAcknowledged`, `cycle`, `rewards` (XP/stars/badges, motivation only), `settings`.
Schema v2 (Phase 04) adds `encounter.clues` (per word: viewedAt, prediction, predictedAt) and `vocabulary` (spec §13 VocabularyProgress per word, created only when a card is opened). `MIGRATIONS[1]` upgrades v1 data from Phases 02–03 without inventing progress.
Schema v3 (Phase 05) adds `retrieve` (the stored set, per-item records with every attempt), `build` (queue, per-task records, word-bank order), `responses` (spec §13 ActivityResponse, max 600) and three mastery dimensions on VocabularyProgress. `MIGRATIONS[2]` sets them empty/false.
Evidence events live under a separate key, `sanor-word2world:events` (max 3,000, oldest dropped), so a large log never blocks saving progress. "Erase my data" clears both keys.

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

| three 0.187, @react-three/fiber 9 | 3D canteen. Drei and post-processing are deliberately not used (size, and nothing in the scene needs them). |

## Design system

`design-system/tokens.css` holds the 8 locked brand colours plus derived, contrast-measured tokens. Visual motif: a canteen order ticket (cream paper, perforated edge) for panels, and the seven stages as stops on a route.
Accessibility settings set `data-motion`, `data-contrast`, `data-text` on `<html>`; CSS reacts to those attributes. Reduced motion follows the device unless the learner overrides it.
Layout: HUD → stage rail → stage area → mission panel (bottom sheet). In landscape phones the mission panel moves to the side.
Safe areas use `env(safe-area-inset-*)` with `viewport-fit=cover`; height uses `100dvh`.

## 3D School Canteen (`src/game3d/`)

| Module | Role | Tested by |
|---|---|---|
| `assets/manifest.ts` | The 11 scene objects (10 word objects W01–W10 + vendor): label, description, kind, curriculum areas, 3D anchor, marker priority, optional model file | unit |
| `camera/guidedOrbit.ts` | Pure orbit maths: azimuth ±55°, polar 48–80°, distance 4.5–14; drag/zoom; `defaultOrbitFor(aspect)` steps back on tall portrait stages so the whole counter fits | unit |
| `interactions/markerLayout.ts` | Pure screen-space marker layout: priority → vertical offsets → sideways offsets → clusters; `pinned` keeps the selected object single; 60 px kept free for tool buttons | unit (incl. 200 random crowded layouts) |
| `interactions/sceneEvents.ts` | Typed scene events (`scene_object_selected`, `scene_camera_reset`, `scene_list_opened`, `scene_webgl_unavailable`, `scene_asset_fallback`). No learner data. The Phase 04 event recorder will subscribe here. | unit |
| `webgl.ts` | WebGL detection; `?assetFail=<id>` test hook | E2E |
| `entities/*`, `scenes/CanteenScene.tsx` | Procedural low-poly canteen (shared Lambert materials, instancing, blob shadows, one canvas texture); projects anchors to screen each frame drawn | E2E (draw calls, triangles) |
| `CanteenView.tsx` (lazy chunk) | Canvas host: pointer drag, pinch, wheel, keyboard; 48 px tap radius on the canvas; DOM marker buttons with leader lines; pauses when hidden; handles WebGL context loss | E2E |
| `SceneArea.tsx`, `ObjectList.tsx` | Chooses 3D or list mode; Object list dialog (all objects or one cluster) | E2E, axe |

Rendering: `frameloop="demand"` (a frame only when the camera or size changes), `"never"` when the page is hidden; `flat` colours with no tone mapping; no shadow maps; device pixel ratio capped at 1.5.
`window.__w2wDebug` exposes read-only diagnostics for tests (events, orbit, fitted default view, stats, markers, anchors). It holds no learner data.

## Encounter and Notice flow (Phase 04)

1. Briefing "Enter the canteen" → `encounter_started` (story acknowledged).
2. Selecting a word object (3D marker, canvas tap or Object list) → clue card → `scene_clue_viewed`. The learner predicts the meaning (3 Thai options + "Not sure") → `prior_word_prediction`. After 3 predictions: `encounter_completed`, then `completeStage('encounter', <that event id>)`.
3. Notice word cards: opening → `word_card_opened`; audio that really played → `word_audio_played`; example visible ≥ 5 s with the page visible → `word_example_viewed`. When all ten are exposed: `notice_completed` → `completeStage('notice', …)`.

A stage is completed only through `completeIfReady` in the store, which records the completion event first and passes its id as the evidence reference.

## Retrieve and Build (Phase 05)

- `missions/map01-canteen/practice.ts`: Zod-validated practice content (10 cloze sentences, 6 build tasks, one per core pattern).
- `learning/random.ts`: seeded shuffle (mulberry32) so a stored set can be resumed and a new round reordered.
- `learning/retrieval/retrieval.ts`: pure reducer. `createRetrieveSet` → `startItem` → `requestHint` → `commit` (every attempt kept: value, correct, hintLevel, afterModel, responseTimeMs) → `feedbackFor` (correct / clue / model) → `next`. `presentItem` is the only view the UI gets before commitment; it has no answer field.
- `learning/build/builder.ts`: pure reducer. Queue of task keys (`B03.1`, `B03.2` for a second pass), hint ladder 1–3, `diagnose` names the problem, `nextTask` re-queues model-only tasks when fewer than 3 were built.
- Store actions record evidence first, then commit state: `retrievalAnswer` also writes an ActivityResponse, updates VocabularyProgress (`firstRetrievalCorrect`, `latestRetrievalCorrect`, `retrievalAttempts`, one mastery dimension) and XP; `retrievalNext` / `buildNext` complete the stage through `completeIfReady`.
- UI: `screens/practice/RetrievalScreen.tsx`, `SentenceBuilder.tsx`, `ChoiceGroup.tsx` (native radio inputs styled as tiles), `components/BlankSentence.tsx`. The mission panel is compact on these screens.
