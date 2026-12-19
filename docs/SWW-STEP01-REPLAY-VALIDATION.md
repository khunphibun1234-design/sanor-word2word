# SWW-STEP01 · Repeated Mission Validation (DATA-048, owner decision 03)

## 1. Replay architecture as found (build 0.13.0, before STEP 01.1)

| Question | Finding |
|---|---|
| How does the first mission begin? | Stage 6: Player 1 creates a pair room (`createPairRoom` locally, `createRemoteRoom` on two phones); the partner joins; `joinPairRoom` creates the mission (round 1: Player 1 = Customer locally; on two phones the server decides). |
| How is a completed mission stored? | `pair.mission` holds every round and turn; `mission.completedAt` is set; the local room is closed; a two-phone room closes with reason `completed`. |
| How does the learner replay a mission? | **No deliberate replay existed.** A second mission was reachable only by a narrow path: leave a two-phone room, choose "play on one device", create a new room. |
| Do previous rounds remain available? | Only for the current mission. Starting another mission set `pair.mission` to `null`: the earlier mission was **overwritten**. |
| Is role history cumulative? | No. The report read the current mission's `rolesDone`, so a new, unfinished mission could make the report show roles as not done (risk R3 in STEP 01). |
| Is the current role confused with a previous role? | Not inside one mission (DATA-015/016/040). Across missions the earlier one was lost. |
| Does a reload start a new attempt? | No: state is restored from storage; the same room and mission continue (DATA-043). |
| Does a reconnection start a new attempt? | No: the same server room and versioned view (DATA-023/024). |
| Does progress survive an update? | Yes, through the versioned migrations (v7→v8 in STEP 01). |

## 2. Concepts after STEP 01.1

| Concept | Identifier / storage |
|---|---|
| Learner | `learner.learnerId` (pseudonymous UUID) |
| Map | `map01-canteen` |
| Learning session | `session.sessionId` |
| **Mission attempt** | one pair room: `attemptId` = local `room.roomId` or two-phone `link.roomId`; current attempt in `pair.mission`, earlier ones summarised in `pair.history` |
| Round | `mission.rounds[0..1]` (round 2 = role swap, same attempt) |
| Turn | `rounds[].turns[]` (`turnId`, `seq`) |
| Submission attempt | `turns[].attempts[]` |
| Review session | `review.session` (unchanged) |

A player slot (p1/p2) belongs to one attempt only: the same learner can be Player 2 in one attempt and
Player 1 in the next (SWW-071). Nothing assumes a learner is permanently Player 1, Customer or Vendor.

## 3. What changed (smallest in-scope correction)

* **Schema v9**: `pair.history` (max 20 summaries, the first always kept) and `pair.historyCoverage`.
  A summary holds counts and codes only (no turn text, no names): status (`completed`/`abandoned`), mode,
  learner player, rounds played, roles completed by the learner's player, learner turns (finished,
  understood, understood first time without a hint), learner hints, partner hints (apart), target words
  credited. About 0.5 KB per attempt: no audio, no full state copies.
* **`replayMission()`** (store) + a "Play the Lunch Mission again" button on the mission-complete screen.
  Allowed only after a finished mission or a closed two-phone room; it archives the attempt and clears
  the room so a new one can be made. Nothing else is reset (stages, words, reviews, XP, stars).
* Archiving also happens when a closed two-phone room is left for one phone (an unfinished attempt is kept
  as `abandoned`; an attempt with no activity at all has no evidence and is not kept).
* Event `mission_attempt_archived` (codes and counts only).
* Report (still version 2; new optional field): `missions { coverage, attempts[], firstAttemptId,
  latestStartedAttemptId, latestCompletedAttemptId, best }`. `roles` = cumulative over attempts.
  `hints.interact` / `interactPartner` = summed over attempts, own and partner apart.
* CSV (appended): `mission_attempts`, `mission_attempts_completed`, `mission_history_coverage`.
* Erase my data removes the history with the rest of the state (tested).

## 4. First, latest and best

| View | Definition |
|---|---|
| First attempt | the oldest attempt kept (`firstAttemptId`); always kept even when the history is full |
| Latest started | the newest attempt, which may still be in progress (`latestStartedAttemptId`) |
| Latest completed | the newest completed attempt (`latestCompletedAttemptId`); an unfinished new attempt never replaces it |
| Best | defined for ONE metric only: learner turns understood first time without a hint (`best.metric = learnerTurnsUnaided`), among completed attempts; reported with its attempt id; never merged with other attempts' values; not a research outcome by default |

**Mission replay vs vocabulary practice.** Replaying the Lunch Mission does not repeat vocabulary practice,
so it never creates a new vocabulary result: first-attempt word results stay exactly as they were
(asserted in DATA-048). Repeating vocabulary practice is the Retrieve "replay" (a new round; per-word first
results kept, DATA-048 earlier case). Repeating the complete learning cycle is **not supported** by the
current application (no reset that keeps history); documented, not built.

## 5. Tests (real store actions; `tests/unit/step011.test.ts`, E2E `interact.spec.ts`)

| ID | Sequence | Result |
|---|---|---|
| DATA-048 (with SWW-066/067/068/070) | learner → first mission (guest hints in round 1, learner hint in round 2) → capture → save + reload → deliberate replay → partial round 1 (current role Customer for P1, report: latest started = new, latest completed = first, roles still both done) → finish → first mission summary identical, first word results unchanged, partner hints apart, guest's "water" never credited → report → teacher import (newer replaces older) → CSV agrees | PASS |
| SWW-069 | finished mission → replay → two turns → reload: first attempt still `completed`, current `in-progress`, latest completed = first | PASS |
| SWW-071 (simulated remote) | A hosts (B = p2), B asks hints; both replay; B hosts the second room (B = p1): B's history `[p2 completed, p1 completed]`, A's `[p1, p2]`; hints own/partner mirror exactly | PASS |
| abandoned (simulated remote) | second remote mission, partner leaves after 3 turns, learner continues on one phone → `['completed','abandoned']` | PASS |
| reconnection (simulated remote) | drop and resume twice inside the second mission → still `['completed','in-progress']` | PASS |
| replay guard | refused while a one-device mission is unfinished; after it, cycle/rewards/vocabulary/review/responses/speaking unchanged | PASS |
| history cap + erase | 22 attempts → 20 kept, first kept, no duplicates; erase empties it | PASS |
| SWW-072 | v8 learner with a finished mission → v9: `earlier-attempts-unknown`, no attempt invented, mission/review/vocabulary identical; second migration identical | PASS |
| SWW-075 | assessment saved → replay → newer report imported: assessment kept with the same learner, session and attempt type | PASS |
| E2E (6 viewports) | full local mission in the browser → Transfer → back to the mission → "Play the Lunch Mission again" → pair intro; saved history `[completed, 2 rounds, p1]`; stars and stage kept; one archive event | see QA Results |

## 6. Limitations

* An attempt replaced **before** this update (only possible through the narrow two-phone path) cannot be
  recovered; such learners are marked `earlier-attempts-unknown`.
* The teacher's rubric is linked to the learner, session and first/latest assessment, not to a mission attempt.
* Abandoning an unfinished **one-device** mission is not offered by the app (only two-phone rooms can be left).
* Live two-device replay against the real backend: NOT TESTED (simulated only).
