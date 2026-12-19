# SWW-STEP01 · Change Log

Build 0.12.0 → **0.13.0** (local working copy, branch `step01-data-integrity`; not committed, not pushed,
not deployed). Persisted schema 7 → **8**. Learner report version 1 → **2** (backward compatible).

## 1. Confirmed defects (reproduced by a failing test before the fix)

| ID | Severity | Summary | Reproduced by |
|---|---|---|---|
| S01-D01 | Critical | One device: guest's turn words credited to the learner | DATA-011/012/017 (`W09 credited true`) |
| S01-D02 | High | One device: guest's listener answers stored as the learner's responses | DATA-013/014 (13 vs 6) |
| S01-D03 | High | Report roles always from Player 1 (wrong for a remote Player 2) | DATA-021/022 (`{customer:true,vendor:false}` for p2) |
| S01-D04 | High | Learner's mission hint count included the partner's hints | DATA-039 (3 vs 1) |
| S01-D05 | High | No unaided first-attempt metric (hinted answers counted as first-correct only) | DATA-001/002 |
| S01-D06 | Medium | Transfer credited "change" from the partner's line | DATA-031, `transfer.test.ts` |
| S01-D07 | Medium | T07 "Yes, it is / No, it isn't" credited "spicy" | DATA-049 (`turnWords('T07') = ['W06']`) |
| S01-D08 | High | Immediate review written as correct for every word (fabricated) | DATA-032 |
| S01-D09 | Medium | Sentence building did not separate before-model / after-hint / after-model | DATA-008/009/010 |
| S01-D10 | Medium | Summary labels presented confirmed turns / self-report as "used it" | DATA-049 (label check) |

## 2. Corrected defects (with the evidence of the correction)

| ID | Correction | Files | Verified by |
|---|---|---|---|
| S01-D01 | Word credit only when the speaker player is the learner (Player 1 on one device; `link.me` on two) | `store.ts`, new `evidence/ownership.ts` | DATA-011/012/015/016/017 pass |
| S01-D02 | Listener answer stored as the learner's only when the learner listened | `store.ts` | DATA-013/014 pass |
| S01-D03 | Roles from `rolesDone[learnerPlayer]` | `report.ts` | DATA-021/022/040 pass |
| S01-D04 | `hints.interact` = learner's own turns; partner's → `hints.interactPartner` (not in total) | `report.ts`, `store.ts` (event keys) | DATA-039, DATA-021 pass |
| S01-D05 | New `firstRetrievalUnaided`; report `firstUnaided/firstUnaidedKnown`, per-item counts | `exposure.ts`, `schemas.ts`, `report.ts`, `dashboard.ts` | DATA-001…007, 046, 048 pass |
| S01-D06 | `pay-thank` credits no word | `transfer.ts` | DATA-031 pass |
| S01-D07 | T07 removed from `turnWords` | `turnWords.ts` | DATA-049, DATA-020 pass |
| S01-D08 | `afterImmediate` takes the real unaided first result; unknown = `null` | `scheduler.ts`, `store.ts`, `schemas.ts` | DATA-032 pass; `review.test.ts` |
| S01-D09 | Report `build.firstUnaided/beforeModel/afterHint/afterModel` | `report.ts`, `dashboard.ts` | DATA-008/009/010 pass |
| S01-D10 | Honest long labels; report note "Neither is checked speech" | `SummaryScreen.tsx`, `ReportView.tsx` | DATA-049, DATA-050 pass |

Six existing unit assertions encoded the defective behaviour and were updated **to the corrected rule**,
each with a comment naming the defect (none deleted, none loosened to "anything goes"):
`review.test.ts` (D08; plus a new case with real values), `speakingFlow.test.ts` ×2 (full report-v2 retrieval objects, still `toEqual`), `transfer.test.ts` (D06),
`transferFlow.test.ts` ×2 (D01/D07 word list, D06 W09). Three migration tests changed the expected final
schema version from 7 to 8.

## 3. Preventive improvements

* `src/evidence/ownership.ts`: one place that says who the learner is (`learnerPlayerOf`, `pairModeOf`).
* Event payloads now say who owns a hint or turn (`player`, `evidenceOwner`, `learnerPlayer`, `learnerRole`).
* Report schema: version-2 files must carry every new field (`superRefine`); a v2 file missing them is refused.
* Schema v8 migration with an `evidenceAudit` marker (see Migration doc); report `evidenceAudit`; CSV
  `evidence_origin`.
* New CSV columns appended at the end (older column positions unchanged): `report_version`,
  `retrieval_first_unaided`, `retrieval_items_first_correct`, `retrieval_items_first_unaided`,
  `sentence_first_unaided`, `sentence_before_model`, `sentence_after_hint`, `sentence_after_model`,
  `hints_mission_own`, `hints_mission_partner`, `transfer_talk_card_used`, `pair_mode`, `learner_player`,
  `evidence_origin`. Version-1 files show "unavailable".
* Learning Report page shows unaided results with denominators, own vs partner mission hints, one/two
  devices and player, talk card shown or not; "not recorded by this build" for version-1 files.
* Build version 0.13.0 so files from the corrected build can be told apart.
* 44 STEP 01 regression tests (`tests/unit/dataIntegrity.test.ts`).

## 4. Documentation corrections

* Code comments on `recordInteractionUse`, `recordTransferUse`, `TalkStep.words`, `turnWords`, `hintCounts`,
  `retrievalCounts`, `buildCounts`: say what the evidence is and is not.
* New docs: SWW-STEP01 Baseline Audit, Data Dictionary, Evidence Matrix, Migration, QA Results, Change Log,
  Readiness Report. `KNOWN-LIMITATIONS.md` and `PRIVACY-DATA-INVENTORY.md` got a short STEP 01 note.

## 5. Unresolved issues

* Live two-device play against the real Supabase backend: **NOT TESTED** (host not reachable here).
* v7 one-device `responses` may include the guest's answers; kept (no erasure), not used in reports.
* Hint counts of earlier Retrieve rounds (before a replay) and earlier review sessions are not kept in state.
* Two registered learners sharing one device (both with records) is not supported by the design.

## 6. Deferred enhancements (not done in STEP 01)

* Teacher "needs support" rule still uses first-attempt (help allowed) results; switching it to unaided
  results changes a teacher-facing decision rule and needs the owner's decision.
* Teacher Dashboard table (on screen) has no unaided column; the CSV and the report page have it.
* Report roles accumulating across a second Lunch Mission (narrow path; risk R3 in the Readiness Report).
* Per-word mission evidence for the guest partner (the guest has no learner record by design).
* Any speech recognition (explicitly out of scope).

---

# STEP 01.1 (SWW-DEV-001A)

Build stays **0.13.0** (not deployed; no released 0.13.0 exists). Schema 8 → **9** (needed for mission
history). Report version stays **2** (new field `missions` is optional, older v2/v1 files still import).

## Confirmed functional gap

| ID | Severity | Summary | Evidence |
|---|---|---|---|
| S01-G01 | High | No deliberate mission replay; a second mission (narrow two-phone path) **overwrote** the first, and report roles followed the newest mission only | code review (`pair.mission = null` at room creation/leave); recorded as risk R3 in STEP 01 |

## Corrected / implemented

| Item | Change | Files | Verified by |
|---|---|---|---|
| Owner decision 01 | Provisional support classification, central pure function + Map 01 rule; dashboard "words" flag now uses complete unaided evidence below 80% | `learning/support/supportStatus.ts`, `missions/map01-canteen/support.ts`, `report.ts` (`supportOf`), `dashboard.ts` | SWW-051…061, 073; `dashboard.test.ts` (rule updated, two new cases) |
| Owner decision 02 | Dashboard columns First Attempt / Unaided / Latest / Support Status with legend and tooltips; print list | `TeacherDashboard.tsx` | SWW-063/064/065; E2E `teacher.spec.ts` (new assertions) |
| Owner decision 03 / S01-G01 | Mission attempt history (schema v9), `replayMission`, replay button, cumulative roles and hints, report `missions`, event `mission_attempt_archived` | `learning/mission/history.ts`, `store.ts`, `schemas.ts`, `persist.ts`, `report.ts`, `InteractScreen.tsx`, `eventContract.ts` | DATA-048, SWW-066…072, 074, 075; E2E `interact.spec.ts` (replay appended) |
| CSV | 5 columns appended (`support_status`, `support_rule`, `mission_attempts`, `mission_attempts_completed`, `mission_history_coverage`); STEP 01 columns write `not attempted` / `unknown` / `not started` instead of `0/0` / `none` | `dashboard.ts` | SWW-073 |
| Report page | Support status line; mission attempt count | `ReportView.tsx` | E2E report print test |

Existing tests updated for approved changes (no deletion, no loosening): `dashboard.test.ts` (words flag →
decision 01; added v1 and unknown-history cases), `evidence.test.ts` (41 → 42 event names),
`missionFlow.test.ts` / `pairFlow.test.ts` (pair state now has `history`, `historyCoverage`),
`transferFlow.test.ts` / `speakingFlow.test.ts` / `dataIntegrity.test.ts` (final schema 8 → 9; v7 fixture
also drops v9 fields). E2E fixture learner b gained unaided fields so it still exercises the words flag.

## Deferred / unresolved after STEP 01.1

* Live Supabase and real-device verification (STEP 05 checklist prepared).
* Rubric not linked to a mission attempt (linked to learner, session and first/latest).
* Abandoning an unfinished one-device mission is not offered; repeating the whole learning cycle is not supported.
* Teacher configuration of thresholds (explicitly out of scope).

---

# STEP 01.2 (SWW-DEV-001B) — independent review corrections

Base `4bc315e`. Build stays 0.13.0 (unreleased). Schema 9 → **10**. Report version 2 (optional fields added).

| Finding | Severity | Result | Files | Tests |
|---|---|---|---|---|
| GPT-F01 history truncation / lifetime metrics | Critical | confirmed (reproduced), corrected | `history.ts`, `store.ts`, `schemas.ts`, `persist.ts`, `report.ts`, `dashboard.ts`, `ReportView.tsx` | SWW-076…083, reviewer case, v9→v10 |
| GPT-F02 item denominators | High | confirmed, corrected | `report.ts`, `consistency.ts`, `dashboard.ts` | SWW-084…087, older-file case |
| GPT-F03 legacy help metadata | Critical | helper defect confirmed; not reachable through supported data (invariant tested); corrected | `migrateV8.ts` | SWW-088…093, invariant test |
| GPT-F04 cross-field consistency | High | confirmed, corrected | `supportStatus.ts`, `consistency.ts`, `report.ts`, `TeacherDashboard.tsx`, `dashboard.ts` | SWW-094…099 |
| End to end | — | — | — | SWW-100 |

Existing tests updated (comments name STEP 01.2; nothing loosened): final schema 9 → 10 (`dataIntegrity`,
`speakingFlow`, `transferFlow`); pair state includes `historyRetired` (`missionFlow`, `pairFlow`); report items
include `attempted/unanswered/latestCorrect` (`dataIntegrity` DATA-007, `speakingFlow` ×2); v7/v8 fixtures also
remove `historyRetired` so they are true old states (`dataIntegrity` asV7, `step011` SWW-072 — stricter).
New shared helper `tests/unit/retrieveHelpers.ts`.

## STEP 01 closure (SWW-DEV-001C, GPT-F05)

* `src/report/report.ts`: new `cumulativeCount` (non-negative safe integer) for `hints.interact`,
  `hints.interactPartner`, `hints.total`, `missions.lifetime.*` counts, `missions.removedByRetention` and
  `motivation.xp`; bounded stage counts keep 999. `checkedSum` for `hints.total`.
* New `tests/unit/step01closure.test.ts` (SWW-101 … SWW-105). No existing test changed.
* No schema, migration, report-version or CSV change.
