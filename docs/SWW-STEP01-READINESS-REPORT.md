# SWW-STEP01 · Readiness Report

**Status after STEP 01: READY FOR OWNER REVIEW WITH LIMITATIONS**

**Status after STEP 01.1: READY FOR INDEPENDENT REVIEW WITH LIMITATIONS.**

**Status after STEP 01.2 (recommended): READY FOR FINAL INDEPENDENT REVIEW WITH LIMITATIONS** — see the end of this report.

This is a recommendation for the owner's review, not an approval. Final acceptance is the project owner's
decision. Passing software tests does not establish research validity, reliability or classroom
effectiveness.

## Summary

Ten learning-evidence defects in Map 01 were confirmed with failing tests (S01-D01…D10) and corrected
in the local working copy: guest/partner evidence credited to the learner on one device, wrong roles for a
remote Player 2, partner hints in the learner's count, no unaided first-attempt metric, words credited from
the partner's lines, a fabricated immediate-review result, no before/after-model distinction in sentence
building, and over-claiming labels. Existing learner data migrates on the device (schema v8) without
erasure; unknown values stay unknown. Report version 2 and 14 appended CSV columns carry the corrected
evidence; version-1 files still import and show "unavailable".

## Acceptance matrix

| AC | Criterion | Status | Evidence |
|---|---|---|---|
| AC-01 | Builds successfully | MET | `npm run build` exit 0 |
| AC-02 | TypeScript, no new errors | MET | `npm run typecheck` exit 0 |
| AC-03 | No learner data intentionally erased | MET | v8 migration keeps progress, rewards, responses, mission, recordings (DATA-036/041/044); storage key unchanged |
| AC-04 | Local mode does not credit guest vocabulary | MET | DATA-011/012/017 |
| AC-05 | Remote mode identifies the learner's evidence | MET (simulated) · live NOT TESTED | DATA-021/022/023/024 with the in-memory adapter; `e2e:pair` with the local test server. Live Supabase not reachable |
| AC-06 | Role swap preserves identity | MET | DATA-015/016/040 |
| AC-07 | First-attempt and unaided metrics separate and accurate | MET | DATA-001…007, 046, 048 |
| AC-08 | Assisted vs independent distinguishable | MET | `firstUnaided`, `afterHint`, own/partner hints, retention rule (DATA-002, 010, 034, 039) |
| AC-09 | Model-assisted vs independent construction | MET | `build.beforeModel/afterModel`, Retrieve `afterModel`, `transfer.talkCardUsed` (DATA-004, 008, 029/030) |
| AC-10 | Inferred vocabulary not labelled as verified speech | MET | labels, report note (DATA-049, 050); T07 and partner-line credit removed |
| AC-11 | Individual vs pair evidence distinguishable | MET | `hints.interact` vs `interactPartner`; `pair` field; responses only when the learner listened; XP labelled pair reward |
| AC-12 | Unassessed speaking not shown as zero | MET | DATA-025/026/045; CSV empty cells + "not assessed" |
| AC-13 | Teacher assessment separate from rewards | MET | DATA-027 (XP unchanged by rubric; rubric only on the teacher device) |
| AC-14 | Export/import preserve corrected evidence | MET | DATA-037/038/050 |
| AC-15 | Legacy evidence handled honestly | MET | unknown → null; `legacy-unverified`; `evidence_origin`; DATA-041/042 |
| AC-16 | No duplicates in tested reconnection/replay | MET (simulated) | DATA-023/024; DATA-048 (Retrieve replay) |
| AC-17 | Relevant regression tests pass | MET | 310/310 unit, 461 E2E passed (49 by-design skips), 4/4 pair |
| AC-18 | Skipped, blocked, untested cases reported | MET | QA Results §1 and §4 |
| AC-19 | Map 01 content and seven stages intact | MET | no change to content files, words, stages, rubric or schedule; all content/journey E2E pass |
| AC-20 | No unapproved deployment or production DB change | MET | no commit, push, merge, deploy; no backend or database access |

## Potential risks

| # | Risk | Effect | Suggested handling |
|---|---|---|---|
| R1 | Live two-device behaviour differs from the simulated adapter | Remote attribution unverified on the real backend | Owner-run two-phone check on the live site after a future deploy |
| R2 | Old report files (v1) already given to teachers | Their hint totals may include partner hints; remote Player 2 roles may be wrong | Ask learners to export again after updating; CSV `report_version` shows which files are old |
| R3 | ~~A second Lunch Mission overwrote the first~~ | **Resolved in STEP 01.1** (history, replay, cumulative roles) | — |
| R4 | ~~`needs support` used first-correct~~ | **Resolved in STEP 01.1** (owner decision 01: unaided, 80%) | — |
| R5 | Word credit for a menu item uses the word family (noodle soup → noodles) | Association, not exact form | Documented in labels and Evidence Matrix |

## Remaining limitations

See `KNOWN-LIMITATIONS.md` S1–S5 and the Change Log §5. In short: no speech recognition; the guest on one
device has no record; legacy values that cannot be re-derived are marked, not invented; earlier Retrieve
rounds' hints are not kept; live backend and real phones not tested in STEP 01.

## Deferred items

Needs-support rule on unaided results; unaided column in the on-screen dashboard table; accumulating roles
across missions; any speech recognition (out of scope).

## Confirmations

| Question | Answer |
|---|---|
| Code modified? | Yes, locally only (branch `step01-data-integrity`, uncommitted) |
| Tests executed? | Yes (typecheck, unit, build, full E2E, pair E2E) |
| Learner data preserved? | Yes: no erasure; migration is additive and idempotent; tested on synthetic data only |
| Live backend accessed? | No |
| Production database modified? | No |
| Commit / push / merge / deploy? | No / No / No / No |
| STEP 02 started? | No |

---

# STEP 01.1 (SWW-DEV-001A) readiness

This is a recommendation, not an approval. Acceptance belongs to the project owner after independent review.

## Combined acceptance matrix AC-01 … AC-30

"Local" = verifiable in this working copy. "External" = needs the live backend, real devices or a classroom.

| AC | Requirement | Evidence | File / test | Status | Remaining limitation | Recommended action |
|---|---|---|---|---|---|---|
| AC-01 | Builds | `npm run build` exit 0 | build log | MET (local) | — | — |
| AC-02 | TypeScript clean | `npm run typecheck` exit 0 | — | MET (local) | — | — |
| AC-03 | No learner data erased | v7→v8→v9 additive, idempotent | DATA-036/041/044, SWW-072 | MET (local) | Synthetic fixtures only | Spot-check on a real device after a future deploy |
| AC-04 | Local mode: no guest vocabulary credit | | DATA-011/012/017, SWW-070 | MET (local) | | |
| AC-05 | Remote: learner's evidence identified | in-memory adapter + local pair server | DATA-021…024, SWW-071, `e2e:pair` | MET (simulated) · **External NOT TESTED** | Live Supabase not reachable | STEP 05 checklist (review pack 15) |
| AC-06 | Role swap keeps identity | | DATA-015/016/040, SWW-067 | MET (local) | | |
| AC-07 | First / unaided metrics accurate | | DATA-001…007, 046, 048; SWW-062 | MET (local) | | |
| AC-08 | Assisted vs independent | | DATA-002/010/034/039 | MET (local) | | |
| AC-09 | Model-assisted vs independent build | | DATA-004/008/029/030 | MET (local) | | |
| AC-10 | Inferred vocabulary not called verified speech | labels, report note | DATA-049/050 | MET (local) | No speech recognition (by design) | |
| AC-11 | Individual vs pair evidence | own/partner hints, pair XP label | DATA-013/014/039 | MET (local) | | |
| AC-12 | Unassessed not shown as zero | | DATA-025/026/045, SWW-073 | MET (local) | | |
| AC-13 | Assessment separate from rewards | | DATA-027, SWW-075 | MET (local) | | |
| AC-14 | Export/import keep evidence | | DATA-037/038/050, SWW-065 | MET (local) | | |
| AC-15 | Legacy evidence honest | null, `legacy-unverified`, `earlier-attempts-unknown` | DATA-041/042, SWW-061/072 | MET (local) | Pre-v9 replaced attempts unrecoverable | — |
| AC-16 | No duplicates on reconnect/replay | | DATA-023/024, SWW-068, reconnect test | MET (simulated) · External NOT TESTED | | STEP 05 checklist |
| AC-17 | Regression tests pass | 335/335 unit; E2E 461 passed, 49 by-design skips, 0 failed; pair 4/4 | QA-RESULTS §5 | MET (local) | | |
| AC-18 | Skips/blocks reported | | QA-RESULTS §4–5 | MET (local) | | |
| AC-19 | Content and 7 stages intact | no content/word/stage change | content & journey E2E | MET (local) | | |
| AC-20 | No unapproved deploy/DB change | no commit/push/deploy/backend access | git status | MET (local) | | |
| AC-21 | Support status from valid unaided first attempts | central pure function + Map 01 rule | `supportStatus.ts`, SWW-051…059, 062 | MET (local) | Thresholds provisional, not validated | Owner/research review of thresholds |
| AC-22 | Incomplete evidence ≠ poor performance | Not Enough Data, no practice flag | SWW-060, `dashboard.test.ts` | MET (local) | | |
| AC-23 | Unknown help ≠ independent | Not Enough Data / Unavailable | SWW-061, v1 learner case | MET (local) | | |
| AC-24 | Dashboard shows unaided accurately | 4 columns, legend, tooltips, text labels | `TeacherDashboard.tsx`, E2E `teacher.spec.ts`, SWW-063 | MET (local, 6 emulated viewports + axe) | Real tablets/phones NOT TESTED | Owner look on a real tablet |
| AC-25 | Reports/exports consistent | same `supportOf` everywhere | SWW-063/064/065, DATA-050 | MET (local) | Learner summary screen intentionally omits the band (teacher-facing; shown on report page) | — |
| AC-26 | Repeated mission keeps first | history + replay | DATA-048, SWW-066/069 | MET (local) | | |
| AC-27 | Swap keeps identity, no new mission | | SWW-067, SWW-071 | MET (local; remote simulated) | | |
| AC-28 | DATA-048 executed, documented | real store sequence | `step011.test.ts`, QA §5.2 | MET (local) | | |
| AC-29 | Migration verified with fixtures | v2,v3,v4,v5,v7,v8 chains to v9 | DATA-036/044, SWW-072 | MET (local) | Synthetic only | |
| AC-30 | Independent review package | folder + ZIP | `SWW-STEP01-INDEPENDENT-REVIEW.zip` | MET (local) | Not uploaded (by instruction) | Owner hands it to the reviewer |

Criteria needing external verification: AC-05, AC-16 (live Supabase, two real phones), and the real-device
part of AC-24. No criterion claims educational effectiveness or research reliability.

## Recommended status

**READY FOR INDEPENDENT REVIEW WITH LIMITATIONS.** Limitations: live backend and real devices not tested;
support thresholds provisional; rubric not linked to a mission attempt; one-device abandon not offered;
full-cycle replay not supported; attempts replaced before v9 cannot be recovered (marked).

## Confirmations (STEP 01.1)

| Question | Answer |
|---|---|
| App / schema / report version | 0.13.0 / 9 / 2 |
| Live backend accessed? | No |
| Production data changed? | No |
| Commit / push / merge / deploy? | No / No / No / No |
| STEP 02 started? | No |

---

# STEP 01.2 (SWW-DEV-001B) readiness

AC-01 … AC-30 remain as above, re-verified on the final tree (unit 366/366, E2E 460 + 1 flaky re-run 18/18,
pair 4/4; AC-17 now reads "366 unit, E2E 460 passed + flaky re-run passed, pair 4/4").

| AC | Requirement | Evidence | File / test | Status | Limitation | Action |
|---|---|---|---|---|---|---|
| AC-31 | Truncation reported accurately | 4-value coverage; `removedByRetention`; never "complete" when cut | `history.ts`; SWW-077, v9→v10 | MET (local) | v9 history at cap marked truncated conservatively | — |
| AC-32 | Lifetime best stays accurate | best pinned; never decreases | SWW-078, reviewer case | MET (local) | best defined for one metric only | — |
| AC-33 | Lifetime counts and hints attributable | `historyRetired`; lifetime started/completed/abandoned; own vs partner hints | SWW-080, 081, 082 | MET (local) | scope `stored-attempts-only` when removed totals unknown | — |
| AC-34 | Accuracy ≠ progress | `itemMetrics`; CSV accuracy over attempted, progress over total | SWW-084, 086, 087 | MET (local) | item metrics in JSON/CSV only | — |
| AC-35 | Unanswered ≠ wrong | `unanswered`; "not attempted" accuracy | SWW-085, 084 | MET (local) | | |
| AC-36 | Unknown help ≠ unaided | strict helper; null | SWW-088…090, invariant | MET (local) | | |
| AC-37 | Legacy migration keeps reliable evidence | documented values unchanged; repeat stable | SWW-091…093 | MET (local) | synthetic fixtures | |
| AC-38 | Contradictions get no band | `evidenceIssues`, `reportInconsistencies`, import `INCONSISTENT` | SWW-094…099 | MET (local) | | |
| AC-39 | Views consistent | report = file = import = dashboard = CSV | SWW-087, 100 | MET (local) | real devices not tested | |
| AC-40 | Updated review package | `SWW-STEP01-FINAL-REVIEW.zip` with patches, snapshot, logs | package | MET (local) | not uploaded | owner hands it on |

External verification still needed: AC-05, AC-16 (live Supabase, two real phones), real-device part of AC-24.

## Recommended status (STEP 01.2)

**READY FOR FINAL INDEPENDENT REVIEW WITH LIMITATIONS.** Not an owner approval. Limitations: live backend and
real devices not tested; provisional thresholds; one pre-existing flaky E2E substring check (passes on re-run);
rubric not linked to a mission attempt; full-cycle replay and one-device abandon not supported.

| Question | Answer |
|---|---|
| App / schema / report version | 0.13.0 / 10 / 2 |
| Live backend or production data accessed? | No |
| Commit / push / merge / deploy in STEP 01.2? | No / No / No / No |
| STEP 02 started? | No |

---

# STEP 01 closure (SWW-DEV-001C) readiness

| AC | Requirement | Evidence | Status |
|---|---|---|---|
| AC-41 | Lifetime hint count above 999 does not prevent report generation | SWW-102, SWW-103 | MET (local) |
| AC-42 | 26-mission real-store scenario completes | SWW-103 (975 at 25, 1,014 at 26) | MET (local) |
| AC-43 | Learner and partner counts kept apart through export, teacher import, CSV | SWW-103, SWW-104 | MET (local) |
| AC-44 | Negative, fractional, unsafe, contradictory counts rejected | SWW-105 | MET (local) |
| AC-45 | Existing integrity, support, retention, report tests still pass | 371/371 unit (DATA-001…050, SWW-051…100 included), E2E 461/0 fail, pair 4/4 | MET (local) |

Recommended status: **READY FOR STEP 01 CLOSURE REVIEW** (a recommendation, not an owner approval).
App 0.13.0 · schema 10 · report version 2 (unchanged). No commit, push, merge, deploy, backend access; STEP 02 not started.
