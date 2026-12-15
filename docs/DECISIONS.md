# Project owner decision record

## Approved at APPROVAL GATE 01 (2026-12-15)

| ID | Decision | Approved |
|---|---|---|
| D1 | Standalone project with the Master Prompt stack; port ideas, not code, from SANOR-Quest | Yes |
| D2 | Private GitHub repository `sanor-word2world`; push at approval gates | Yes |
| D3 | Pass-and-play mechanic "Speak, then the listener confirms" (gap analysis §5.3) | Yes |
| D4 | Teacher dashboard MVP: same device + import of learner export files | Yes |
| D5 | Web Speech en-GB audio as prototype, with an audio manifest for recorded MP3s | Yes |
| D6 | Typographic logo + procedural 3D (no external artwork) for now | Yes (confirmed at Gate 02) |
| D7 | Real-time backend deferred to Phase 09 | Yes (confirmed at Gate 02) |

## Implementation defaults (accepted at Gate 01, used from the phase noted)

| Setting | Value | Phase |
|---|---|---|
| Notice exposure dwell | 5 s on the example sentence, or audio played | 04 |
| Recording maximum | 60 s | 08 |
| Pair code alphabet | excludes 0/O, 1/I/L | 06 |
| Retrieval set | 15 items (10 + 5 delayed revisits) | 05 |
| XP for correct after hint/retry | 50 % of full XP | 05 |

## Decisions made in Phase 02 (documented, low impact)

| Decision | Reason |
|---|---|
| No URL router; only `#teacher` is honoured | Spec §15.4: a URL must never unlock a stage. |
| Nickname optional, max 30 chars, control characters stripped, never in URLs | Spec §13, §17 data minimisation. |
| XP and stars shown in the stage-rail row instead of the top bar | On 320–375 px phones the top bar could not hold brand, map title, XP and three buttons without truncation. They remain always visible. |
| "MAP 01" label hidden visually below 420 px width (still read by screen readers) | Keeps "School Canteen" fully readable on small phones. |
| Headings receive focus on screen change but show no focus ring; all controls keep a visible ring | Screen-reader context without a confusing outline on non-interactive text. |
| Font: Lexend (Latin) + Noto Sans Thai, self-hosted | Offline support; Lexend was designed for reading proficiency. |

## Decisions made in Phase 03 (documented, low impact)

| Decision | Reason |
|---|---|
| Canteen built from code (procedural low-poly), no model files yet; the manifest keeps an optional `glb` slot per object with an error-boundary fallback | No licensed assets were supplied; zero download for models; spec §7.3 fallback rule is already exercised by a test. |
| Screen-space picking: a canvas tap selects the nearest object anchor within 48 px, not a ray hit on thin meshes | Generous touch targets for Grade 8 learners on small phones (spec §6.4, §8). |
| Render on demand only; stop when the tab is hidden | Battery and heat on mid-range phones (spec §7.2). |
| Lambert materials, no tone mapping, no shadow maps (blob shadows instead) | Cheapest lighting that keeps the flat brand colours exact. |
| Front cross beams of the canteen roof removed | They hid the students' heads from the default view. |
| Marker buttons show icons; the selected one also shows its English name tag | Names stay readable without covering the scene; every marker has an accessible name. |
| Highest camera tilt limited to 48° from vertical | Keeps the menu board visible under the awning. |
| Default camera distance grows on tall portrait stages (`defaultOrbitFor`); maximum zoom-out raised from 12 to 14 | Without it the drinks fridge and order tickets were off-screen on 393×852 and 412×915 phones. |
| Mission panel keeps a reserved height; on short portrait phones the selected-object card is one line | Selecting an object must not resize the 3D stage (markers jumped and keyboard focus was lost). |
| Selected object is "pinned" in the marker layout; sideways offsets are tried before clustering | Keeps the selected marker visible and focusable; fewer clusters on small screens. |
| `?assetFail=<id>` query flag and `window.__w2wDebug` | Test hooks only: the flag can only make one object use its fallback box; the debug object is read-only and contains no learner data. Review again before the Phase 10 release. |

## Gate 03 (2026-12-15)

Approved as presented: procedural canteen look, 249 KB gzip 3D chunk accepted for now, real-device testing later, merge to `main` and start Phase 04.

## Decisions made in Phase 04 (documented, low impact)

| Decision | Reason |
|---|---|
| A clue counts only after the meaning prediction is answered (a guess or "Not sure") | Spec: "tap … at least three relevant objects" **and** "make predictions"; a tap alone is not exploration. |
| Predictions are never shown as right/wrong in the canteen; the word card shows the check | Keeps Encounter about prior knowledge, not a quiz; no answer is revealed before Notice. |
| The first prediction is kept and cannot be changed | It is prior-knowledge evidence. |
| Prediction options: the correct Thai meaning + two other target words' meanings, fixed order per word | Same card after reload; answer not always first (unit test). |
| Exposure dwell 5 s counts only while the page is visible | Matches the Gate 01 default; a hidden tab is not reading. |
| Muted or failed audio does not count as listening; reading still completes a card | Honest evidence; no penalty for accessibility or device limits (spec §11, §16). |
| Speech requests an en-GB voice; if none exists, another English voice is used and named on screen and in the event | The spec prefers British English but a phone may not have it. |
| Evidence events in their own storage key, capped at 3,000 | A full Map 01 run is a few hundred events; keeps saves fast and under quota. |
| XP: 5 per explored clue, 10 for Encounter, 30 for Notice | Spec §11 "small XP" / "XP"; motivation only. |
| W03 clue uses "pieces" instead of "strips" | A2 vocabulary (content audit). |

## Gate 04 (2026-12-15)

Approved: vocabulary flow; W07 *order* stays (card teaches the verb, scene referent is the order ticket); synthesised en-GB audio for now (Thai native-speaker check and 20 recorded clips remain open); merge to main; start Phase 05.

## Decisions made in Phase 05 (documented, low impact)

| Decision | Reason |
|---|---|
| Retrieval set: each word once (10 primary items) + 5 revisits of words from the first part of the set, each with a different item type | Gate 01 default (15 = 10 + 5 delayed). "Delayed" here means later in the same session; review across days is Phase 07 (`review_scheduled`). |
| Primary item mix: meaning→word ×2, typed recall ×2, word→meaning ×2, word→object ×1, audio→word ×1, cloze ×2 | Covers every spec task type and includes productive recall. |
| The set is generated from a seed (session + round) and stored | Reload resumes the same item; "Practise again" makes a new round with a new order. Completion is recorded once. |
| Retrieval hint = one focused clue (first letter + length; or the Thai meaning; or the object picture) | Retrieval should stay retrieval; Build has the full L1–L3 ladder. |
| Feedback ladder: 1st wrong → say what the chosen answer means + clue; 2nd wrong → show the answer; the learner then gives it themselves | Spec §5 (model only after meaningful effort; retry after the model). |
| XP 10 for unaided first-try; 5 after hint, retry or model; +20 per stage | Gate 01 default 50%. "I can’t listen now" (no audio) still earns full XP. |
| Mastery dimensions set only by unaided first-try success: typed → `formRetrieved`; audio → `audioRecognised`; other types (and audio fallback) → `meaningRecognised` | Spec §10.3; one tap is never "mastered". |
| Typed answers stored only as a normalised a–z word (≤ 20 letters) or `other` | No free personal text in storage or evidence. |
| Build: one task per core pattern; B01 also accepts *rice and chicken*; B03 and B05 include one distractor token (*are*, *does*) | Accept valid variants; test a common grammar error. |
| Build "correctly built" = correct before the model was shown (hints allowed, recorded separately) | Spec §5 "record hints separately from correctness". |
| Fewer than 3 built at the end → model-only tasks come back once more | No dead end; the ≥ 3 rule still holds. |
| Typed recall needs the exact spelling (case, spaces and a final full stop ignored) | Form retrieval is the point of the item; feedback says to check spelling. |

## Gate 05 (2026-12-15)

Approved by "เริ่ม Phase 06": Retrieve and Build; item mix 2/2/2/1/1/2 + 5 revisits; exact spelling for typed recall; Build passes with ≥ 3 sentences built before the model; merge to main; start Phase 06.

## Decisions made in Phase 06 (documented; the first four are asked at Gate 06)

| Decision | Reason |
|---|---|
| **Round 1 uses the learner's own Customer card** (Personalise); **round 2 uses the spec §4.5 default card** (50 baht, no spicy food, noodle soup first, bottled water) for the partner | The partner did not make a card on this device. The default card keeps the locked §4.5 task as the shared baseline. |
| **The first choice is locked to noodle soup** (sold out today) on every card | Spec: the sold-out problem must happen. The learner personalises the plan-B meal, drink, spice, budget, card name and a note. |
| **Default drink = bottled water** for the §4.5 card | §4.5 gives a budget and constraints but no drink; water keeps the total at 30 and the change at 20 (scenario 6). |
| **"Show the answer" after 3 wrong listener picks** | No dead end. The turn is recorded as `revealed`, not as a correct confirmation, and earns 1 XP instead of 3. |
| 13-turn protocol T01–T13 covering the ten §4.7 functions; Customer speaks 7 turns, Vendor 6 | Each function happens at least once; availability, spice and change each need an answer from the other role. |
| Speak, then the listener confirms (D3): the speaker taps "I said it"; the listener picks what they heard from 3 options; totals and change options come from menu data | Evidence of an exchange without speech recognition. **It is not a speaking score** (spec §10.4); the screen says so. |
| Hint ladder per turn: L0 goal (+ Thai) → L1 key words → L2 sentence frame → L3 audio model | Spec §5. The L3 model uses **neutral examples** (other food, other numbers), never facts from either private card, so a hint cannot leak the information gap. |
| If the Vendor says the chosen meal is spicy and the card says "no spicy", the mission goes back to T05 to choose again; "available" at T04 skips the alternative turns | Real consequence for the spice check; no invalid order can finish. |
| The transaction is checked by `validateTransaction` from menu data at the end of each round (available, not spicy if needed, one drink, ≤ budget, payment ≥ total, correct change) | Spec §4.5 rules; failure codes are recorded in `mission_result_submitted`. |
| Interact completes only when **both players have done both roles** (2 rounds + swap) | Spec: both roles and a role swap before success (scenario 5). +1 star (motivation only). |
| Private cards live in component state only: unmounted when hidden, auto-hidden when the app goes to the background, no history entries; a "look away" step before any card or peek | Spec §8.2 hide-and-handoff. |
| Pair code: 6 characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`, 128-bit token with only its SHA-256 hash stored, 2-hour expiry, 5 wrong codes → 30 s lock, room closed when the mission ends | Gate 01 code alphabet; spec §8.3 security rules applied locally. |
| `PairRoomService` interface with `LocalPassAndPlayAdapter`; `RealtimePairAdapter` is a stub that refuses (`NOT_CONFIGURED`) | No cloud backend without separate authorisation (D7: Phase 09). |
| Free text (card name ≤ 20 letters, note ≤ 40 characters) is validated, rendered as text and kept only in local state; events record only whether it was given | Spec §17; no personal free text in evidence. "Make my card" stays disabled while a text field has an error. |
| XP: mission card 10 (first time), Personalise 20, speaking turn 3 (1 if revealed), Interact 30 | Same scale as earlier stages; motivation only. |
| Support / Core / Challenge differentiation (spec §8.5) **not implemented** in this phase | Not in PROMPT 06's list; proposed for Phase 07 or later (asked at Gate 06). |

## Gate 06 (2026-12-15)

Approved by the project owner ("ทำงานที่ค้างทั้งหมดได้เลยครับ"), with the proposed defaults: personal card in round 1 and the default card in round 2; default drink water; reveal after 3 wrong picks; Support/Core/Challenge deferred. Phase 06 merged into `main`.

## Decisions made in Phase 07 (documented; the first three are asked at Gate 07)

| Decision | Reason |
|---|---|
| **Review steps:** immediate (= Stage 3 Retrieve) → end of lesson → next day (+1 day) → day 3 (+2) → day 7 (+4), each gap counted from the previous review | Spec §10.2 lists immediate, next-day, three-day, seven-day. The gaps are read as days after the first lesson (1, 3, 7). |
| **The end-of-lesson review becomes due when Interact completes** | The lesson's language work ends with the mission; Transfer may happen later in the day. |
| **Only the first attempt of a review item counts** for scheduling; a wrong first attempt keeps the step and makes it due tomorrow | Unaided recall is what spacing measures; retries are still recorded. |
| **Changed details:** place, food, drink, budget, what is sold out, and the partner; the partner counts unless it is a classmate or the classroom; the learner's own Personalise budget is not a change; the sold-out item cannot be the order | PROMPT 07: at least two changed details. Map 01 already uses a classmate and two budgets. |
| **Evidence:** at least 4 talk-card steps, including ordering food and asking the price, plus the partner's confirmation tick | The two core functions of the task; self-report is labelled "not a speaking score". |
| **Classroom route = equal route:** same steps, same XP and star | Learners without a trusted partner at home must not lose rewards. |
| Rewards: +30 XP and +1 star for Transfer evidence; +20 XP and the reflection badge for the reflection, whatever the Can-do answers | Honest reflection must not change rewards. |
| Reflection is stored in `reflections` (max 20), not in rewards; the optional comment (≤ 120 chars) stays in state, events record only `commentProvided` | PROMPT 07 + spec §17. |
| Review events use stage `retrieve` with `mode: review`; a `review` screen is added (17 screens) | Reuses the Retrieve item types and feedback. |
| Word learning shown as seven dimensions (meaning, audio, form, used in a sentence, in interaction, in Transfer, retained after delay), never "mastered" | PROMPT 07. |
| Interaction word use is recorded from Phase 07 on; missions finished in 0.6.0 are not back-filled | No evidence exists to back-fill from without guessing. |
