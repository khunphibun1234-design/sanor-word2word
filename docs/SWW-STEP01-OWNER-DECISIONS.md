# SWW-STEP01 · Owner Decisions (SWW-DEV-001A, STEP 01.1)

The three decisions left open by STEP 01 were approved by the project owner in SWW-DEV-001A and
implemented locally in STEP 01.1. Nothing here is a validated research criterion.

## Decision 01: unaided performance and learner support (provisional)

**Purpose:** formative support only, used to suggest extra practice. It is **not** a validated achievement
criterion, a CEFR level, a diagnosis, a permanent label or a grade. A learner is never blocked, and never
loses access, XP or stars, because of a band or because they asked for help.

| Unaided first-attempt words (of 10) | Status |
|---|---|
| 9–10 | Highly Independent |
| 8 | Independent |
| 6–7 | Developing |
| 4–5 | Needs Support |
| 0–3 | Needs More Support |
| incomplete or unknown evidence | Not Enough Data |
| file from a build that did not record help (report v1) | Unavailable |

Practice threshold: 80% (below it → "more practice suggested" flag in the Teacher Dashboard).

**Rules as implemented**

* Unit = the 10 unique target words of Map 01 (never the 15 practice items). Evidence per word = its
  **first** retrieval attempt ever; a revisit, retry or review never replaces it.
* Unaided = right on that first attempt with no hint and no model (the model only appears after two wrong
  answers, so a first attempt is never after the model).
* Accessibility support is not instructional help: audio fallback to text, audio replay and larger text do
  not change `hintLevel`, so they never make an answer "aided" (unit test in `step011.test.ts`).
* A complete classification needs all 10 words attempted **and** a known help history for all 10. Otherwise
  "Not Enough Data", with the known counts and what is missing shown separately (for example
  "6/6 known · 4 not attempted", "8/8 known · 2 unknown"). Unknown legacy history is never counted as
  unaided or as aided. "Not Enough Data" is never a support flag.

**Where it lives**

* Thresholds: `src/missions/map01-canteen/support.ts` (`MAP01_SUPPORT_RULE`, `ruleId: map01-provisional-v1`).
* Logic: `src/learning/support/supportStatus.ts` (`classifySupport`, `unaidedText`, `SUPPORT_LABEL`), pure and
  map-independent; bands are **percentages** of the map's word count, so a map with another number of words
  uses the same rule without new denominators.
* Used by: `supportOf(report)` in `src/report/report.ts` → report page, Teacher Dashboard table and print
  list, CSV (`support_status`, `support_rule`), dashboard "needs support" flag.

**How to change the thresholds later:** edit `MAP01_SUPPORT_RULE` only (bands `minPercent`, `practicePercent`)
and change `ruleId` (for example `map01-provisional-v2`) so exported CSV rows say which rule was used. No UI
file holds a threshold. No teacher configuration screen was added (out of scope).

**Change to an existing rule:** the dashboard "needs support → words" flag used "fewer than half right on the
first try (help allowed)". It now uses the complete unaided record below 80%. A version-1 file (no unaided
record) is no longer flagged on words; its status reads "Unavailable".

## Decision 02: Teacher Dashboard unaided column

The learner table now has four separate word columns: **First Attempt**, **Unaided**, **Latest**, **Support
Status** (replacing the single "Recall first / latest" column). Each header has a tooltip and the same text
is shown as a visible legend under the table:

* First Attempt: right on the first submission for each word (a hint before it is allowed).
* Unaided: right on the first submission with no hint and no model; unknown is never shown as 0.
* Latest: right on the most recent submission for each word.
* Support Status: provisional, from the Unaided result over all 10 words; for planning practice only.

Incomplete records show the real denominator and what is missing ("6/6 · 4 not attempted"); version-1 files
show "Unavailable". Status is always text (no colour-only signal). The table keeps its existing scrolling
region, so the added columns stay usable on desktop, tablet, landscape phones and larger text (E2E on six
viewports with axe). The printable class list shows "Words first · unaided · latest" and "Support Status".

## Decision 03: repeated mission attempts and role history

See `SWW-STEP01-REPLAY-VALIDATION.md` for the architecture and tests. In short:

* One mission attempt = one pair room (id = room id). Round 1 and round 2 (the role swap) belong to the same
  attempt. A reload or reconnection keeps the same room, so it never starts an attempt.
* A deliberate replay ("Play the Lunch Mission again" after a finished mission, or leaving a closed two-phone
  room) keeps a compact summary of the finished/left attempt in `pair.history` (schema v9) and starts a new
  room = new attempt.
* Report `roles` = roles the learner completed in **any** kept attempt (cumulative), each from the learner's
  own player in that attempt. Mission hints are summed over attempts, own and partner apart.
* First attempt, latest started, latest completed and the best attempt for **one** defined metric
  (`learnerTurnsUnaided`) are named separately; values are never merged across attempts.
