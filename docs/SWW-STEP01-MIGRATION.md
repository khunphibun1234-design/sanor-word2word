# SWW-STEP01 · Historical Data Migration (schema v7 → v8)

Code: `src/storage/migrateV8.ts`, registered as `MIGRATIONS[7]` in `src/storage/persist.ts`.
Tests: `tests/unit/dataIntegrity.test.ts` (DATA-036, 041, 042, 043, 044) with **synthetic** learners only.

## Principles

* Runs on the learner's own device when a build 0.13.0 page first loads saved state. No server, no
  production database is touched.
* **Nothing is erased**: progress, stages, XP/stars/badges, responses, the mission record, reflections,
  speaking evidence and recordings stay as they were. The storage key is not renamed.
* **Nothing is invented**: a value is changed only when the device's own stored records settle it.
  Otherwise it becomes `null` (unknown) or keeps its legacy value with an audit marker.
* **Idempotent**: the result depends only on stored records; running it again on its own output gives the
  same state, and the first audit marker is kept (DATA-044).
* If a saved state cannot be migrated or validated, the existing safe path applies: the original text is
  copied to the backup key (`sanor-word2world:state-backup`) and can still be exported. This path is not
  new and was not triggered by any test fixture.

## What changes

| Value | Rule | When it cannot be settled |
|---|---|---|
| `vocabulary[w].firstRetrievalUnaided` (new) | never attempted → `null`; first answer wrong → `false`; first answer right → from the stored round-1 Retrieve record: right with hint level 0 and no model → `true`, with a hint → `false` | `null` when the stored record is a replay (round > 1) or missing → counted outside `firstUnaidedKnown` |
| `review.words[w].reviews[step = immediate].correct` | was `true` for every word (fabricated by v7); now = the derived `firstRetrievalUnaided` | `null` |
| `vocabulary[w].interactionUseObserved` | recomputed from the stored mission: only turns spoken by the learner's player (`link.me`, else Player 1), correct, not revealed, words by the corrected `turnWords` | no stored mission → **kept**, audit `interactionUse: legacy-unverified` |
| `vocabulary[w].transferUseObserved` | recomputed from stored Transfer details + functions done with the corrected talk card (learner's own lines only) | no stored evidence → unchanged (it can only have been set by evidence) |
| `evidenceAudit` (new) | `{ migratedFromSchema, migratedAt, firstUnaided: derived \| partly-unknown \| none, interactionUse / transferUse: recomputed \| legacy-unverified \| none }` | — |

## What is deliberately NOT changed

* **One-device `responses` from v7** may include the guest's listener answers (defect S01-D02). They are not
  deleted ("Do not erase existing learner progress"). They are not shown in any report total.
* **Hint counts** in old exported report files (v1) may include partner hints; files already sent to a
  teacher cannot be changed from the learner's device. The dashboard shows "unavailable" for the new
  own/partner hint columns of a v1 file.
* **XP and stars** earned in the mission stay (game reward, not evidence).
* **Teacher device data** (rubric scores, notes) is untouched: the teacher schema did not change.

## How a teacher can tell legacy data

* CSV column `evidence_origin`: `recorded` (corrected rules from the start), `migrated-v7 first-unaided:… interaction:… transfer:…`,
  or `unavailable` (version-1 file).
* Report page: a note "Some of this evidence comes from an older build and was re-checked on update…".
* `report_version` column: 1 = old build, 2 = build 0.13.0 or later.

## Verification

| Test | Fixture | Result |
|---|---|---|
| DATA-036 | v7 learner who finished the mission, with an over-credited guest word | loaded, progress identical, guest word removed, unaided derived, audit recorded |
| DATA-036 (chain) | v4 learner | migrates through v5…v8 and loads |
| DATA-041 | v7 learner with word credit but no stored mission | credit kept, marked `legacy-unverified`, shown in report and CSV |
| DATA-042 | v7 learner whose Retrieve record is a replay | first-right words → unknown (null), first-wrong → false, report `firstUnaidedKnown` reflects it |
| DATA-043 | reload in the middle of a mission | mission, vocabulary and responses identical after reload |
| DATA-044 | migration run twice | identical output; first audit kept; a v8 state is not migrated again |
| fresh install | new learner | no audit marker; report `evidenceAudit: null` |
| existing suites | `transferFlow` v4→, `speakingFlow` v5→, `missionFlow` v3→, `practiceFlow` v2→ | all load at v8 |

No real learner data was used, read or published.

## STEP 01.1: schema v8 → v9 (mission attempt history)

**Why a schema change was needed:** repeated mission attempts must survive a replay (owner decision 03);
before v9 a new mission overwrote the previous one. `pair` gains `history` (attempt summaries) and
`historyCoverage`.

Code: `MIGRATIONS[8]` in `src/storage/persist.ts`. Tests: SWW-072 (`tests/unit/step011.test.ts`), plus all
older chains (v2→, v3→, v4→, v5→, v7→) now end at v9.

| Rule | Detail |
|---|---|
| Existing v7 path | unchanged (`MIGRATIONS[7]`), runs first for v7 learners |
| Existing v8 records | everything kept as is; only the two new `pair` fields are added |
| Current mission | stays the current attempt (not archived, not altered) |
| History | starts empty: **no historical attempt is invented** |
| Coverage | `earlier-attempts-unknown` if the learner had reached the mission (room, link, mission or Interact completed): an attempt replaced before the update cannot be recovered; otherwise `complete` |
| Idempotent | a state that already has both fields is only re-stamped v9; running v8→v9 twice gives identical output (tested) |
| Not touched | review schedules, vocabulary, responses, speaking evidence, recordings (IndexedDB), teacher store and assessments, privacy/withdrawal rules, storage keys |
| Deletion | "Erase my data" resets the whole state, history included (tested) |
| Storage | ≤ 20 summaries × ~0.5 KB; no audio or full-state copies |

## STEP 01.2: schema v9 → v10 (retention-aware history, GPT-F01)

**Why:** lifetime counts, hint totals and roles of attempts removed by the retention cap must survive, and a
cut history must say so. `pair.historyRetired` and a 4-value `historyCoverage` are added.

Code: `MIGRATIONS[9]` in `src/storage/persist.ts`. Tests: `tests/unit/step012.test.ts` ("schema v9 → v10 …"),
SWW-072 (v8 → v10), DATA-036 and all older chains (now end at 10).

| Situation | Result |
|---|---|
| v9 history with < 20 summaries | never cut: `historyRetired` = exact zeros, coverage unchanged |
| v9 history with 20 summaries | may have been cut by the v9 policy: coverage `truncated` (or `truncated-and-earlier-attempts-unknown`), `historyRetired = null` (unknown), lifetime scope `stored-attempts-only` |
| already v10 shape | only re-stamped (idempotent; tested twice) |
| stored summaries, current mission, vocabulary, reviews, recordings, teacher data | unchanged; nothing removed, nothing invented |

0.13.0 (schema 9) was never released, so the "20 summaries" case is not expected on learner devices; it is
handled conservatively anyway.

### STEP 01.2: v7 → v8 helper (GPT-F03)

`firstUnaidedFromRetrieve` no longer treats a missing `hintLevel` / `afterModel` as "no help": such a correct
answer becomes `null` (unknown). Supported builds always stored both fields (required by every schema since v3),
so reliable records migrate exactly as before; see `SWW-STEP01-2-CORRECTIONS.md`.
