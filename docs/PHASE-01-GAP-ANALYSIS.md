# SANOR WORD2WORLD: Pair & Speak Adventure
## Phase 01: Workspace Readiness and Gap Analysis

| | |
|---|---|
| Document status | **PROPOSED**, awaiting APPROVAL GATE 01 |
| Date | 2026-12-15 |
| Spec | `CLAUDE_MASTER_BUILD_PROMPT_SANOR_WORD2WORLD.md` (1,600 lines, read in full) |
| Scope | Map 01 School Canteen, Lunch Mission only |
| Application code written | None |

Status words used here follow spec rule 6: **implemented**, **tested**, **specified**, **proposed**, **not yet verified**. Nothing in this document is implemented or tested yet.

---

## 1. Workspace inventory (what actually exists)

### 1.1 Session workspace `/home/user`

| Item | Finding |
|---|---|
| Files before this phase | **None.** The directory was empty. |
| Git | Not a git repository. No uncommitted changes to preserve. |
| Files added in Phase 01 | `CLAUDE_MASTER_BUILD_PROMPT_SANOR_WORD2WORLD.md` (copy of the uploaded spec, as the spec's "First message" section asks) and this document. No application code. |
| Toolchain | Node 22.23.5, npm 10.9.9, Playwright 1.63.0 with Chromium preinstalled. |
| Persistence risk | This is an ephemeral cloud container. **Work here is lost when the container is reclaimed unless it is pushed somewhere.** Spec rule 4 forbids creating a repo or pushing without your approval, so this needs a decision (see §8, D2). |

### 1.2 Related SANOR projects in your GitHub account (read-only inspection)

I shallow-cloned the three public repositories into a scratch folder to read them. Nothing was modified, forked or pushed. The two private repositories (`SANOR`, `sanorproj`) were not opened.

| Repository | Last push | What it is | Relevance |
|---|---|---|---|
| `SANOR-Quest` | 2026-12-15 (PR #40) | Mature, active product "SANOR QUEST". 346 files, 10 playable 3D maps, static vanilla JS + one esbuild-bundled Three.js r187 engine, JSON content, Supabase backend with local "trial mode", PIN class login, PWA/offline, Leitner SRS, voice practice, teacher dashboard, pre/post tests, research and pilot tooling, 24 Playwright spec files + unit tests, axe-core a11y checks. In pilot round 1/2. | Same author, same learners (M.2, A1–A2), many reusable *ideas*. Different brand, different Map 01 ("My Home"), different stack, live research data. |
| `sanor-quest-world` | 2026-11-14 | Earlier static prototype (28 files, includes a zip upload). | Superseded by SANOR-Quest. |
| `sanor-english-world` | 2026-10-26 | Earlier static site with MP3 voice files and Supabase SQL. | Superseded. |

Searches for `WORD2WORLD`, `Word2Word`, `Pair & Speak` and `WORD–LINK–LIFE` across all three found **no matches**. Searches for pass-and-play, pair codes, role swap or information-gap mechanics found **none**. SANOR-Quest Map 02 (`02-school.json`) mentions "canteen" 28 times but contains none of the locked words *menu, noodle, spicy, price, change, enough*, and has no Customer/Vendor information gap.

### 1.3 Classification

**The project is new.** No WORD2WORLD code exists anywhere I can see. It is *thematically related* to SANOR QUEST (same team, learners and SANOR MODEL) but is not a partial implementation of it.

The ChatGPT share link in your message was not opened: it needs your ChatGPT login and `chatgpt.com` is outside this session's network allowlist. I treated the uploaded file as the complete spec. If that link holds anything beyond the uploaded file, please paste it.

---

## 2. Stack recommendation

### 2.1 Recommendation: new standalone project, Master Prompt stack

| Option | For | Against | Verdict |
|---|---|---|---|
| **A. New standalone project** (TS strict, React, Vite, R3F, Zustand, Zod, Vitest, Playwright, PWA) | Matches spec §15.1 exactly. Typed state machines and runtime schemas are required by §13/§15.4 and are much easier in TS + Zod. No risk to SANOR QUEST pilot data. Clean brand. | Re-implements things SANOR QUEST already has (SRS, offline sync, a11y patterns). | **Recommended** |
| B. New map inside SANOR-Quest | Reuses engine, login, dashboard, Supabase. | Conflicts with spec: vanilla JS, no TS/Zod/typed reducers, different brand ("SANOR QUEST"), different Map 01, PIN accounts vs. pseudonymous UUIDs. Adding scored content to a repo in an active data-collection window breaches spec §18 caution 4. | Not recommended |
| C. Standalone but import SANOR-Quest modules | Some reuse. | Couples two products; IIFE globals do not fit a typed ESM codebase. | Not recommended |

Spec §15.1 says to prefer the Master Prompt stack "only if it does not conflict with established project architecture". The workspace has no established architecture, and SANOR-Quest is a separate product, so there is no conflict. I would **port ideas, not code** from SANOR-Quest: the Leitner review model, offline-first sync queue, axe-core test pattern, Thai-support levels and the owner-records-audio-after-expert-approval pipeline.

### 2.2 Dependencies and why each is needed

Versions are current npm releases checked today; they will be pinned in the lockfile.

| Dependency | Version | Why | Size note |
|---|---|---|---|
| react, react-dom | 19.3 | UI layer (spec §15.1) | ~45 KB gz |
| vite | 8.4 | Dev server and build | dev only |
| typescript (strict) | latest 5.x | Type checking is an acceptance criterion | dev only |
| three | 0.187 | 3D rendering | ~150 KB gz (tree-shaken) |
| @react-three/fiber | 9.8 | Declarative scene that maps cleanly onto the asset manifest | ~40 KB gz |
| @react-three/drei | 10.7 | **Only** for `Html` labels, `Bvh` raycast speed-up and maybe `useGLTF` + Draco/Meshopt loaders later. I'll write camera clamping myself rather than pull in more. | import per-module |
| zustand | 5.1 | Small typed store; reducers stay as pure functions outside it | ~1 KB |
| zod | 4.6 | Runtime validation of content, stored state and events (§13) | ~15 KB gz |
| vitest | 5.1 | Unit/integration tests | dev only |
| @playwright/test | 1.63 | E2E (matches the preinstalled browser) | dev only |
| @axe-core/playwright | latest | Automated accessibility checks | dev only |
| vite-plugin-pwa (Workbox) | latest | Offline shell and precache (§15.5) | build only |
| @fontsource/noto-sans-thai + a Latin face | latest | Self-hosted fonts so the app works offline (no Google Fonts call) | ~100–200 KB |
| qrcode (small) | Phase 09 only | QR for real-time join. Not needed for pass-and-play. | deferred |

No router library: the app uses a typed screen state machine, which also prevents "unlock by URL" (§15.4). No CSS framework: a single design-token stylesheet plus CSS Modules.

Estimated initial download with procedural placeholder 3D: **about 0.6–1.0 MB gzipped**, well under the 15 MB budget. *Estimate only, to be measured in Phase 03.*

---

## 3. Gap table

Every row is currently **Not started**, because the workspace is empty. "Current evidence" notes reusable precedent from SANOR-Quest where it exists. Risk is H/M/L for delivery or validity risk.

### 3.1 Learning

| # | Requirement (spec ref) | Current evidence | Status | Risk | Recommended action (phase) | Acceptance test |
|---|---|---|---|---|---|---|
| L1 | 10 locked words with Thai meaning, audio, example, referent (§4.2) | None. SQ has a `words.json` pattern. | Not started | L | `content/map01.ts` validated by Zod at build and boot (P04) | Unit: schema passes; exactly W01–W10; each has th, example, audio key, sceneObjectId |
| L2 | Encounter: ≥3 clues + story acknowledged; no mastery for finding (§3.4 S1) | None | Not started | M | Clue taps from 3D/accessible list feed cycle reducer (P04) | Unit: stage stays locked at 2 clues; E2E: 3 clues + ack unlocks Notice |
| L3 | Notice: exposure = card open + (audio played OR dwell ≥ N s) for all 10; not on page load (§3.4 S2) | None | Not started | M | Exposure rule in domain layer; dwell timer paused when hidden (P04) | Unit: open-and-close <N s without audio ≠ exposed; reload does not create exposure |
| L4 | Retrieval: 5 task types, answer hidden until commit, first vs latest stored, shuffled, productive recall (§3.4 S3, §10.1) | SQ `mission.js` has choice/listen/order | Not started | M | Retrieval item reducer + item bank incl. typed recall (P05) | Unit: first attempt immutable after retry; DOM test: correct option not marked before submit; order ≠ teaching order |
| L5 | Build: ≥3 correct sentences from 6 patterns (ordering, gap fill, frame choice; request, price, availability) (§3.4 S4) | SQ `writing.js` | Not started | L | Sentence-task reducer, token bank (P05) | Unit: 3 correct required; E2E: build "Do you have noodles?" |
| L6 | Personalise: 6 choices, escaped free text, mission card (§3.4 S5) | None | Not started | M (XSS) | React text rendering only, no `dangerouslySetInnerHTML`; length/charset validation (P06) | Unit: `<script>` name renders as text; card language changes with choices |
| L7 | Genuine information gap, both initiate and respond, sold-out problem, both roles + swap, no full script (§3.4 S6, §4.5–4.7) | None anywhere | Not started | **H** (core mechanic, hardest to get right on one device) | See §5.3 design (P06) | Unit: Customer payload has no stock data; Vendor payload has no preference; mission fails with one role; E2E scenarios 4–6 |
| L8 | Transaction validation from data (§4.4, §4.7) | None | Not started | M | Pure `validateTransaction(menu, order, payment)` (P06) | Unit: chicken+water=30, change 20; spicy curry fails constraint; noodle soup fails stock; over-budget fails |
| L9 | Transfer: ≥2 changed details, 5 partner types + classroom alternative (§3.4 S7, §2.2) | None | Not started | M | Diff of transfer plan vs mission (P07) | Unit: 1 change rejected, 2 accepted; classroom route completes without penalty |
| L10 | Can-do reflection stored separately (§3.2, §11) | SQ has reflections table | Not started | L | `Reflection` entity (P07) | Integration: survives reload; not counted in XP or rubric |
| L11 | Hint ladder L0–L3, recorded separately from correctness (§5) | SQ `coach.js` (adaptive, different) | Not started | M | Hint reducer: L0→1→2→3 only, never skip (P06, reused in P05) | Unit: cannot jump to L3; correct-after-L3 flagged `aided` |
| L12 | Spaced review: immediate, end-of-lesson, +1, +3, +7 days; in-app queue (§10.2) | SQ Leitner `srs.js` | Not started | L | Pure scheduler with injectable clock (P07) | Unit with fake clock; E2E 12 returning learner sees queue |
| L13 | Multi-dimension mastery, no single "mastered" flag (§10.3) | None | Not started | L | `VocabularyProgress` with 7 dimensions (P04–P07) | Unit: one correct tap sets only `meaningRecognised` |
| L14 | Differentiation: Support / Core / Challenge (§16) | SQ 3 Thai-support levels | Not started | M | Level drives default hint level, frame visibility, extra stock-change event (P06) | Unit: Challenge hides frame and triggers second stock change |

### 3.2 3D and UX

| # | Requirement | Current evidence | Status | Risk | Recommended action | Acceptance test |
|---|---|---|---|---|---|---|
| U1 | 16 required screens (§6.1) | None | Not started | M | Screen state machine (P02), filled in per phase | E2E: each screen reachable only in valid state |
| U2 | HUD: brand, stage, objective, XP/stars, menu, audio, a11y, prompt (§6.2) | None | Not started | L | Typed HUD bound to store (P02) | Component test: values come from state |
| U3 | Skippable, replayable 5-step tutorial (§6.3) | None | Not started | L | P03 | E2E: skip, then replay from menu |
| U4 | Open-air Thai canteen with all §7.1 elements, procedural placeholders, asset manifest (§7.1, §7.3) | SQ `props.js` primitives (idea only) | Not started | M | Procedural meshes keyed by stable asset IDs (P03) | Unit: manifest covers all 10 word objects + vendor + 2 students; fallback on GLB failure |
| U5 | Guided orbit camera, clamped, touch, Reset Camera (§7.4) | None | Not started | M | Custom clamped orbit with pointer events (P03) | E2E (touch emulation): drag rotates within clamp; Reset restores |
| U6 | Generous hit areas, marker overlap handling (§6.4) | None | Not started | M | Invisible enlarged colliders; screen-space marker de-overlap with priority + nearby list (P03) | Unit: de-overlap algorithm; E2E: tap within 24 px of object selects it |
| U7 | Accessible nearby-object list replaces 3D (§16) | SQ 2D fallback pages | Not started | L | Same event as 3D tap (P03) | E2E scenario 8 completes Encounter without canvas |
| U8 | No blank screen: loading progress, WebGL failure fallback (§21) | None | Not started | M | Error boundary + WebGL detection → list mode (P02/P03) | E2E with WebGL disabled shows list, no console errors |
| U9 | Safe areas, 44×44 targets, no hover, portrait first, no horizontal overflow at 320 px (§2.3) | SQ passes axe | Not started | M | `env(safe-area-inset-*)`, `100dvh` (P02) | Playwright: iPhone SE + iPhone 15 + Pixel 7 emulation; scrollWidth ≤ viewport; target size check |
| U10 | Performance: ≥30 FPS mid-range, <15 MB, pause when hidden, reduced motion (§7.2) | None | Not started | **H** (no real phone in this container) | `frameloop="demand"`, DPR cap 1.5, ≤1 shadow light, pause on `visibilitychange` (P03) | Measured bundle size; FPS on emulated CPU throttle; **real-device FPS marked not yet verified until you test** |

### 3.3 Pairing

| # | Requirement | Current evidence | Status | Risk | Recommended action | Acceptance test |
|---|---|---|---|---|---|---|
| P1 | `PairRoomService` interface, Local + Realtime adapters (§8.1) | None | Not started | L | Interface in P06; Realtime stub that throws "not configured" | Unit: local adapter satisfies interface contract tests |
| P2 | Local code (6 chars), private role reveal, hide-and-hand transition, nothing left in history (§8.2) | None | Not started | M | Code from `crypto.getRandomValues`; role data never in URL or history state; cleared from DOM on hide (P06) | E2E: after handoff, Role A text absent from DOM; Back button does not reveal it |
| P3 | Works fully offline (§21) | SQ offline spec | Not started | L | Service worker precache (P02), offline E2E (P06) | E2E scenario 7: `context.setOffline(true)` |
| P4 | Code/QR has no personal data; no public matchmaking (§8.4–8.5) | None | Not started | L | Code is random; no room list endpoint exists | Unit: code contains no profile fields; static check: no list API |
| P5 | Real-time two-device pairing (§8.3) | SQ uses Supabase | Not started | M | **Deferred to P09**, needs backend authorisation | P09 tests |

### 3.4 Data, evidence, assessment

| # | Requirement | Current evidence | Status | Risk | Recommended action | Acceptance test |
|---|---|---|---|---|---|---|
| D1 | 11 entities with Zod schemas, versioned storage, migrations/safe reset (§13) | None | Not started | M | `storage/` with `schemaVersion` + migration chain (P02 skeleton, grown per phase) | Unit: v1 → v2 migration; corrupt data → safe reset with export offered |
| D2 | Event contract with required fields; no free text, voice, tokens in events (§14) | None | Not started | M | Typed `EventName` union + payload schemas; recorder strips disallowed keys (P04) | Unit: event with `displayName` payload rejected |
| D3 | First vs latest attempts separate (§10.1) | SQ "first correct" metric | Not started | L | `ActivityResponse.attemptNumber` | Covered by L4 |
| D4 | Speaking evidence: teacher observation, peer check, optional recording with consent, playback, delete, never upload, max duration (§9.2) | SQ `voice.js` (record & self-assess) | Not started | M | Recording state machine with MediaRecorder; blob kept in IndexedDB only (P08) | E2E scenario 9 refuse recording, still completes; unit: no network call on save |
| D5 | 4×4 rubric (16), first/latest, ≥11 and Interaction/Task ≥2 as **spec criterion pending validation** (§9.4) | None | Not started | M | Rubric module, labelled "provisional criterion" in UI and docs (P08) | Unit: 11 with Interaction=1 → not met |
| D6 | Speaking separate from XP; report labels unassessed speaking; never "speaking passed" from button (§11, §12) | None | Not started | **H** (validity) | Report has three separate blocks: Game progress / Mission completion / Speaking assessment ("Not yet assessed") (P08) | Integration: completed mission + no rubric → report says "Speaking: not yet assessed" |
| D7 | Teacher dashboard with filters + CSV/print (§12) | SQ `teacher/` (Supabase-backed) | Not started | M | MVP: device-local + import of learner export files (see §8, D4) (P08) | E2E: import 3 learner files, filter "missing speaking evidence", export CSV |
| D8 | Printable single-page report (§20.3 #11) | SQ printable report | Not started | L | Print stylesheet (P08) | E2E: `page.pdf()` is 1 page A4 |
| D9 | Progress survives reload (§21) | SQ localStorage | Not started | L | Persist after each reducer commit; IndexedDB for audio blobs only | E2E: reload mid-Retrieve resumes same item set |
| D10 | Privacy/data inventory (§17) | SQ `privacy/` (PDPA) | Not started | L | `docs/PRIVACY-DATA-INVENTORY.md` (P08) | Every stored field listed with purpose, location, retention, deletion |

### 3.5 Quality and documentation

| # | Requirement | Status | Recommended action |
|---|---|---|---|
| Q1 | `tsc --noEmit` passes, tests pass, no console errors, no broken assets, no secrets | Not started | CI-equivalent `npm run verify` script from P02; console-error watcher in every E2E |
| Q2 | 18 deliverables marked COMPLETE/PARTIAL/SPECIFIED/NOT STARTED | Not started | Tracked in `docs/DELIVERABLES.md` from P02 |
| Q3 | Device matrix with honest status (§20.4) | Not started | This container has desktop Chromium only. Phone results are emulation unless **you** test on real devices. WebKit can be tried for Safari-like checks but is not iOS Safari. |

---

## 4. Proposed folder structure

Follows spec §15.3, with additions marked `+`.

```text
sanor-word2world/
  index.html
  package.json            vite.config.ts   tsconfig.json (strict)
  playwright.config.ts    vitest.config.ts
  public/
    manifest.webmanifest  icons/  audio/map01/   (+ recorded MP3s later)
  src/
    app/                  boot machine, screen machine, App.tsx, ErrorBoundary
    components/           shared UI (BottomSheet, Button, StageRail, HUD, Dialog)
    design-system/        tokens.css (8 brand colours), typography, focus, motion
    game3d/
      scenes/             CanteenScene.tsx
      entities/           Counter, MenuBoard, Trays, Fridge, ChangeTray, Tables, VendorNPC, Students
      interactions/       hit areas, marker layout (de-overlap), selection events
      camera/             GuidedOrbit (clamped), reset
      assets/             assetManifest.ts (stable IDs → procedural | GLB + fallback)
    learning/
      cycle/              wordLinkLife.machine.ts (7 stages)
      vocabulary/         exposure rules, mastery dimensions
      retrieval/          item bank, item lifecycle reducer
      sentence-builder/   task lifecycle reducer
      personalise/      + mission-card generator
      transfer/           changed-detail validation, partner types
      hints/            + hint ladder reducer, feedback ladder messages
    missions/
      map01-canteen/      content.ts (words, patterns, menu, roles), rules.ts (validateTransaction), mission.machine.ts
    pairing/
      PairRoomService.ts  (interface)
      local/              LocalPassAndPlayAdapter.ts
      realtime/           RealtimePairAdapter.ts (stub until P09)
    assessment/           rubric.ts, speakingEvidence.ts, recording.machine.ts
    evidence/             eventContract.ts, recorder.ts, alignment.ts
    review/             + scheduler.ts (spaced review)
    rewards/            + xp.ts, stars, badge (separate from assessment)
    audio/                tts (en-GB) fallback, recorded-audio player, iOS unlock
    dashboard/            TeacherDashboard, filters, csv export, import
    report/             + LearningReport, print.css, report.machine.ts
    data/                 schemas.ts (all Zod entities), ids.ts
    storage/              versioned store, migrations, IndexedDB blobs
  tests/
    unit/  integration/  e2e/
  docs/
    PHASE-01-GAP-ANALYSIS.md  ARCHITECTURE.md  CONTENT-AUDIT.md  ALIGNMENT-MATRIX.md
    PRIVACY-DATA-INVENTORY.md  QA-RESULTS.md  DELIVERABLES.md  KNOWN-LIMITATIONS.md
  README.md
```

Rule: nothing in `learning/`, `missions/`, `assessment/`, `review/`, `rewards/` imports React or Three. Those are pure TypeScript and fully unit-testable.

---

## 5. Data contracts and mission design

### 5.1 Content contract (validated at build and at boot)

```ts
Word        { id: 'W01'..'W10', en, th, pos, example, syllables?, stress?, sceneObjectId, audioKey }
Pattern     { id: 'P01'..'P12', frame: "I'd like ___, please.", function, coreVisible: boolean }  // P01–P06 coreVisible
MenuItem    { id, name, kind: 'meal'|'drink', priceBaht, spicy, stockAtMissionStart, soldOutDuringMission }
MissionRole { id: 'customer'|'vendor', privateFacts: Fact[], goals: CommunicationFunction[] }
Map01Content{ contentVersion, words: Word[10], patterns: Pattern[12], menu: MenuItem[5], budgetBaht: 50, roles }
```

Total and change are **only** computed by `rules.ts` from `menu` data; components display the returned value. Your locked menu becomes the single source of truth.

### 5.2 Stored entities

All 11 entities from spec §13 as Zod schemas in `data/schemas.ts`, exactly as named there, plus:

- `AppState { schemaVersion, appVersion, contentVersion, learner, session, cycle, retrieval, build, mission, transfer, review, rewards }`
- `EvidenceEvent { eventId, eventName, timestamp, sessionId, learnerId|anonymousSessionId, mapId, stage, appVersion, contentVersion, payload }`, with `eventName` a closed union of the ~40 names listed in spec §3.4.

Storage: `localStorage` key `sanor-word2world:v1:state` and `sanor-word2world:v1:events`, IndexedDB `sanor-word2world` for optional audio blobs only. Learner IDs are `crypto.randomUUID()`. `displayName`/`studentNumber` stay on the device and are excluded from event payloads and from CSV unless the teacher ticks "include names (this device only)".

### 5.3 Proposed pass-and-play mechanic (needs your approval: §8, D3)

Problem: on one phone, how do we make the information gap *genuine* and verify that English was exchanged, without ASR and without showing a script?

Proposal: **"Speak, then the listener confirms."**

1. **Private briefing.** Customer sees their card alone, then "Hide and hand to partner". Vendor sees theirs alone, then hides. Each can re-open *their own* card later with a deliberate "Peek privately" hold, which partners are asked not to watch.
2. **Shared mission board.** The board shows neither role's private facts. It shows only the current communication goal at Hint Level 0, e.g. *"Customer: ask if your first choice is available."*
3. **Speaker speaks aloud.** Optional hints L1–L3 for the speaker only.
4. **Listener confirms what they heard** by choosing from options on the board, e.g. Vendor taps *"noodle soup"* from the item list. The listener can only answer correctly if the speaker communicated. A wrong confirmation triggers the feedback ladder: "Ask your partner to say it again".
5. The Vendor answers *"Sorry, noodle soup is sold out"*. The Customer confirms by tapping "sold out". Then: alternative, spice check (Customer must confirm "not spicy" heard from Vendor), drink, total (Customer enters the total *heard*), payment, change (Customer checks the change against their own calculation).
6. Every one of the 10 functions in spec §4.7 is a turn; both players initiate at least 3 times and respond at least 3 times.
7. `validateTransaction` runs on the result; then **roles swap** and round 2 begins (with a different first choice or stock event so it is not a memorised replay). Interact passes only when both rounds are valid.

Each turn emits `speaking_turn_marked` with speaker role, function, hint level and listener-confirmation correctness. This is **interaction evidence, not a speaking score**; the report will say so.

The same turn protocol works unchanged over two devices later (P09), which is why it sits behind `PairRoomService`.

---

## 6. State machines (typed reducers; invalid transitions return an error and are unit-tested)

| Machine | States | Key guards |
|---|---|---|
| Boot | `loading → migrating → ready` / `→ resetOffered` / `→ webglUnavailable(listMode)` | Schema version check; content Zod parse |
| WORD–LINK–LIFE | `encounter → notice → retrieve → build → personalise → interact → transfer → complete` | Each `advance` requires its completion predicate; no skipping; screen requests for a locked stage are rejected |
| Retrieval item | `idle → presented → answered → feedbackShown → (retry → answered)* → closed` | First attempt frozen at first `answered`; answer key not in view model before `answered` |
| Sentence task | `idle → building → submitted → feedbackShown → (building)* → correct` | Token order checked against accepted variants |
| Hint ladder | `L0 → L1 → L2 → L3` | Monotonic, one step per request |
| Pair room | `none → created → roleARevealed → handoff → roleBRevealed → active → closed/expired` | Private payload only visible in its `*Revealed` state |
| Paired mission | `round1(turn 1..10) → round1Validated → swap → round2(turn 1..10) → round2Validated → complete` | Both validated; transaction rules |
| Recording | `idle → consentAsked → (declined) | ready → recording(timer ≤ max) → recorded → playback ⇄ recorded → saved | deleted` | Never transitions to "uploaded" in MVP |
| Report | `idle → assembling → ready → printing` | Speaking block = `notAssessed` unless a `SpeakingAssessment` exists |

---

## 7. Testing plan

| Layer | Tool | What | Target |
|---|---|---|---|
| Type | `tsc --noEmit` strict | Whole codebase | 0 errors |
| Unit | Vitest | Every item in spec §20.1 (totals/change, stock, spice, unlock rules, hints, XP, review scheduling, schemas, migration, role completion, report) + marker de-overlap | All pure modules |
| Integration | Vitest + Testing Library (jsdom) | All 10 items in spec §20.2 | |
| E2E | Playwright (Chromium; WebKit attempted; iPhone SE / iPhone 15 / Pixel 7 emulation) | All 12 journeys in spec §20.3, plus axe-core on every screen and a console-error watcher | |
| Manual | You, on real devices | §20.4 matrix | Reported as **not yet verified** until done |

Honest limits: scenario 10 (iPhone Safari audio unlock) can only be **approximated** here (WebKit + gesture-gating test). It must be confirmed on a real iPhone. Real-phone FPS likewise.

One command, `npm run verify`, will run typecheck, unit/integration and E2E, and every phase report will quote its actual output.

---

## 8. Decisions needed from you (affect architecture)

| ID | Decision | Options | My recommendation |
|---|---|---|---|
| **D1** | Where WORD2WORLD lives relative to SANOR QUEST | A standalone · B inside SANOR-Quest · C hybrid | **A standalone**, port ideas only (§2.1) |
| **D2** | How work is preserved (container is ephemeral) | (a) you authorise me to create a new **private** GitHub repo, e.g. `sanor-word2world`, and push at each approval gate · (b) push to a new branch of an existing repo · (c) no push, I attach a zip each phase for you to download | **(a)**, private, pushed only at gates you approve. Without this, work may be lost between sessions. |
| **D3** | Pass-and-play interaction mechanic | "Speak, then listener confirms" (§5.3) · alternative you prefer | **§5.3 as proposed** |
| **D4** | Teacher dashboard data source in MVP (no backend) | (a) same-device only · (b) same-device + teacher imports learner export files (JSON/QR) · (c) backend sync now | **(b)**. Central sync waits for a backend decision. |
| **D5** | Vocabulary audio for this slice | (a) Web Speech en-GB as prototype, with an audio manifest so your recorded MP3s drop in later · (b) wait for recordings | **(a)**. Note: en-GB voice availability varies by device; fallback picks any English voice and says so in the transcript. |
| D6 | Splash/brand imagery | Typographic logo + procedural 3D only · you supply logo artwork | Typographic for now (no copyrighted imagery) |
| D7 | Real-time backend (Phase 09) | Decide later | **Defer.** Not blocking. Supabase would be the natural candidate given SANOR QUEST. |

Small items I will decide myself and document unless you object: Notice dwell threshold = 5 s on the example sentence; recording max = 60 s; pair code alphabet excludes confusable characters (0/O, 1/I/L); Retrieval = 15 items (10 + 5 delayed revisits); XP values from spec §11 with "aided" responses at 50%.

---

## 9. Implementation sequence

| Phase | Gate | Output | Size |
|---|---|---|---|
| 02 | Shell & design system | Vite/TS scaffold, tokens, screen + cycle machines with locks, HUD from state, error boundary, storage + migration skeleton, PWA shell, first tests | M |
| 03 | 3D canteen | Procedural canteen, asset manifest, clamped orbit, hit areas, marker de-overlap, accessible list, WebGL fallback, measured size/FPS | L |
| 04 | Encounter & Notice | Content lock data, word cards, TTS + transcripts, exposure rules, event recorder, content audit | M |
| 05 | Retrieve & Build | Item bank, first/latest, feedback, sentence builder | M |
| 06 | Personalise & local pair mission | Mission card, PairRoomService + local adapter, §5.3 turns, hints, swap, transaction rules | L |
| 07 | Transfer & review | Partner types, changed-detail rule, reflection, review queue, mastery dimensions | M |
| 08 | Speaking evidence & dashboard | Recording machine, rubric, report, dashboard + import + CSV, privacy inventory | L |
| 09 | Real-time pairing | Only if authorised | — |
| 10 | Final QA & handover | Full verify, audits, alignment matrix, deliverables status | M |

Each phase ends with the spec §24 report format and its approval gate. No phase starts without your approval.
