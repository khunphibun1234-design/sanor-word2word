# Architecture (as implemented at build 0.10.0, Phase 10)

The layer table below was written at Phase 08 and is still accurate; Phase 09 (two-phone pairing) and the web deployment are described in their own sections at the end. Phase 10 changed no architecture (QA, content fixes and tap-target sizes only).

Status words: **implemented** = code exists and is tested; **specified** = designed in `PHASE-01-GAP-ANALYSIS.md`, not built.

## Layers

| Layer (spec §15.2) | Status (Phase 08) | Where |
|---|---|---|
| Presentation: Student UI | Implemented: shell, Encounter clue cards, Notice word cards | `src/screens/`, `src/components/` |
| Presentation: 3D World | Implemented; object selection opens Encounter clues | `src/game3d/` |
| Presentation: Teacher Dashboard | Implemented (lazy-loaded chunk; local PIN; same device + imported learner files, D4) | `screens/teacher/TeacherDashboard.tsx`, `teacher/teacherStore.ts` |
| Application: Learning Cycle Controller | Implemented (order + locks); completion rules for Encounter and Notice; later stages in Phases 05–07 | `learning/cycle/wordLinkLife.ts`, `learning/encounter/`, `learning/vocabulary/`, `app/store.ts` |
| Application: screen/boot machines | Implemented | `app/screens.ts`, `app/store.ts` |
| Domain: content lock, vocabulary exposure | Implemented | `missions/map01-canteen/content.ts`, `learning/vocabulary/exposure.ts` |
| Domain: sentence tasks, mission rules | Implemented (Phases 05–06) | `learning/build/`, `learning/mission/`, `learning/personalise/`, `missions/map01-canteen/interaction.ts` |
| Domain: pair rooms | Implemented locally behind an interface; real-time adapter is a refusing stub | `pair/pairRoom.ts` |
| Domain: transfer, reflection, spaced review | Implemented (Phase 07) | `learning/transfer/`, `learning/review/scheduler.ts`, `missions/map01-canteen/transfer.ts` |
| Domain: speaking evidence, rubric, learner report, teacher roster | Implemented (Phase 08) | `assessment/` (rubric, speakingEvidence, recorderMachine), `report/report.ts`, `teacher/dashboard.ts` |
| Infrastructure: on-device audio store | Implemented (IndexedDB `sanor-word2world-audio`, memory fallback for tests); never uploaded | `audio/audioStore.ts` |
| Evidence: event contract + local log | Implemented | `evidence/eventContract.ts`, `evidence/recorder.ts` |
| Audio: recorded clip → en-GB speech → transcript | Implemented (no recordings yet) | `audio/audio.ts`, `audio/useAudio.ts` |
| Infrastructure: local storage | Implemented (versioned, migrations, safe reset) | `storage/persist.ts` |
| Infrastructure: offline shell | Implemented (Workbox precache via vite-plugin-pwa) | `vite.config.ts` |

**Rule:** `learning/`, `missions/`, `pair/`, `evidence/`, `rewards/`, `audio/audio.ts`, `data/`, `storage/`, `app/screens.ts` and `game3d/{assets,camera,interactions}/` import neither React nor Three.js. They are pure and unit-tested.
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

Key `sanor-word2world:state`, `schemaVersion` (now 7), validated with Zod on every load:
`learner` (LearnerProfile), `session` (LearningSession), `briefingAcknowledged`, `cycle`, `rewards` (XP/stars/badges, motivation only), `settings`.
Schema v2 (Phase 04) adds `encounter.clues` (per word: viewedAt, prediction, predictedAt) and `vocabulary` (spec §13 VocabularyProgress per word, created only when a card is opened). `MIGRATIONS[1]` upgrades v1 data from Phases 02–03 without inventing progress.
Schema v3 (Phase 05) adds `retrieve` (the stored set, per-item records with every attempt), `build` (queue, per-task records, word-bank order), `responses` (spec §13 ActivityResponse, max 600) and three mastery dimensions on VocabularyProgress. `MIGRATIONS[2]` sets them empty/false.
Schema v4 (Phase 06) adds `personalise` (choices, `cardGeneratedAt`) and `pair` (`room`: ids, visible code, token **hash**, status, expiry, wrong-code lock; `mission`: rounds with card, turn records, selection, result; `rolesDone`). `MIGRATIONS[3]` sets them empty. Field-by-field purpose and retention: `docs/PRIVACY-DATA-INVENTORY.md`.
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

## Personalise and Interact (Phase 06)

- `learning/mission/transaction.ts`: the menu as data, `total`, `change`, and `validateTransaction(needs, transaction)` → `{ ok, total, change, failures[] }` (NO_MEAL, MEAL_SOLD_OUT, MEAL_SPICY, NO_DRINK, OVER_BUDGET, PAYMENT_SHORT, CHANGE_WRONG, …). No total or change is ever stored as text.
- `learning/personalise/personalise.ts`: choices, `checkChoices` (spicy plan B with "no spicy", over budget), `cleanText` for the optional name and note, `cardFromChoices`, `DEFAULT_CUSTOMER_CARD` (§4.5).
- `learning/mission/payloads.ts`: the **only** two views of private information. `customerPayload(card)` (budget, needs, first choice, plan B, drink, steps; no prices or stock) and `vendorPayload()` (menu with prices and stock; nothing about the customer). Tested by key list.
- `missions/map01-canteen/interaction.ts`: Zod-validated turn protocol T01–T13 (function, speaker role, goal + Thai, key words, frame, neutral example, confirmation kind, listener options).
- `learning/mission/mission.ts`: pure reducer. `createMission` → `briefingNext` (customer → vendor → done) → per turn `requestHint` (≤ 3) → `markSpoken` → `confirm(value)` (wrong → back to the speaker; correct → apply to the selection and choose the next turn, with the T04 and T07 branches) or `reveal` after 3 misses → at T13 `validateTransaction` → `swapRoles` (only after a valid round, once). `bothRolesDone` decides completion. Listener options for totals and change are computed from the menu.
- `pair/pairRoom.ts`: `PairRoomService { mode, available(), createRoom(), joinRoom(room, code), closeRoom(room) }`. `LocalPassAndPlayAdapter` makes the code (rejection-sampled, 31-character alphabet), a 128-bit token kept only as a SHA-256 hash, 2 h expiry, 5 wrong codes → 30 s lock. `RealtimePairAdapter` refuses with `NOT_CONFIGURED`. The store holds one module-level service instance; swapping the adapter changes no screen.
- Store actions: `setChoice`, `generateMissionCard`, `confirmMissionCard`, `createPairRoom`, `joinPairRoom`, `briefingNext`, `missionHint`, `missionSpoken`, `missionConfirm`, `missionReveal`, `swapRoles`. Each records its event first; `afterTurn` records the round result and role completion, closes the room and completes Interact through `completeIfReady` when both players have done both roles.
- UI: `screens/interact/PersonaliseScreen.tsx`, `InteractScreen.tsx` (pair intro → code → join → briefing with hide-and-handoff → board speak/listen → round done → swap → complete), `RoleCards.tsx`. Whether a card is visible is **component state only**: never stored, unmounted when hidden, hidden on `visibilitychange`, and no history entries are pushed.

## Transfer, reflection and spaced review (Phase 07)

- Schema v5 adds `transfer` (partner type, details, plan time, sentences shown, evidence), `reflections` (max 20), `review` (`words`: step, due day, reviews; `session`; round) and `vocabulary.retainedAfterDelay`. `MIGRATIONS[4]` rebuilds review steps from the stages already completed.
- `missions/map01-canteen/transfer.ts`: Zod-validated partner types, places, foods, drinks, budgets, Can-do statements (EN + TH) and the Map 01 baseline.
- `learning/transfer/transfer.ts`: `changedDetails`, `checkPlan`, `talkCard`, `checkEvidence`, `wordsUsed`, `checkReflection`. Pure.
- `learning/review/scheduler.ts`: steps immediate → lesson-end → day-1 → day-3 → day-7; `afterImmediate`, `openLessonEnd`, `recordReview`, `dueWords`, `queue`, `nextDueDay`. Day keys are local `YYYY-MM-DD`. `retrieval.createReviewSet` builds one item per due word.
- `learning/vocabulary/exposure.ts`: `DIMENSIONS` + `dimensionsOf`, `recordInteractionUse`, `recordTransferUse`, `recordRetention`.
- Store: `transferPartner`, `transferDetail`, `transferPlan`, `transferShowSentences`, `transferEvidence`, `submitReflection`, `startReview`, `closeReview`; retrieval actions take `which: 'retrieve' | 'review'`.
- UI: `screens/transfer/TransferScreen.tsx` (partner → details → talk card → evidence → reflection → map complete), `screens/review/ReviewScreen.tsx` (queue → session → done), `screens/summary/SummaryScreen.tsx` (dimension table, Can-do answers, review plan). The map sheet shows a review banner when words are due.

## Speaking evidence, report and Teacher Dashboard (Phase 08)

- Schema v6 adds `speaking` (`recordingConsent` not-asked/granted/refused, `consentAt`, `evidence[]` max 10, `showNameToTeacher`). `MIGRATIONS[5]` sets it empty. Audio blobs are **not** in this state: they live in IndexedDB under `local:<evidenceId>`; the state holds only the reference.
- `assessment/speakingEvidence.ts` (pure): `checkEvidence`, `addEvidence` (a new recording marks the previous one deleted), `deleteEvidence`, `setConsent` (refusal deletes all recordings and returns their references so the store can remove the blobs).
- `assessment/recorderMachine.ts` (pure reducer): `explain → requesting → recording → recorded → saved`, `denied`; auto-stop at 60 s. `SpeakingScreen.tsx` connects it to `getUserMedia` + `MediaRecorder`.
- `assessment/rubric.ts`: 4 dimensions × levels 1–4 = /16; `checkScores`, `totalOf`, `meetsCriterion`.
- `report/report.ts`: `buildReport(state)` → strict Zod `LearnerReport` (numbers, ids, yes/no); `parseReportFile` (≤ 64 KB; TOO_LARGE / NOT_JSON / NOT_A_REPORT / INVALID). `ReportView.tsx` renders the same object for the learner, for one learner in the dashboard and for print.
- `teacher/dashboard.ts` (pure): roster (`upsertReport` keeps scores and notes, ignores older files, max 200), `saveAssessment` (first, then latest), `speakingStatus`, `supportReasons`, filters, CSV (BOM, CRLF, formula guard), PIN hash and lock, `loadTeacher`/`saveTeacher` under `sanor-word2world:teacher` (separate from learner data).
- Screen `speaking` (18 screens) is gated by the new gate kind `completed` (Interact done), error `STAGE_NOT_DONE`.
- XP, stage completion and the speaking score never read each other: evidence gives no XP and completes no stage; the rubric is only in the teacher store.

## Two-phone pairing (Phase 09)

```
Phone A (host)                 Supabase (Singapore)                    Phone B (guest)
signInAnonymously ──────────▶ Auth (anonymous user, no email)  ◀────── signInAnonymously
POST pair {create, ids} ────▶ Edge Function `pair` (JWT checked)
                               ├─ zod-validates the request (≤ 2 KB)
                               ├─ runs src/pair/realtime/server.ts rules
                               ├─ pair_rooms (full state; RLS on, no client access)
                               └─ pair_views (one row per player, redacted)
Realtime postgres_changes ◀── pair_views (RLS: own row only) ──────▶ Realtime postgres_changes
```

- `pair/realtime/protocol.ts`: zod schemas for requests (`create`, `join`, `join-link`, `act`, `resume`, `leave`) and actions (`ready`, `hint`, `spoken`, `confirm`, `reveal`, `swap`), the view and the error codes.
- `pair/realtime/server.ts`: pure room rules behind a `RoomRepo` interface. It creates rooms (code and token hashed), joins (own-room, full, expired, locked), checks turn ownership, applies the mission reducer, closes rooms (expired / join-timeout / idle / left / completed) and writes each player's redacted view. Optimistic concurrency: every action names the version it saw; a stale one is refused (`STALE`) with the latest view.
- `supabase/functions/pair/index.ts`: Deno wrapper. It authenticates the JWT, limits the body, implements `RoomRepo` on Postgres with the service-role key from the function's environment, and never logs bodies. `npm run build:edge` bundles it (zod and supabase-js stay `npm:` imports).
- `supabase/migrations/20261215120000_pair_rooms.sql`: tables, RLS, Realtime publication and `pair_housekeeping()` on pg_cron every 5 minutes.
- `pair/realtime/adapter.ts`: `RealtimePairAdapter` (lazy transport; any failure becomes `OFFLINE`), join-link helpers. `config.ts` picks the transport from build variables; `supabase.ts` is the real one, `httpTest.ts` the E2E one; `memory.ts` is the unit-test backend.
- Store: `pair.link` (schema v7: room id, this phone's player, status, closed reason, version, expiry, ready flags). Mission actions go to the server when a link exists. `applyView` accepts only newer versions and records evidence from the difference. Reconnection: Realtime status, `online`, `visibilitychange` and app start call `resume`.
- UI: `screens/interact/RemoteInteract.tsx` (two-phone choice, host code + QR, per-phone briefing with Ready, waiting panels while the partner speaks or chooses, connection banner, closed room) reusing `Board`, `RoundDone` and `MissionComplete` with a `me` prop. `QrCode.tsx` draws the QR as SVG squares.

## Web deployment (Phase 10)

- Static hosting on GitHub Pages at `/sanor-word2word/`. `vite.config.ts` reads `BASE_PATH` (default `/`) and uses it for asset URLs and for the PWA manifest `id`, `start_url`, `scope`, icons and the service-worker navigation fallback.
- `.github/workflows/deploy-pages.yml` runs on every push to `main`: `npm ci`, `npm test`, a production build with `BASE_PATH` and the two **public** Supabase values (URL and publishable key), copies `index.html` to `404.html`, then publishes with `actions/deploy-pages`. No secret is used by the build.
- The app has no server of its own: learning data stays on the device; only the optional two-phone room talks to the Supabase Edge Function `pair`.
