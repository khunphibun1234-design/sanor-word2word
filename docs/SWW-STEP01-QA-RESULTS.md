# SWW-STEP01 · QA Results

Date: 2026-12-19 · build 0.13.0 (local, uncommitted) · machine: cloud test container (Chromium/Playwright).
All learners, partners and devices in tests are synthetic. No live backend and no production database
were accessed.

## 1. Automated checks

| Check | Before STEP 01 (0.12.0) | After STEP 01 (0.13.0) |
|---|---|---|
| `npm run typecheck` | exit 0 | exit 0 |
| `npm test` (Vitest) | 30 files · 265 passed | **31 files · 310 passed · 0 failed** |
| — of which STEP 01 regression suite | — | 44 passed (before the fixes: 22 failed, 8 passed of the first 30) |
| `npm run build` | exit 0 | exit 0 |
| `npm run e2e` (6 viewports, Playwright + axe) | 461 passed · 49 skipped · 0 failed | **461 passed · 49 skipped · 0 failed** |
| `npm run e2e:pair` (two browser contexts + local test server) | 4 passed | **4 passed** |
| Lint | no lint script in the project | no lint script in the project |

The 49 skipped E2E tests are the existing "run on one viewport only" skips (axe on three viewports, keyboard
paths on desktop, orientation once); none were added or removed by STEP 01.

Existing tests that encoded the defective behaviour (6) were updated to the corrected rule with a comment
naming the defect; no test was deleted and no assertion was loosened. See the Change Log §2.

## 2. Defect reproduction (before fixes)

| Defect | Failing test (before) | Observed |
|---|---|---|
| S01-D01 | DATA-011/012/017 | guest's "change" (W09) credited to the learner: `true`, expected `false` |
| S01-D02 | DATA-013/014 | 13 mission responses stored for the learner, expected 6 |
| S01-D03 | DATA-021/022 | remote Player 2 roles `{customer:true, vendor:false}`, expected `{customer:false, vendor:true}` |
| S01-D04 | DATA-039 | learner mission hints 3, expected 1 |
| S01-D05 | DATA-001/002 | no `firstUnaided` field in the report |
| S01-D06 | DATA-031 | `wordsUsed(['pay-thank'])` contained W09 |
| S01-D07 | DATA-049 | `turnWords('T07', …)` = `['W06']` |
| S01-D08 | DATA-032 | immediate review `correct: true` after a wrong first answer |
| S01-D09 | DATA-008/009/010 | no before-model / after-hint / after-model fields |

## 3. Test matrix DATA-001 … DATA-050

Test file: `tests/unit/dataIntegrity.test.ts` unless stated. "Simulated remote" = two app stores joined
through the in-memory realtime adapter, which runs the same room rules as the Edge Function.

| ID | Case | Result | Test / note |
|---|---|---|---|
| DATA-001 | Correct first attempt, no help | PASS | first-correct and unaided |
| DATA-002 | Correct first attempt after a hint | PASS | first-correct, **not** unaided |
| DATA-003 | Wrong first, correct retry | PASS | first false, latest true |
| DATA-004 | Correct after the model is shown | PASS | `afterModel`, never unaided |
| DATA-005 | Same word retrieved again (revisit) | PASS | first result kept |
| DATA-006 | First vs latest accuracy | PASS | latest follows newest attempt |
| DATA-007 | 10 words vs 15 items | PASS | word counts out of 10; item counts out of 15 |
| DATA-008 | Sentence after the model | PASS | `afterModel` count |
| DATA-009 | Sentence before the model | PASS | `beforeModel`, `firstUnaided` |
| DATA-010 | Sentence after a hint | PASS | `afterHint` |
| DATA-011 | Player 1 speaks (one device) | PASS | learner credited |
| DATA-012 | Player 2 speaks (one device) | PASS | nothing credited to the learner |
| DATA-013 | Learner listens to the guest | PASS | response stored as the learner's |
| DATA-014 | Guest listens to the learner | PASS | no learner response stored |
| DATA-015 | Roles swapped | PASS | round 2: learner = Vendor |
| DATA-016 | Player identity after swap | PASS | evidence follows Player 1 |
| DATA-017 | Guest vocabulary not credited | PASS | W09 / W04 not credited |
| DATA-018 | Wrong listener confirmation | PASS | no credit |
| DATA-019 | Turn completed by revealing | PASS | no credit |
| DATA-020 | Correct confirmation | PASS | only that sentence's words |
| DATA-021 | Remote learner = Player 1 | PASS (simulated remote) | roles, words, hints of p1. Live backend: NOT TESTED (see §4) |
| DATA-022 | Remote learner = Player 2 | PASS (simulated remote) | roles, words, hints of p2. Live backend: NOT TESTED |
| DATA-023 | Reconnect during a speaking turn | PASS (simulated remote) | drop after "I said it", reconnect, confirm: one event, one response; also `e2e:pair` banner/catch-up test |
| DATA-024 | Repeated remote event | PASS (simulated remote) | no duplicate events, responses or XP |
| DATA-025 | Mission complete, no teacher score | PASS | no score in the report |
| DATA-026 | Evidence submitted, not assessed | PASS | status "not assessed"; CSV rubric cells empty |
| DATA-027 | Teacher assessment → right learner | PASS | stored with learner and session ids; other learner unaffected; XP unchanged |
| DATA-028 | Deleted / withdrawn recording | PASS | report `recording: deleted`, audio store empty |
| DATA-029 | Transfer with the talk card | PASS | `talkCardUsed: true` |
| DATA-030 | Transfer without the model | PASS | `talkCardUsed: false` |
| DATA-031 | Word only in the partner's line | PASS | W09 not credited |
| DATA-032 | Immediate review | PASS | real unaided first result, not fabricated |
| DATA-033 | Correct delayed review | PASS | retained |
| DATA-034 | Delayed review after help | PASS | not retained |
| DATA-035 | Missed review | PASS | stays due, not retained |
| DATA-036 | Historical data migration | PASS | v7 and v4 fixtures; progress identical |
| DATA-037 | Export → teacher import | PASS | all values kept; v1 file still imports |
| DATA-038 | CSV = dashboard values | PASS | |
| DATA-039 | Learner hints exclude the guest's | PASS | |
| DATA-040 | Role results of the right learner | PASS | |
| DATA-041 | Legacy evidence, owner unknown | PASS | kept, `legacy-unverified` in report and CSV |
| DATA-042 | Legacy evidence, hint history unknown | PASS | unknown (null), not unaided |
| DATA-043 | Reload during an unfinished mission | PASS | state identical after reload |
| DATA-044 | Repeated migration | PASS | identical output, first audit kept |
| DATA-045 | Unassessed stays unassessed | PASS | with DATA-025/026 and `dashboard.test.ts` |
| DATA-046 | Unanswered item not counted wrong | PASS | |
| DATA-047 | Report before completion | PASS | not shown complete |
| DATA-048 | Repeat does not overwrite the first result | **PASS (STEP 01.1)** | Retrieve replay (STEP 01) and two full Lunch Missions with a reload and a deliberate replay (STEP 01.1, `tests/unit/step011.test.ts`, real store transitions, steps 1–20). See §5. |
| DATA-049 | Menu item not labelled as checked speech | PASS | labels and report note |
| DATA-050 | Same values in report page, file, CSV | PASS | rendered report page compared with export and CSV |

Additional cases (not in the list): fresh install has no audit marker (PASS); a version-2 file missing new
fields is refused (PASS); a version-1 report page says "not recorded by this build" (PASS).

## 4. Not tested / not applicable

| Item | Classification | Reason |
|---|---|---|
| Live two-device play against the deployed Supabase backend | NOT TESTED | The backend host is refused by this machine's network policy; the owner declined to allow it. Covered only by the in-memory adapter and the local test server with the same room rules. |
| Real phones (iOS Safari, Android Chrome) | NOT TESTED | No devices in the test container; emulated viewports only. |
| Two registered learners sharing one device | NOT APPLICABLE | Not supported by the design (the guest has no learner record). |
| Second Lunch Mission after a closed two-device room | PASS (simulated remote) in STEP 01.1 | SWW-071, abandoned case; live backend still NOT TESTED |
| Screen reader | NOT TESTED | Unchanged from Phase 10 (axe and keyboard only). |

No result above is a measure of research validity, reliability or classroom effectiveness.

---

## 5. STEP 01.1 results (SWW-DEV-001A)

### 5.1 Automated checks

| Check | After STEP 01 | After STEP 01.1 |
|---|---|---|
| `npm run typecheck` | exit 0 | exit 0 |
| `npm test` (Vitest) | 31 files · 310 passed | **32 files · 335 passed · 0 failed · 0 skipped** (+25 in `tests/unit/step011.test.ts`) |
| `npm run build` | exit 0 | exit 0 |
| `npm run e2e` | 461 passed · 49 skipped · 0 failed | **461 passed · 49 skipped · 0 failed** (8.0 min) |
| `npm run e2e:pair` | 4 passed | **4 passed** (19.8 s) |

Count change: +25 unit tests (new file). No test removed. Existing tests changed for approved decisions
are listed in the Change Log (STEP 01.1); none was loosened. Two E2E tests gained assertions
(`teacher.spec.ts`, `interact.spec.ts`), so the E2E count is unchanged.

### 5.2 DATA-048 full sequence

Test: `DATA-048 / SWW-066 / SWW-067 / SWW-068 / SWW-070 …` in `tests/unit/step011.test.ts`. It drives the
real store (`useApp` actions `playOnOneDevice`, `submitSpoken`/`confirmHeard`/`requestHint`, `nextTurn`,
`swapRoles`, `replayMission`), the real persistence (`saveState`/`loadState` + migration), the real report
(`buildReport`), teacher import (`teacherStore.importReport`) and CSV (`toCsv`).

| Step | What the test does | Result |
|---|---|---|
| 1–2 | Synthetic learner, Stages 1–5 completed with known first results | PASS |
| 3–4 | Mission 1 on one device; round 1 learner = Customer (Player 1), guest asks hints on 3 turns; swap; round 2 learner = Vendor, learner asks 1 hint | PASS |
| 5 | Capture mission 1 summary, first results, word credits | PASS |
| 6–7 | Save → reload: state identical, history length unchanged (no attempt on reload) | PASS |
| 8 | `replayMission()`; mission 1 archived once as `completed`, 2 rounds, roles Customer+Vendor; new room = new attempt id | PASS |
| 9–10 | Part of round 1 of attempt 2; learner is Customer again for round 1 (swap belongs to the attempt) | PASS |
| 11–12 | Finish attempt 2 | PASS |
| 13 | Mission 1 summary deep-equal to step 5; first word results unchanged | PASS |
| 14 | Guest hints only in `interactPartner`; a word said only by the guest (W04) not credited | PASS |
| 15–16 | Report `missions`: 2 attempts, first = attempt 1, latest started/completed = attempt 2, best metric `learnerTurnsUnaided` | PASS |
| 17–18 | Teacher import; individual values equal the report | PASS |
| 19–20 | CSV `mission_attempts`=2, `mission_attempts_completed`=2, support/unaided cells equal the dashboard | PASS |

Additional cases: incomplete second mission + reload (SWW-069) PASS; abandoned second mission (remote
partner leaves) PASS (simulated remote); role swap (SWW-067) PASS; guest partner (SWW-070) PASS; remote
Player 2 (SWW-071) PASS (simulated remote); reconnection inside attempt 2 PASS (simulated remote).
A one-device "abandon" button does not exist (not supported: NOT APPLICABLE).

### 5.3 SWW-051 … SWW-075

File: `tests/unit/step011.test.ts` unless stated. Limitation column "sim" = simulated remote, live backend NOT TESTED.

| ID | Scenario | Expected | Actual | Result | Limitation |
|---|---|---|---|---|---|
| SWW-051 | 10/10 unaided, complete | Highly Independent | Highly Independent | PASS | |
| SWW-052 | 9/10 | Highly Independent | Highly Independent | PASS | |
| SWW-053 | 8/10 | Independent | Independent | PASS | |
| SWW-054 | 7/10 | Developing | Developing | PASS | |
| SWW-055 | 6/10 | Developing | Developing | PASS | |
| SWW-056 | 5/10 | Needs Support | Needs Support | PASS | |
| SWW-057 | 4/10 | Needs Support | Needs Support | PASS | |
| SWW-058 | 3/10 | Needs More Support | Needs More Support | PASS | |
| SWW-059 | 0/10, complete | Needs More Support | Needs More Support | PASS | |
| SWW-060 | 6 done (6/6), 4 not attempted | Not Enough Data | Not Enough Data; text "6/6 known · 4 not attempted" | PASS | |
| SWW-061 | 10 attempted, 2 unknown help history | Not Enough Data | Not Enough Data; "8/8 known · 2 unknown" | PASS | |
| SWW-062 | Hint before first correct | first true, unaided false | first true, unaided false; retry keeps it | PASS | |
| SWW-063 | Dashboard unaided = report | equal | equal | PASS | also E2E `teacher.spec.ts` |
| SWW-064 | CSV unaided = dashboard | equal | equal | PASS | |
| SWW-065 | JSON export → import keeps unaided | equal | equal | PASS | |
| SWW-066 | Second mission keeps the first | kept | deep-equal | PASS | |
| SWW-067 | Role swap is not a new mission | 1 attempt, 2 rounds | 1 attempt, 2 rounds | PASS | |
| SWW-068 | Reload makes no duplicate history | unchanged | unchanged | PASS | |
| SWW-069 | Incomplete second mission | first completed kept; latest completed = first | as expected | PASS | |
| SWW-070 | Guest help and words apart over 2 missions | partner hints apart; W04 not credited | as expected | PASS | |
| SWW-071 | Remote Player 2 own role history | p2 roles in attempt 1, p1 roles in attempt 2 | as expected | PASS | sim |
| SWW-072 | v8 → v9 twice | identical, nothing invented | identical; history []; coverage marked | PASS | |
| SWW-073 | Missing values not zero | words, not 0 | `unavailable`/`not attempted`/`unknown`/`not started` | PASS | old STEP-00 columns still write 0/0 (unchanged, documented) |
| SWW-074 | Best for one metric does not overwrite first/latest | first, latest, best separate ids | as expected | PASS | |
| SWW-075 | Assessment after replay | same learner, same attempt type; first kept | as expected | PASS | rubric is linked to learner/session/first-latest, not to a mission attempt id |

### 5.5 E2E and pair runs (STEP 01.1)

* `npm run e2e -- --reporter=line`: 510 tests over 6 viewports; **461 passed, 49 skipped, 0 failed**, exit 0.
  The 49 skips are the existing one-viewport-only skips (axe on three viewports, keyboard paths,
  orientation); none added or removed. New assertions ran inside existing tests: `teacher.spec.ts`
  (First Attempt / Unaided / Latest / Support Status cells, "Unavailable" for a v1 file, legend) and
  `interact.spec.ts` (replay after the full mission: history `[completed, 2 rounds, p1]`, interact stage
  still completed, stars unchanged, one `mission_attempt_archived` event). axe found no WCAG A/AA violation
  on the dashboard with the new columns.
* `npm run e2e:pair`: two browser contexts + local test server with the same room rules: **4 passed**.
  This is not the live Supabase backend.
* No source or test file changed after these runs started (checked by file times).

---

## 6. STEP 01.2 results (SWW-DEV-001B)

### 6.1 Automated checks (final tree)

| Check | After STEP 01.1 | After STEP 01.2 |
|---|---|---|
| `npm run typecheck` | exit 0 | exit 0 |
| `npm test` | 32 files · 335 | **33 files · 366 passed · 0 failed · 0 skipped** (+31 in `tests/unit/step012.test.ts`) |
| `npm run build` | exit 0 | exit 0 |
| `npm run e2e` | 461 / 49 skip / 0 fail | **460 passed · 49 skipped · 1 failed** (see 6.4) |
| e2e re-run of the failed test (6 viewports × 3) | — | **18 / 18 passed** |
| `npm run e2e:pair` | 4 | **4 passed** |

### 6.2 Reproduction before corrections (code at 4bc315e)

| Finding | Observed before | After |
|---|---|---|
| GPT-F01 | best 13 (attempt 2) → 4 (attempt 1) after the 21st attempt; attempt 2 removed; coverage `complete` | best stays 13 from attempt 2; coverage `truncated`; lifetime counts exact |
| GPT-F02 | items `{total:15, firstCorrect:1, firstUnaided:1}`; CSV `1/15` | accuracy 1/1 (100%), progress 1/15 (6.67%), 14 unanswered |
| GPT-F03 | `{correct:true}` → unaided `true` | `null` (unknown); unreachable through supported data (tested invariant) |
| GPT-F04 | (6, 10, 10) → Highly Independent with 4 not attempted | Data inconsistent — review required; import refused |

### 6.3 SWW-076 … SWW-100

File: `tests/unit/step012.test.ts`. All executed; none skipped.

| ID | Scenario | Expected | Actual | Result | Limitation |
|---|---|---|---|---|---|
| SWW-076 | 20 completed attempts | stored 20, complete, exact | as expected | PASS | |
| SWW-077 | 21st attempt | truncated; 1 removed; started 21 | as expected; combined state when earlier unknown | PASS | |
| SWW-078 | lifetime best after removal | best 13 kept with summary | as expected after 32 attempts; higher best replaces | PASS | |
| SWW-079 | first after 25 attempts | first stored | as expected (real store) | PASS | |
| SWW-080 | lifetime counts after 25 | started 25, completed 25, removed 4, stored 21 | as expected | PASS | |
| SWW-081 | hints after truncation | learner and partner separate, exact | equal to per-attempt sums | PASS | |
| SWW-082 | repeated report generation | no change | report ×3, reload, refused 2nd replay: unchanged | PASS | |
| SWW-083 | completed vs later unfinished | latest completed kept | kept after 25 abandoned | PASS | pure-function test (one-device abandon not supported) |
| SWW-084 | 1 of 15 items | 1/1, 1/15 | as expected in report, metrics, CSV | PASS | |
| SWW-085 | 0 items | not attempted | as expected | PASS | |
| SWW-086 | 10 attempted, 6 first right | 6/10, 10/15 | as expected | PASS | |
| SWW-087 | incomplete session consistency | report = file = CSV | as expected | PASS | |
| SWW-088 | right, hint missing | not unaided | null | PASS | |
| SWW-089 | right, model missing | per evidence | null (no invariant establishes it) | PASS | |
| SWW-090 | right, both missing | unknown | null | PASS | |
| SWW-091 | documented unaided | true after migration | true (real v7 fixture) | PASS | |
| SWW-092 | assisted answer | false after migration | false | PASS | |
| SWW-093 | repeated migration | unchanged | unchanged | PASS | |
| SWW-094 | 6 / 10 / 10 | no band | data-inconsistent | PASS | |
| SWW-095 | unaided 9, first 7 | no band | data-inconsistent | PASS | |
| SWW-096 | known > attempted | inconsistent | data-inconsistent | PASS | |
| SWW-097 | items attempted > total | inconsistent | detected; import refused (10 contradiction types) | PASS | |
| SWW-098 | incomplete, consistent | Not Enough Data | as expected | PASS | |
| SWW-099 | inconsistent import | not in analytics | refused; stored one labelled, not classified, not changed | PASS | |
| SWW-100 | end to end (22 real missions) | report = import = dashboard = CSV | as expected | PASS | |

Additional tests in the same file: reviewer's exact F01 case; same-id archive not counted twice; v9 → v10
migration (under/at cap, idempotent); F03 cases 1–8; F03 pipeline invariant; already-migrated value kept; older
file without item `attempted` → unavailable.

### 6.4 The one E2E failure (not caused by STEP 01.2)

`tests/e2e/teacher.spec.ts:79` ("a local PIN guards the dashboard") on `small-land` checks that the saved teacher
data does not contain the text `2468` (the PIN). In this run the random salt produced a hash containing
`…9324689a…` (`2468` at index 37), so the substring check failed by chance. The PIN is stored hashed as designed;
STEP 01.2 changed no PIN code. The test was re-run 3× on all 6 viewports: 18/18 passed. The assertion was not
changed (no weakening); it is recorded as a pre-existing flaky check (≈ 0.1% per run) for a future decision.

---

## 7. STEP 01 closure results (SWW-DEV-001C, GPT-F05)

### 7.1 Reproduction before the correction (previous package snapshot, real store)

| Case | Result before | Result after |
|---|---|---|
| 25 missions, all hint levels | interact 975, partner 975, report OK | same |
| 26 missions, all hint levels | `ZodError` too big (≤ 999) at `hints.interact`, `hints.interactPartner` | report OK: 1,014 / 1,014 |
| Related: XP 99,950 (synthetic) + one real replayed mission = 100,028 | `ZodError` too big (≤ 100,000) at `motivation.xp` | report OK: 100,028 |

### 7.2 Automated checks (executed on the final closure tree, 2026-12-19)

| Check | Result |
|---|---|
| `npm run typecheck` | exit 0 |
| `npm test` | **34 files · 371 passed · 0 failed · 0 skipped** (366 + 5 in `tests/unit/step01closure.test.ts`) |
| `npm run build` | exit 0 |
| `npm run e2e` (full, 6 viewports + axe) | **461 passed · 49 skipped · 0 failed** (8.1 min); includes Teacher Dashboard, report, export/print, mission replay; the PIN test passed on all 6 viewports in this run |
| `npm run e2e:pair` | **4 passed** |

### 7.3 SWW-101 … SWW-105 (`tests/unit/step01closure.test.ts`)

| ID | Scenario | Expected | Actual | Result |
|---|---|---|---|---|
| SWW-101 | 999 learner + 999 partner hints (26 real missions) | report generated, valid, consistent | as expected | PASS |
| SWW-102 | 1,000 + 1,000 (27 real missions) | report generated, valid, file parses | as expected | PASS |
| SWW-103 | reviewer scenario: 26 real missions, 3 hints per turn, role swaps | 1,014 / 1,014; total excludes partner; teacher import keeps them | as expected (975 / 975 at 25) | PASS |
| SWW-104 | JSON → parse → teacher import → dashboard data → CSV | `hints_mission_own` = `hints_mission_partner` = 1014; never 0 / null / 999 / unavailable | as expected | PASS |
| SWW-105 | negative, fractional, NaN, infinite, unsafe, bounded stage > 999, contradictory total, partner hints in learner total/count | rejected (schema or `INCONSISTENT`); `checkedSum` refuses inexact sums | as expected | PASS |

No existing test was changed. The two realistic tests share their mission sequences (`beforeAll`, timeout 180 s);
the whole file runs in about 12 s.
