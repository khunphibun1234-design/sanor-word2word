# SWW-STEP01 · Data Dictionary

Fields of the learning evidence for Map 01 that STEP 01 added, corrected or re-defined, plus the
existing fields they are read with. Learner report version **2**, persisted schema **v8**, build **0.13.0**.

Conventions

* **Unit**: W = one of the 10 target words · I = one Retrieve item (15 per round) · T = one of the 6
  sentence tasks · Tn = one mission turn · L = the learner (whole map).
* **Owner**: *learner* = the registered learner of this device; *partner* = the other player (a guest on
  one device, the other learner on two devices); *pair* = both together.
* **Missing**: what a reader sees when a value is absent. "unavailable" = the file was made by a build
  that did not record it (report version 1). `null` = unknown (never invented).

## A. Persisted state (on the learner's device)

| Field | Type | Meaning | Unit | Owner | Source event | Calculation rule | Assistance affects it? | Optional | Missing-value behaviour | Historical limitations | Report destination |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `vocabulary[w].firstRetrievalCorrect` | boolean \| null | First answer ever given for the word was right | W | learner | `retrieval_answered` | Set once at the first attempt in any Retrieve/review item, never overwritten | No (right after a hint still counts as right) | no | null = never attempted (not wrong) | none | `retrieval.firstCorrect` |
| `vocabulary[w].firstRetrievalUnaided` **(new)** | boolean \| null | First answer was right with **no hint and no model** | W | learner | `retrieval_answered` | Set once, with `firstRetrievalCorrect`: `attempt 1 && correct && hintLevel 0` | Yes: any hint → false | no | null = never attempted, or unknown for a migrated learner | Migrated from v7: derived from the stored round-1 Retrieve record; null when the record was replaced by a replay | `retrieval.firstUnaided` / `firstUnaidedKnown` |
| `vocabulary[w].latestRetrievalCorrect` | boolean \| null | Newest answer for the word was right | W | learner | `retrieval_answered` | Overwritten on every attempt | No | no | null = never attempted | none | `retrieval.latestCorrect` |
| `vocabulary[w].meaningRecognised / audioRecognised / formRetrieved` | boolean | Mastery dimensions (spec §10.3) | W | learner | `retrieval_answered` | Only an unaided first-attempt success of the matching item type | Yes: never set by an assisted answer | no | false | none | `words.dimensions` |
| `vocabulary[w].sentenceUseCount` | int | Correct sentences using the word, before the model | W | learner | `build_submitted` | `correct && !afterModel` | Yes: after-model answers excluded; hinted answers included | no | 0 | none | `words.dimensions.usedInSentence` |
| `vocabulary[w].interactionUseObserved` **(re-defined)** | boolean | The word was in a Lunch Mission line **the learner said** and the partner understood | W | learner | `speaking_turn_marked` | Only turns whose speaker player = the learner's player; correct, not revealed; words by `turnWords` (T03/T05/T08 menu item, T06 "spicy", T12 "change") | No (a hinted turn still counts) | no | false | v7 values: recomputed from the stored mission; kept and marked `legacy-unverified` when no mission is stored | `words.dimensions.usedInInteraction` |
| `vocabulary[w].transferUseObserved` **(re-defined)** | boolean | The word is in **the learner's own line** of a Transfer step the pair said they did | W | learner (self-report, partner confirmed) | `transfer_evidence_added` | `wordsUsed(talkCard(details), functionsDone)`; partner lines contribute nothing | No | no | false | v7 values recomputed from stored Transfer evidence | `words.dimensions.usedInTransfer` |
| `vocabulary[w].retainedAfterDelay` | boolean | Right on the first attempt, unaided, in a review a day or more later | W | learner | `review_answered` | Delayed steps only (Day 1/3/7), unaided only | Yes: assisted → not retained | no | false | none | `review.retainedWords` |
| `review.words[w].reviews[].correct` **(re-defined)** | boolean \| null | Outcome of one review step | W | learner | `review_scheduled` | Immediate step = the word's `firstRetrievalUnaided`; later steps = unaided first answer of that review | Yes | no | null = unknown | v7 immediate entries were all `true` (fabricated); v8 replaces them with the derived value or null | not reported directly |
| `retrieve.records[i].attempts[]` (`hintLevel`, `afterModel`) | object[] | Every attempt on a Retrieve item | I | learner | `retrieval_answered`, `hint_requested` | as recorded | — | no | empty = not answered (not wrong) | Only the current round is kept; a replay replaces it | `retrieval.items`, `hints.retrieve` |
| `build.records[t].attempts[]` (`hintLevel`, `afterModel`) | object[] | Every attempt on a sentence task pass | T | learner | `build_submitted`, `hint_requested` | as recorded | — | no | empty = not attempted | none | `build.*`, `hints.build` |
| `pair.mission.rounds[].turns[]` (`speaker` role, `hintLevel`, `attempts`, `revealed`) | object[] | Every mission turn | Tn | speaker player | `speaking_turn_marked`, `hint_requested` | Speaker player = `playerFor(round, role)` | — | no | — | Lost when the learner chooses "play on one device" after a remote room | `roles`, `hints.interact/interactPartner` |
| `pair.mission.rolesDone[p]` | {customer, vendor} | Roles each **player** completed | L per player | p1 / p2 | mission completion | per player, never per device | No | no | — | none | `roles` (learner's player only) |
| `responses[]` (mission part) **(re-defined)** | object[] | The learner's own listener answers | Tn | learner | `speaking_turn_marked` | Stored only when the learner was the **listener**; the guest's answers are not stored as the learner's | — | no | — | v7 one-device responses may include the guest's answers; not removed (no erasure), documented | not reported |
| `evidenceAudit` **(new, optional)** | object | What the v8 migration could and could not verify | L | learner | migration v7→v8 | see Migration doc | — | yes | absent = created at v8+, all values recorded under corrected rules | — | `evidenceAudit` |

## B. Learner report (JSON export, `reportVersion: 2`)

All version-1 fields are unchanged and still present. New fields are optional in the schema (so version-1
files still import) and **required** when `reportVersion` is 2.

| Field | Type | Meaning | Unit | Owner | Calculation rule | Assistance | Optional | Missing (v1 file) | Dashboard / CSV |
|---|---|---|---|---|---|---|---|---|---|
| `retrieval.firstCorrect` | int /`attempted` | First answer right (help allowed) | W | learner | count of `firstRetrievalCorrect` | included | no | — | `retrieval_first_correct` |
| `retrieval.firstUnaided` **new** | int | First answer right without help | W | learner | count of `firstRetrievalUnaided === true` | excluded | v1: yes | "unavailable" | `retrieval_first_unaided` = `firstUnaided/firstUnaidedKnown` |
| `retrieval.firstUnaidedKnown` **new** | int | Words whose help history is known | W | learner | count of non-null `firstRetrievalUnaided` | — | v1: yes | "unavailable" | denominator above |
| `retrieval.items` **new** | {total, firstCorrect, firstUnaided} | Current Retrieve round, per item (15) | I | learner | attempt 1 of each item | firstUnaided excludes hints/model | v1: yes | "unavailable" | `retrieval_items_first_correct`, `retrieval_items_first_unaided` |
| `build.firstUnaided` **new** | int /`attempted` | Pass-1 first attempt right, no hint | T | learner | `a0.correct && hintLevel 0 && !afterModel` | excluded | v1: yes | "unavailable" | `sentence_first_unaided` |
| `build.beforeModel` **new** | int | Pass 1 finished correctly before the model appeared | T | learner | closing attempt `!afterModel` | hints allowed | v1: yes | "unavailable" | `sentence_before_model` |
| `build.afterHint` **new** | int | …of which with at least one hint | T | learner | closing attempt `hintLevel > 0` and `!afterModel` | — | v1: yes | "unavailable" | `sentence_after_hint` |
| `build.afterModel` **new** | int | Finished only after the model was shown | T | learner | closing attempt `afterModel` | not independent | v1: yes | "unavailable" | `sentence_after_model` |
| `hints.interact` **re-defined** | int | Hints the **learner** asked for in the mission | Tn | learner | sum of `hintLevel` on turns the learner's player spoke | — | no | v1: may include partner hints | `hints_mission_own` (v1: "unavailable") |
| `hints.interactPartner` **new** | int | Hints the partner asked for (pair-level, not in `total`) | Tn | partner | sum on the other player's turns | — | v1: yes | "unavailable" | `hints_mission_partner` |
| `hints.total` | int | retrieve + build + interact + transfer (learner only) | L | learner | sum | — | no | v1: may include partner hints | `hints_requested` |
| `roles` **corrected** | {customer, vendor} | Roles the learner's own player completed | L | learner | `rolesDone[learnerPlayer]` | — | no | v1 remote Player 2 files may show Player 1's roles | `customer_role_completed`, `vendor_role_completed` |
| `transfer.talkCardUsed` **new** | boolean | The model lines (talk card) were shown before the evidence | L | learner | stored evidence flag, else `sentencesShown` | marks model support | v1: yes | "unavailable" | `transfer_talk_card_used` |
| `pair` **new** | {mode, learnerPlayer} | One device (`local`) or two (`realtime`); which player the learner was | L | learner | `pairModeOf`, `learnerPlayerOf` | — | v1: yes | "unavailable" | `pair_mode`, `learner_player` |
| `evidenceAudit` **new** | object \| null | Migration provenance (null = recorded under corrected rules) | L | learner | copy of state `evidenceAudit` | — | yes | "unavailable" | `evidence_origin` |
| `speaking.*` | unchanged | Evidence modes, recording status, peer checks | L | learner | unchanged | — | no | — | `speaking_evidence`, `recording_status` |
| (teacher) rubric | unchanged | 4 dimensions × 1–4, total 16; criterion ≥ 11 with Interaction and Task Achievement ≥ 2 | L | teacher assessment of the learner | teacher device only | — | — | empty cells + "not assessed" | `first_*`, `latest_*`, `meets_lesson_criterion` |

## C. Evidence event payload additions (local event log)

| Event | Added keys | Meaning |
|---|---|---|
| `hint_requested` (interact) | `player`, `evidenceOwner` (`learner` \| `partner`) | Which player asked; whether it is the learner's own help |
| `speaking_turn_marked` | `learnerPlayer`, `learnerRole` (`speaker` \| `listener`) | The learner's player on this device and their part in the turn |

No new free text, names, audio or tokens are logged.

## D. STEP 01.1 additions (schema v9, report version 2 unchanged, build 0.13.0)

| Field | Type | Meaning | Unit | Owner | Calculation | Assistance | Optional | Missing-value behaviour | Historical limitations | Destination |
|---|---|---|---|---|---|---|---|---|---|---|
| support status (derived, not stored) | enum | Provisional formative band (owner decision 01) | L over 10 W | learner | `classifySupport` with `MAP01_SUPPORT_RULE` from `retrieval.attempted / firstUnaidedKnown / firstUnaided` | unaided only; accessibility support ≠ help | — | incomplete or unknown → "Not Enough Data"; v1 file → "Unavailable" | legacy unknown history → Not Enough Data | report page, dashboard, print list, CSV `support_status` |
| `pair.history[]` | object[] (≤ 20) | Summaries of ended mission attempts | attempt | learner (own player); partner hints apart | archived when a replay starts or a closed two-phone room is left | — | no (may be empty) | empty = no ended attempt | attempts replaced before v9 are not recoverable | report `missions.attempts` |
| `pair.historyCoverage` | enum | `complete` / `earlier-attempts-unknown` | L | learner | migration v8→v9: learners who had reached the mission → unknown | — | no | — | — | report `missions.coverage`, CSV `mission_history_coverage` |
| report `missions` | object | All kept attempts + current; first, latest started, latest completed, best (one metric) | attempt | learner | `historyView(history, currentAttemptOf(pair))` | `learnerTurnsUnaided` = first try, no hint | optional in v2 | older file → CSV "unavailable" | as above | dashboard (via CSV), report page note |
| report `roles` **re-defined** | {customer, vendor} | Roles completed by the learner's own player in ANY kept attempt | L | learner | OR over attempts | — | no | — | earlier overwritten attempts unknown | CSV role columns |
| report `hints.interact` / `interactPartner` **re-defined** | int | Own / partner mission hints over all kept attempts | Tn | learner / partner | sums over attempts | — | — | — | — | CSV `hints_mission_own/partner` |

## E. CSV column verification (STEP 01 + STEP 01.1)

All columns are appended after `report_generated_at`; no existing column was renamed or moved. Values come
from the learner's own report. "Cumulative" = over the learner's whole record on that device;
"current round" = the stored Retrieve round only.

Missing-value words: `unavailable` = the build that made the file did not record it · `not attempted` =
denominator 0 · `unknown` = attempted, help history not known · `not started` = no mission yet · empty cell =
not assessed (rubric columns, unchanged). A real zero is written as a number (`0`, `0/10`). `false` = a
recorded "no".

| # | Column | Type | Meaning | Calculation | Missing | Owner | Scope |
|---|---|---|---|---|---|---|---|
| 1 | `report_version` | int | Report format | 1 or 2 | — | — | file |
| 2 | `retrieval_first_unaided` | "n/d" | Words right first time without help, out of words with known help history | `firstUnaided/firstUnaidedKnown` | unavailable · not attempted · unknown | learner | cumulative (first ever) |
| 3 | `retrieval_items_first_correct` | "n/d" | Items right on attempt 1 (help allowed) | over `retrieval.items.total` (all items of the round, including any not reached yet; use `retrieval_first_correct` for the per-word view) | unavailable · not attempted | learner | current round |
| 4 | `retrieval_items_first_unaided` | "n/d" | Items right on attempt 1, no hint/model | over items total | unavailable · not attempted | learner | current round |
| 5 | `sentence_first_unaided` | "n/d" | Tasks right on pass-1 attempt 1, no hint | over tasks attempted | unavailable · not attempted | learner | first pass |
| 6 | `sentence_before_model` | "n/d" | Pass 1 finished before the model | over tasks attempted | unavailable · not attempted | learner | first pass |
| 7 | `sentence_after_hint` | "n/d" | …of which with a hint | over tasks attempted | unavailable · not attempted | learner | first pass |
| 8 | `sentence_after_model` | "n/d" | Pass 1 finished only after the model | over tasks attempted | unavailable · not attempted | learner | first pass |
| 9 | `hints_mission_own` | int | Hints the learner asked in mission turns they spoke | sum over attempts | unavailable (v1) | learner | cumulative over attempts |
| 10 | `hints_mission_partner` | int | Hints the partner asked (pair-level, not in `hints_requested`) | sum over attempts | unavailable | partner | cumulative over attempts |
| 11 | `transfer_talk_card_used` | boolean | Model lines shown before Transfer evidence | stored flag | unavailable | learner | per Transfer |
| 12 | `pair_mode` | code | `local` / `realtime` for the current attempt | — | unavailable · not started | learner | current attempt |
| 13 | `learner_player` | code | `p1` / `p2` in the current attempt | — | unavailable · not started | learner | current attempt |
| 14 | `evidence_origin` | text code | `recorded` or `migrated-v7 …` audit | — | unavailable | learner | record |
| 15 | `support_status` | text | Provisional band (decision 01) | `classifySupport` | Not Enough Data · Unavailable | learner | cumulative (first ever) |
| 16 | `support_rule` | code | Rule id used for column 15 | `MAP01_SUPPORT_RULE.ruleId` | unavailable | — | file |
| 17 | `mission_attempts` | int | Mission attempts kept (incl. the current one) | `missions.attempts.length` | unavailable | learner | cumulative |
| 18 | `mission_attempts_completed` | int | …of which completed | count `status = completed` | unavailable | learner | cumulative |
| 19 | `mission_history_coverage` | code | `complete` / `earlier-attempts-unknown` | from state | unavailable | learner | record |

Existing column note: the old columns `retrieval_first_correct` etc. still write `0/0` when nothing was
attempted (unchanged, to keep existing spreadsheets working); read `0/0` as "not attempted".

## F. STEP 01.2 fields and columns (SWW-DEV-001B)

### F.1 State (schema 10)

| Field | Type | Meaning | Missing / unknown |
|---|---|---|---|
| `pair.historyCoverage` | `complete` · `truncated` · `earlier-attempts-unknown` · `truncated-and-earlier-attempts-unknown` | What the stored history accounts for | — |
| `pair.historyRetired` | `{attempts, completed, abandoned, learnerHints, partnerHints, roles}` or `null` | Lifetime totals of attempts whose summaries the retention cap removed | `null` = unknown (v9 history at the cap) |

### F.2 Report (version 2, optional additions)

| Field | Meaning | Scope |
|---|---|---|
| `retrieval.items.attempted` | items with ≥ 1 submitted answer | current Retrieve round |
| `retrieval.items.unanswered` | total − attempted | current round |
| `retrieval.items.latestCorrect` | items whose latest submission is right | current round |
| `missions.coverage` | 4 values above | — |
| `missions.stored` | detailed summaries in `attempts` (incl. current) | stored |
| `missions.removedByRetention` | summaries removed by the cap; `null` = unknown | lifetime |
| `missions.lifetime.scope` | `all-attempts` · `since-history-began` · `stored-attempts-only` | — |
| `missions.lifetime.started/completed/abandoned/inProgress` | attempt counts; completed + abandoned + inProgress = started | lifetime |
| `missions.lifetime.learnerHints/partnerHints` | equal to `hints.interact` / `hints.interactPartner` | lifetime |

`roles`, `hints.interact`, `hints.interactPartner` and `missions.best` are lifetime values (scope in
`missions.lifetime.scope`).

### F.3 CSV columns appended in STEP 01.2 (positions 53–65; nothing before moves)

| Column | Type | Meaning / calculation | Missing | Owner | Cumulative? |
|---|---|---|---|---|---|
| `retrieval_items_attempted` | "n/total" | completion progress | `unavailable` | learner | current round |
| `retrieval_items_unanswered` | integer | total − attempted | `unavailable` | learner | current round |
| `retrieval_items_latest_correct` | "n/attempted" | latest accuracy | `not attempted` / `unavailable` | learner | current round |
| `retrieval_items_first_accuracy_pct` | "60.00" | firstCorrect / attempted × 100 | `not attempted` / `unavailable` | learner | current round |
| `retrieval_items_progress_pct` | "66.67" | attempted / total × 100 | `unavailable` | learner | current round |
| `retrieval_items_status` | text | not started · incomplete · complete · unavailable | — | learner | current round |
| `mission_attempts_abandoned` | integer | lifetime abandoned | `unavailable` | learner | lifetime |
| `mission_attempts_in_progress` | 0/1 | current unfinished attempt | `unavailable` | learner | — |
| `mission_attempts_stored` | integer | detailed summaries in the file | `unavailable` | learner | stored |
| `mission_attempts_removed_by_retention` | integer or `unknown` | removed by the cap | `unavailable` | learner | lifetime |
| `mission_lifetime_scope` | text | time scope of the lifetime counts | `unavailable` | — | — |
| `mission_best_unaided_turns` | integer or `no completed attempt` | lifetime best for the one metric | `unavailable` | learner | lifetime |
| `data_consistency` | `consistent` or `inconsistent: …` | cross-field check result | — | — | — |

### F.4 Columns whose meaning changed in STEP 01.2 (controlled revision; 0.13.0 never released)

| Column | Before (01.1) | Now |
|---|---|---|
| `retrieval_items_first_correct` | firstCorrect / **total** (e.g. 1/15) | firstCorrect / **attempted** (1/1); `unavailable` without `attempted` |
| `retrieval_items_first_unaided` | firstUnaided / total | firstUnaided / attempted |
| `mission_attempts` | attempts listed in the file | **lifetime** started attempts; `unavailable` without lifetime counts |
| `mission_attempts_completed` | completed attempts listed | **lifetime** completed |
| `hints_mission_own` | sum over listed attempts | lifetime learner hints (incl. removed attempts) |
| `support_status` | 7 values | adds `Data inconsistent — review required` |

## G. STEP 01 closure (GPT-F05): numeric limits in the report

| Field | Limit |
|---|---|
| `hints.interact`, `hints.interactPartner`, `hints.total` | non-negative safe integer (lifetime; was 999 / 999 / 4000) |
| `hints.retrieve`, `hints.build`, `hints.transfer` | 999 (bounded by the current round) |
| `missions.lifetime.started/completed/abandoned/learnerHints/partnerHints`, `missions.removedByRetention` | non-negative safe integer |
| `motivation.xp` | non-negative safe integer (was 100,000) |

CSV columns `hints_mission_own`, `hints_mission_partner` and `hints_requested` write the exact value (XP is not in the CSV).
