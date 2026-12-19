# SWW-STEP01 · Baseline Audit

SWW-DEV-001 · STEP 01 of 10: Data Integrity & Learning Evidence. Scope: Map 01 School Canteen, as it exists.

## 1. Repository baseline (recorded before any STEP 01 change)

| Item | Value |
|---|---|
| Repository | khunphibun1234-design/sanor-word2word (local clone `sanor-word2world`) |
| Branch at start | `main` |
| HEAD at start | `1cb4434` (build 0.12.0, merged and deployed earlier) |
| Uncommitted changes at start | none (clean working tree) |
| Work branch (local only, never pushed) | `step01-data-integrity`, created from `1cb4434` |
| App version / content version | 0.12.0 / map01-c0.3 |
| Persisted schema version | 7 |
| Learner report version | 1 |
| Stack | Vite 8, React 19, TypeScript (strict), Zustand, Zod 4, vite-plugin-pwa, Vitest + jsdom, Playwright + axe |
| Storage | `localStorage` prefix `sanor-word2world` (not renamed), IndexedDB for audio |
| Remote pairing | Supabase Edge Function + Realtime (Phase 09). Host not reachable from this machine. |

### Baseline checks (before changes)

| Check | Command | Result |
|---|---|---|
| Type check | `npm run typecheck` | exit 0 |
| Unit + integration | `npm test` | 30 files, 265 passed, 0 failed |
| Production build | `npm run build` | exit 0 |
| Full E2E | `npm run e2e -- --reporter=line` | 461 passed, 49 skipped, 0 failed (6.7 min) |
| Two-device E2E (local test server) | `npm run e2e:pair` | 4 passed |
| Lint | `npm run lint` | no such script in this project (not a regression) |

## 2. Evidence flow (as found)

```
Learner action → store action (src/app/store.ts)
   → pure reducer (src/learning/**)            → AppState (persisted, schema v7)
   → evidence event (src/evidence/recorder)     → local event log (short codes only)
AppState → buildReport() (src/report/report.ts) → Learning Report page / JSON export
JSON export → Teacher Dashboard import (src/teacher/dashboard.ts) → roster, CSV, print
```

| Stage | Where evidence is written | What is stored |
|---|---|---|
| 1 Encounter / 2 Notice | `encounter.ts`, `exposure.ts` | clues viewed, predictions, word cards opened, audio played |
| 3 Retrieve | `retrieval.ts`, store `retrievalAnswer` | per item: attempts (value, correct, hintLevel, afterModel, time); per word: first / latest result, mastery dimensions |
| 4 Build | `builder.ts`, store `buildSubmit` | per task pass: attempts with hintLevel and afterModel; sentence use per word |
| 5 Personalise | `personalise.ts` | card choices (ids only) |
| 6 Interact (local) | `mission.ts`, store `missionHint/Spoken/Confirm/Reveal` | turns (speaker role, hint level, attempts, revealed), rolesDone per player, responses, interaction word use |
| 6 Interact (remote) | store `applyView` / `remoteEvidence` | same, diffed from versioned server views |
| 7 Transfer | `transfer.ts`, store `transferEvidence` | partner type, changed details, functions done, talk card shown, transfer word use |
| Review | `scheduler.ts`, store review actions | per word: step, due day, reviews (step, at, correct); retained after delay |
| Speaking | `speakingEvidence.ts`; teacher rubric in teacher store | evidence modes, recording reference (on device), peer checks; rubric only on the teacher device |

## 3. Who owns a piece of evidence (as found)

* **Roles** (Customer/Vendor) swap between rounds; **players** (p1/p2) do not.
* On **one device** the registered learner creates the room and is **Player 1**. Player 2 is a guest
  with a random id and no learner record.
* On **two devices** each device's learner is `pair.link.me` (p1 or p2).
* Defects found: several places treated "whatever happened on this device" or "p1" as the learner.
  See §4.

## 4. Confirmed defects (reproduced by failing tests before any fix)

Before the fixes the new regression suite `tests/unit/dataIntegrity.test.ts` had **22 failing and 8 passing**
tests. Failure messages that confirmed each defect are quoted in the QA results.

| ID | Severity | File · function | Defect |
|---|---|---|---|
| S01-D01 | Critical | `store.ts` · `missionConfirm` (local) | Target words of the **guest's** turns were credited to the learner (`interactionUseObserved`). |
| S01-D02 | High | `store.ts` · `missionConfirm` (local) | Every listener answer, including the **guest's**, was stored as the learner's `ActivityResponse` (13 stored vs 6 expected in one round). |
| S01-D03 | High | `report.ts` · `buildReport` | Roles were read from `rolesDone.p1` for every learner; a remote **Player 2** got Player 1's roles. |
| S01-D04 | High | `report.ts` · `hintCounts` | Mission hints summed **both players'** hints into the learner's count (3 vs 1). |
| S01-D05 | High | `report.ts`, `exposure.ts` | No unaided first-attempt metric: `firstCorrect` included answers given after a hint. |
| S01-D06 | Medium | `transfer.ts` · `talkCard` | `pay-thank` credited "change" (W09), which appears only in the **partner's** line. |
| S01-D07 | Medium | `turnWords.ts` · `turnWords` | Turn T07 ("Yes, it is / No, it isn't") credited "spicy" (W06), which the learner does not say. |
| S01-D08 | High | `scheduler.ts` · `afterImmediate` | The immediate review was written as `correct: true` for **every** word, whatever the learner answered (fabricated value). |
| S01-D09 | Medium | `report.ts` · `buildCounts` | Sentence building did not separate before-model, after-hint and after-model completion. |
| S01-D10 | Medium | `SummaryScreen.tsx` · `DIM_LABEL` | "Used it in the Lunch Mission / Transfer talk" read as checked spoken production; the evidence is a partner-confirmed turn or a self-report. |

## 5. Verified correct (no change needed)

| Rule | Evidence |
|---|---|
| Remote: a reconnection or repeated view does not repeat events, responses or XP | DATA-023/024 passed before the fixes (version de-duplication in `applyView`) |
| Unassessed speaking shows "Speaking not assessed", never 0/16; CSV leaves rubric cells empty | `dashboard.test.ts`, DATA-025/045 |
| Retention after delay requires an unaided answer on a delayed step | DATA-033/034/035 passed before the fixes |
| Retrieve mastery dimensions require an unaided first attempt | `retrieval.test.ts`, store `unaidedFirst` |
| Sentence use is not credited for an after-model attempt | `buildSubmit` (`correct && !afterModel`) |
| Transfer "changed details" compares with the Map 01 situation sets | reviewed; reasonable reference, unchanged |
| A local role result for Player 1 | DATA-040 passed before the fixes |

## 6. Not reachable from this machine

* Live Supabase backend (`*.supabase.co` refused by the network policy; the owner declined to allow it).
  Live two-device play is therefore **NOT TESTED** in STEP 01. The in-memory realtime adapter and the
  local pair test server (same room rules) were used instead.

## 7. STEP 01.1 baseline (verified 2026-12-19 before any STEP 01.1 change)

| Item | Reported in the STEP 01 handover | Verified in the working copy |
|---|---|---|
| Branch | `step01-data-integrity` | `step01-data-integrity` |
| Base / HEAD commit | `1cb4434` | HEAD `1cb4434` (no commit made since) |
| App version | 0.13.0 | `APP_VERSION = '0.13.0'`, package.json 0.13.0 |
| Schema version | 8 | `SCHEMA_VERSION = 8` |
| Report version | 2 | `REPORT_VERSION = 2` |
| Uncommitted changes | yes | 20 modified + 10 new files |
| Unit tests | 310 passed | re-run: 310 passed |
| Push / merge / deploy | none | none (no commit exists to push) |

A snapshot of the STEP 01 change set was saved before work began (used to build the review patch).
The replay architecture found at this point is described in `SWW-STEP01-REPLAY-VALIDATION.md` §1.
