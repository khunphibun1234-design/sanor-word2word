# SWW-STEP01.2 · Independent Review Corrections (SWW-DEV-001B)

Response to independent review SWW-QA-001 V1.0 (status CONDITIONAL PASS). Scope: GPT-F01 … GPT-F04 only.
Base: branch `step01-data-integrity`, commit `4bc315e` (STEP 01 + 01.1, pushed, PR #1 open, not merged).
STEP 01.2 changes are local and uncommitted. App 0.13.0 · schema **10** · report version 2.

All four findings were **reproduced first** against `4bc315e` with a temporary test (output kept in the
review package as `REPRO-BEFORE.txt`):

```
F01 best@20 {"metric":"learnerTurnsUnaided","attemptId":"a2","value":13}
F01 best@21 {"metric":"learnerTurnsUnaided","attemptId":"a1","value":4} stored 20 has a2 false
F02 items {"total":15,"firstCorrect":1,"firstUnaided":1}
F02 csv retrieval_items_first_correct = 1/15
F03 helper {correct:true} -> {"W01":true}
F04 (6,10,10) -> highly-independent notAttempted 4
```

---

## GPT-F01 · Mission history truncation and lifetime metrics (CRITICAL) — CONFIRMED, CORRECTED

**Cause.** `withAttempt` kept `[first, …newest 19]` and discarded the rest without trace. The best was
computed over what was kept, so it could fall (13 → 4); coverage stayed `complete`; lifetime counts and
hint totals silently became "stored window" counts.

**Correction** (`src/learning/mission/history.ts`, `store.ts`, `report.ts`, `schemas.ts`, `persist.ts`, `dashboard.ts`, `ReportView.tsx`):

| Requirement | Implementation |
|---|---|
| A bounded storage | Still ≤ 20 detailed summaries (`MAX_HISTORY`), ~0.5 KB each |
| B distinguish counts | `lifetime.started / completed / abandoned / inProgress`, `stored`, `removedByRetention` (null = unknown), coverage flags for migration loss |
| C coverage | `complete`, `truncated`, `earlier-attempts-unknown`, `truncated-and-earlier-attempts-unknown`; truncated is never `complete` |
| D first | pinned: never removed |
| E latest started | pinned (the newest) |
| F latest completed | pinned: a run of later unfinished attempts cannot remove it |
| G lifetime best | pinned with its full summary; it cannot decrease (a removed attempt was never the best when removed; later bests are ≥) |
| H hints | removed attempts' learner and partner hints are added to `pair.historyRetired` (separately) |
| I time scopes | report `roles`, `hints.interact`, `hints.interactPartner`, `missions.lifetime.*` are **lifetime** with `missions.lifetime.scope`; `missions.attempts` = stored summaries; `best` = lifetime best |
| J no double counting | archive is keyed by attempt id (room UUID): a repeat replaces, never adds; reports, reloads and reconnections only read (`historyView` is pure) |
| K no fabricated totals | v9 histories at the cap may already have been cut: `historyRetired = null` → `removedByRetention: null`, scope `stored-attempts-only` |
| L deletion | `historyRetired` is part of the state; "Erase my data" resets it |

**Retention policy.** When a 21st ended attempt is added, the oldest summary that is not pinned
(first, latest started, latest completed, lifetime best) is removed and its counts are folded into
`historyRetired`; coverage becomes `truncated` (or the combined state).

**Lifetime vs retained statistics.**

| Statistic | Scope |
|---|---|
| `missions.lifetime.started/completed/abandoned/inProgress` | lifetime (removed + stored + current) |
| `missions.lifetime.learnerHints/partnerHints` = `hints.interact/interactPartner` | lifetime |
| `roles` | lifetime (OR over removed + stored + current) |
| `missions.best` | lifetime best (always stored) |
| `missions.firstAttemptId`, `latestStartedAttemptId`, `latestCompletedAttemptId` | lifetime (always stored) |
| `missions.attempts`, `missions.stored` | stored detailed summaries only (≤ 20 + current) |
| `missions.lifetime.scope` | `all-attempts` exact · `since-history-began` exact since the schema-9 update · `stored-attempts-only` removed totals unknown |

## GPT-F02 · Retrieval item denominator accuracy (HIGH) — CONFIRMED, CORRECTED

**Cause.** `items` had only `total`; the CSV wrote `firstCorrect/total`, i.e. progress-like `1/15`.

**Correction.** `report.retrieval.items` adds `attempted`, `unanswered`, `latestCorrect` (optional, so older
files still import). `src/report/consistency.ts` `itemMetrics()` defines:

| Metric | Definition |
|---|---|
| totalItems | items in the current Retrieve round (15) |
| attemptedItems | items with ≥ 1 submitted answer |
| unansweredItems | total − attempted (never counted wrong) |
| firstCorrectItems / firstUnaidedCorrectItems / latestCorrectItems | counts |
| firstAttemptAccuracy | firstCorrect / attempted ("not attempted" when 0) |
| unaidedFirstAttemptAccuracy | firstUnaided / attempted |
| latestAttemptAccuracy | latestCorrect / attempted |
| completionProgress | attempted / total |
| status | not started · incomplete · complete · unavailable |

Examples (tested): 15/1/1 → 1/1 100%, progress 1/15 6.67%, 14 unanswered, incomplete · 15/0 → "not attempted",
0/15 · 15/10/6 → 6/10 60%, 10/15 66.67%, 5 unanswered. The 10-word vocabulary results are unchanged.

**CSV (controlled revision, documented).** `retrieval_items_first_correct` and `retrieval_items_first_unaided`
now use **attempted** as denominator (accuracy); files without `attempted` → `unavailable` (never a made-up
value). These two columns were introduced in 0.13.0, which has never been released. Appended:
`retrieval_items_attempted` (progress n/total), `retrieval_items_unanswered`, `retrieval_items_latest_correct`,
`retrieval_items_first_accuracy_pct`, `retrieval_items_progress_pct`, `retrieval_items_status`.
Item metrics are in the JSON file and the CSV only; the report page and dashboard table show words, not items.

## GPT-F03 · Legacy assistance metadata (CRITICAL) — HELPER DEFECT CONFIRMED; NOT REACHABLE THROUGH SUPPORTED DATA; CORRECTED

**Finding reproduced:** `firstUnaidedFromRetrieve` treated a missing `hintLevel` as 0 and a missing
`afterModel` as false.

**Can it happen through supported flows? No — demonstrated by executable tests.** Every schema that stored
Retrieve (v3 Phase 05 → v9) declares `hintLevel: z.number()` and `afterModel: z.boolean()` as required on each
attempt (verified in the git history at 8b0af92, 018472b, c1e2c71, eebd44a, f8c9771, 1cb4434). After migration
the whole state is validated; a state whose attempt lacks either field is **not loaded** (copied to the backup
key, app starts fresh). Test: "invariant: incomplete help metadata cannot come from a supported build".

**Correction anyway (defence in depth):** the helper now returns `true` only when correct AND `hintLevel` is a
recorded 0 AND `afterModel` is a recorded false; recorded help → `false`; wrong → `false`; any missing help
field on a correct answer → `null` (unknown); no first submission → absent (not attempted). Through the full
pipeline a damaged record becomes `null`, never `true`, and the audit says `partly-unknown`. Reliable records
(both fields present) migrate exactly as before (SWW-091/092/093). Already-migrated values are kept.

| Case | Input | Result |
|---|---|---|
| 1 | correct, hint 0, model false | true |
| 2 | correct, hint 1 | false |
| 3 | correct, model true | false |
| 4 | correct, hint missing | null |
| 5 | correct, model missing | null |
| 6 | correct, both missing | null |
| 7 | wrong | false |
| 8 | no submission | absent → not attempted |

## GPT-F04 · Cross-field consistency (HIGH) — CONFIRMED, CORRECTED

**Cause.** `classifySupport` trusted its inputs; the report schema checked fields one by one only.

**Correction.**
* `classifySupport` validates first (`evidenceIssues`): `0 ≤ unaided ≤ known ≤ attempted ≤ totalWords`,
  `unaided ≤ firstCorrect ≤ attempted`. Failure → status `data-inconsistent`, label
  **"Data inconsistent — review required"**, no band, no zero, no practice flag.
* `reportInconsistencies(report)` (`src/report/consistency.ts`) checks words, items, build
  (before/after-model exclusive, after-hint ⊆ before-model), hint total, and missions (unaided ≤ understood ≤
  completed turns per attempt; ids refer to stored attempts; best is a stored completed attempt with that value
  and no stored attempt beats it; completed + abandoned + in progress = started; lifetime ≥ stored; hint counts
  equal lifetime hints; removed + stored = started; coverage matches removed count).
* Import: `parseReportFile` refuses such files with `INCONSISTENT`; the teacher sees *"not added: the numbers in
  this file contradict each other … The file itself is not changed; ask the learner to export it again"*.
* Defence in depth: a report already on a teacher device (imported by an earlier build) is shown as
  "Data inconsistent — review required", gets no band and no support flag; CSV `data_consistency` lists the issues.
  The stored report is not changed. (Not added to the Zod schema on purpose: that would reset the teacher store.)

Three conditions stay apart: **missing history** → Unavailable / unknown · **incomplete progress** → Not attempted /
Not Enough Data · **contradictory data** → Data inconsistent — review required.

---

## Schema and report format

| | Before | After |
|---|---|---|
| State schema | 9 | **10** (`pair.historyRetired`, 4-value `historyCoverage`) |
| Report version | 2 | 2 (fields added as optional: `items.attempted/unanswered/latestCorrect`, `missions.stored/removedByRetention/lifetime`; coverage enum widened) |
| CSV | 52 columns | 65 columns (13 appended); 2 STEP-01 item columns change denominator (above) |

Older files: v1 and earlier v2 files still import; missing fields show `unavailable`.

---

## GPT-F05 · Lifetime hint counts exceed the report schema limit (HIGH) — CONFIRMED, CORRECTED (STEP 01 closure, SWW-DEV-001C)

Review SWW-QA-002 V1.0 (CONDITIONAL ACCEPTANCE). Reproduced first against the previous package snapshot
(SWW-STEP01-FINAL-REVIEW) through the real store: 26 local missions, all three hint levels on every speaking turn,
normal role swap → 975 / 975 after 25 missions (report OK), 1,014 / 1,014 after 26 → `ZodError` "Too big: expected
number to be <=999" at `hints.interact` and `hints.interactPartner` in `buildReport` (`learnerReportSchema.parse`).

**Cause.** STEP 01.2 made `hints.interact` / `interactPartner` lifetime totals (correct), but the report schema still
had the 0.12.0 limits `count(999)` (and `total: count(4000)`), written when the values covered one mission.

**Correction** (`src/report/report.ts` only):

| Field | Kind | Limit now |
|---|---|---|
| `hints.interact`, `hints.interactPartner` | cumulative (39 per mission at most, any number of missions) | `cumulativeCount` = int, ≥ 0, ≤ `Number.MAX_SAFE_INTEGER` |
| `hints.total` | includes `interact` → cumulative | `cumulativeCount` |
| `hints.retrieve` | bounded: current round 15 items + review ≤ 10 words, hint level ≤ 3 | 999 kept |
| `hints.build` | bounded: ≤ 20 tasks × 3 | 999 kept |
| `hints.transfer` | bounded: 0 or 1 | 999 kept |
| `missions.lifetime.started/completed/abandoned/learnerHints/partnerHints`, `removedByRetention` | cumulative | `cumulativeCount` (was an unbounded int; same values accepted, limit now explicit) |
| `motivation.xp` (related, see below) | cumulative | `cumulativeCount` (was 100,000) |
| per-attempt counts, `stars`, `badges`, `stored`, `inProgress` | bounded by one mission / design | unchanged |

`hints.total` is computed with `checkedSum`, which throws `RangeError` rather than return an inexact number. Nothing is
clamped, truncated, reset or turned into null. Negative, fractional, non-finite and unsafe values are still refused
by the schema; a contradictory total (including partner hints added to the learner total) is still refused by
`reportInconsistencies` / import `INCONSISTENT`.

**Related check (§5 of SWW-DEV-001C).** Mission attempts, completed, abandoned, retired statistics and lifetime hints
in the report already had no maximum (and the state schema has none). Lifetime roles are booleans. **Motivation XP**
had the same mismatch: the state keeps XP without a limit and every replayed mission adds 78 XP (3 per understood
turn), but the report allowed ≤ 100,000. Reproduced on the previous snapshot: synthetic XP 99,950 + one real replayed
mission = 100,028 → `ZodError` at `motivation.xp`. Directly related (same cause: a cumulative counter that repeated
missions increase vs a fixed report maximum), so corrected the same way. XP is motivation only, never evidence, and is not in the CSV. About 1,280 missions are needed, so it is
unlikely but legitimate.

**Compatibility.** No state schema change (stays 10), no migration, report version stays 2, CSV unchanged. Stored
learner data, history, lifetime counters and teacher assessments are untouched. Older readers: the released 0.12.0
reader accepts only report version 1, so it already refuses every version-2 file; an unreleased pre-closure 0.13.0
build would refuse a file whose counts exceed the old limits with "not a valid report" (loud, never a wrong value).

Tests: `tests/unit/step01closure.test.ts` SWW-101 … SWW-105 (real store, 26 and 27 missions).
