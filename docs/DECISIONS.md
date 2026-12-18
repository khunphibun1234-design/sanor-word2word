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

## Gate 07 (2026-12-15)

Approved by the project owner ("อนุญาตให้ merge Phase 07 เข้า main แล้วเริ่ม Phase 08 ครับ"). The proposed defaults were taken as accepted: review steps +1/+2/+4 days with the end-of-lesson review opening when Interact completes; the changed-details rules; evidence needs ≥ 4 steps incl. ordering food and asking the price, plus the partner's confirmation. Phase 07 merged into `main`.

## Decisions made in Phase 08 (documented; the first five are asked at Gate 08)

| Decision | Reason |
|---|---|
| **Rubric descriptors** (4 dimensions × 4 levels, `src/assessment/rubric.ts`) written for the Lunch Mission | Spec §12 names the dimensions and 16 points but not the wording. **Developer draft: needs expert review.** |
| **Criterion** "meets the speaking target" = total ≥ 11/16 **and** Interaction ≥ 2 **and** Task achievement ≥ 2 | Shown as a project specification, not a validated cut score. Used only for the "needs support" filter. |
| **Needs support** (developer rule): first-attempt retrieval < half (when all attempted), first-attempt sentences < half (when all attempted), latest rubric below the criterion, or the target Can-do = "Not yet" | A filter that helps the teacher look; it never changes a score. |
| **Teacher PIN**: 4–8 digits on the device, salted SHA-256, 5 wrong → 30 s lock; being unlocked is never stored | D4 (same device + imported files). A simple lock for shared devices, not an account; stated on screen. |
| **Recording consent wording**: optional; only if the teacher says the school allows it; stays on this device; max 60 s; listen/delete/redo; Thai line | Spec §17 needs institution/guardian procedures: the app cannot check them, so it tells the learner to ask the teacher. |
| Speaking evidence opens after Interact completes (screen `speaking`, 18 screens; new gate kind `completed`, error `STAGE_NOT_DONE`) | Evidence is about the Lunch Mission conversation. |
| Peer checklist: ≥ 2 of 4 observable items, plus the learner's own confirmation that the partner ticked them | Keeps the checklist meaningful without making it a test. |
| Re-recording replaces the previous recording (the old audio is deleted); max 10 evidence items | One current recording per learner; storage stays small. |
| Refusing or withdrawing consent deletes all recordings at once | Spec §17 "allow deletion". |
| Evidence gives **no XP** and does not complete any stage | PROMPT 08: separate XP, mission completion and speaking assessment. |
| Report file: progress numbers, ids and yes/no only; no free text, no audio, no card name; nickname only if the learner ticks "show my nickname" | Spec §17 data minimisation. |
| Teacher data (`sanor-word2world:teacher`) is separate from learner data and is not erased by the learner's "Erase my data"; the teacher has their own erase | A learner on a shared device must not delete a teacher's scores. |
| Roles in the report come from round 1 (`pair.mission.rolesDone.p1`) | The report belongs to Player 1, whose device it is. |
| 4 new event names: `recording_consent_changed`, `speaking_evidence_added`, `speaking_evidence_deleted`, `learning_report_exported` (40 total) | Spec §14 has no events for these actions; payloads are ids, numbers and true/false only. |
| Teacher Dashboard is lazy-loaded (6.5 KB gzip) | Learners never download it unless `#teacher` is opened. |

## Gate 08 answers (2026-12-15)

The project owner accepted: (1) the rubric descriptors as a draft; (2) the criterion ≥ 11/16 with Interaction ≥ 2 and Task achievement ≥ 2; (3) the needs-support rule (first-attempt retrieval < half, first-attempt sentences < half, latest speaking score below the criterion, or the target Can-do = "Not yet"); (4) the teacher PIN as a simple device lock, not an account.
(5) Recording consent: the owner first wrote "อัดเสียงได้เลยครับ ไม่ต้องขออนุญาต"; after the options were explained (PROMPT 08 and spec §17 require explicit permission) the owner chose **option C**: the teacher turns recording on per device in the Teacher Dashboard (behind the PIN) once the school / guardian procedure allows it; the learner then taps Yes once on that device. Merge into `main` approved ("อนุญาตให้ merge branch phase-08-assessment-dashboard เข้า main เลยครับ").

| Option C detail | Reason |
|---|---|
| Separate key `sanor-word2world:recording-approval` {approvedAt, assessorId}; damaged data counts as off | The learner screen does not need to load the teacher code. |
| Without approval: no consent button and no recorder; "Recording is off on this device"; the store also refuses (`NOT_APPROVED`) | The rule holds even if the screen is bypassed. |
| Learner's "Erase my data" keeps the approval; the teacher's "Erase teacher data" removes it | It is the teacher's device setting. |
| Turning approval off blocks new recordings; recordings already made stay until the learner deletes them (the delete link stays visible) | A teacher setting does not silently delete a learner's data. |
| The learner's Yes/No is still asked once per learner on the device, and can be withdrawn (which deletes the recordings) | Spec §17: the learner can still say no, and recordings can be deleted. |

## Phase 09 approvals (2026-12-15)

The project owner explicitly authorised a backend ("เริ่ม Phase 09 ได้เลยครับ และอนุมัติเรื่อง backend อย่างชัดเจนครับ"), then approved the proposal: (1) a new Supabase project `sanor-word2world` in Singapore (ap-southeast-1), with the old Sanor Quest project paused (it was already paused); (2) permission to create tables, RLS and pg_cron (migrations) and to deploy Edge Functions to that project; (3) anonymous sign-ins enabled by the owner in the Supabase Dashboard; (4) **the game itself is not deployed to the web in this phase**. A request to let this build machine reach the project directly was declined, so live tests from this machine were not run (see QA).

## Decisions made in Phase 09 (documented; the first five are asked at Gate 09)

| Decision | Reason |
|---|---|
| **Supabase** (Postgres + Realtime + one Edge Function `pair`), free plan, Singapore | One service for storage, push updates and server code; Asia region near Thai schools. Free plan limits: 200 concurrent Realtime connections, 100 messages/s, 2 active projects, pause after 7 days without activity. |
| **Server-authoritative rooms**: the Edge Function runs the same pure rules as the app (`src/pair/realtime/server.ts`, bundled with esbuild) and keeps the full mission; each phone receives only its **own view** | §8.4: validate every message on the server; never trust client results. The other player's Customer card is replaced by a hidden card before it leaves the server. |
| **Timings**: room 2 h; code and QR join window 10 min; closed after 15 min idle | §8.4 "expire unused rooms". Short enough for a lesson, long enough for a slow pair. |
| **Rate limits**: 5 wrong joins in 10 min per device → 30 s lock; max 10 rooms per device per hour; plus Supabase's own limit on anonymous sign-ins per IP | §8.4 "rate limiting to joins". No IP address is stored by the app. |
| **Retention**: closed rooms deleted after 1 h, any room after 24 h, join-failure records after 1 day, anonymous users after 24 h when not in a live room (pg_cron every 5 min) | Store the minimum, for the shortest time. |
| Only ids and numbers go to the server: plan-B meal, drink, spice choice, budget. **The card name and food note never leave the phone** (they are added back only on the owner's own screen) | §8.4 "store the minimum"; no personal free text on a server. |
| Join by code (6 characters) or QR link `#join=<roomId>.<token>`; the 128-bit token is stored on the server only as a SHA-256 hash; the link is removed from the address bar at once and the token kept in memory only | §8.5: short-lived token, no personal data, manual code fallback. |
| The host's code and QR are kept in memory only (never stored): after a reload the host sees "code hidden" and can make a new one | A join secret should not sit in storage. |
| Each phone records its own learner's evidence from the change between two views: hints and words it spoke, responses it answered; both record turns and results | Evidence stays per learner; no partner text; no result computed on the phone. |
| New evidence event `pair_room_closed` (`mode`, `reason` code) | Researchers can see why a two-phone room ended (completed, left, idle, expired). |
| The Supabase anonymous session is kept in `localStorage` (`sanor-word2world:pair-auth`) so a reload rejoins as the same player; "Erase my data" removes it | Reconnection after a reload. |
| One-phone play is unchanged and always available; a closed room offers "Start again (one phone or a new code)" | Local fallback (spec §8.1). |
| A build without `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` contains **no** backend code and shows no two-phone option | Safe default; verified in the build output. |
| Two-browser E2E uses a local test server running the same room rules (`scripts/pair-test-server.mjs`, test build only) | This machine cannot reach the real project. |

## Gate 09 answers (2026-12-16)

The project owner approved everything ("อนุมัติทั้งหมด merge Phase 09 เข้า main ได้เลยครับ"): (1) Supabase with server-authoritative rooms; (2) timings 2 h / 10 min join / 15 min idle; (3) rate limits 5 wrong codes → 30 s lock, 10 rooms per hour; (4) server data deleted within 24 h; (6) merge into `main`. Item (5), how to run the live real-phone test (deploy the game, or run it locally with `.env.local`), was approved in principle without choosing an option: it is still open and will be asked before any web deployment.

## Web deployment (2026-12-17)

The project owner authorised deploying the game to the web ("deploy ตัวเกมขึ้นเว็บได้เลยครับ แล้วเริ่ม Phase 10") and chose **GitHub Pages**. The owner chose the site path **`/sanor-word2word/`**, to be made by renaming the repository to `sanor-word2word` (the owner's decision, made knowing the specification's rule that the product is never called "Word2Word"). The product name shown everywhere in the game stays **SANOR WORD2WORLD**.

| Decision | Reason |
|---|---|
| Workflow `.github/workflows/deploy-pages.yml`: on push to `main`, run unit tests, build with `BASE_PATH=/<repository name>/`, publish with `actions/deploy-pages` | The path follows the repository name automatically; a failing test blocks the deploy. |
| The Supabase URL and **publishable** key are written in the workflow | They are public by design (every browser receives them). No secret or service-role key is used anywhere in the app or the workflow. |
| `404.html` is a copy of `index.html` | GitHub Pages has no fallback routing. |
| Pages on a private repository needs a paid GitHub plan, or a public repository | The owner enables Pages (Settings → Pages → Source: GitHub Actions). |


## Phase 10 decisions (2026-12-17, developer; for the owner to confirm at the Final Acceptance Gate)

- **Version 0.10.0, content `map01-c0.3`.** Not 1.0.0: the vertical slice is not accepted yet and real-device tests are outstanding. The learner report file requires an `x.y.z` version, so no pre-release suffix.
- **Content fixes** found in the full sweep (sold-out line for *sandwich*, B06 *hot food*, code instruction, quote style) were made directly, as language corrections inside the approved design, and are listed in `CONTENT-AUDIT.md` §4f. Saved progress is unaffected (no schema change).
- **All tap targets ≥ 44×44 px**, including inline text buttons. This makes some teacher-table rows taller; accepted for touch use.
- **Live-site testing:** the owner allowed the GitHub Pages host for this cloud environment, so the scenario-1 journey was also run against the deployed site. The Supabase host is still not reachable from here (unchanged decision), so live two-phone play remains for the owner to try.

## Final Acceptance Gate answer (2026-12-17)

The project owner accepted the Map 01 vertical slice at the status reported in Phase 10 and authorised committing and pushing `phase-10-final-qa`, merging it into `main` and the automatic deploy ("อนุญาตให้ commit และ push branch phase-10-final-qa แล้ว merge เข้า main (ซึ่งจะ deploy ขึ้นเว็บอัตโนมัติ) และรับ Map 01 vertical slice ตามสถานะที่รายงานครับ"). Open items remain as listed in `KNOWN-LIMITATIONS.md` (real-device tests, live two-phone test, Thai and rubric reviews, recorded audio).

## Landscape-only play (2026-12-17, owner's decision, build 0.11.0)

The project owner asked for the game to be landscape ("ต้องการให้เป็นแนวนอนครับ") and chose **landscape only** for **all learner screens** (the Teacher Dashboard works either way). This replaces the specification's line "Support portrait and landscape, but optimise the first-run learning flow for portrait mobile" (§ Responsive UI); it is the owner's informed decision.

| Decision | Reason |
|---|---|
| On a touch screen held upright, learner screens are covered by "Turn your phone sideways / หมุนโทรศัพท์เป็นแนวนอน"; the game behind is `inert` and hidden from screen readers. Turning the device continues where the learner was | A web page cannot turn the screen itself on iPhone Safari (no orientation lock for normal pages), so the game asks |
| Detection: `(orientation: portrait) and (pointer: coarse)` | Desktop browsers (mouse or trackpad) are never blocked, whatever the window shape |
| Installed app: manifest `orientation: landscape` | Opens sideways from the home screen where the system supports it |
| ~~Accessibility exception: "I can’t turn my device" and an Accessibility switch allowed upright play~~ **Removed in 0.12.0 (owner's decision, 2026-12-18: "เอาออก").** There is no portrait escape: a learner who cannot turn the device cannot play the learner screens | **WCAG 2.1 SC 1.3.4 Orientation (level AA) is not met.** Learners with a mounted device or a motor impairment that stops them turning the phone are excluded. I advised keeping the escape; the owner chose to remove it. Recorded in KNOWN-LIMITATIONS B12 |
| Landscape layout for short screens (height ≤ 500 px): header in two thin rows (brand + tools; seven stops + caption + XP), mission panel 32 % wide (min 220 px), screens without a panel use the full width | The three-row header took about 40 % of a 375 px-tall phone |
| E2E projects: all touch projects are landscape (667×375, 852×393, 568×320, 915×412, iPad 1024×768); the upright notice has its own spec | Tests follow the supported orientation |

## Brand: SANOR WORD2WORD and the owner's artwork (2026-12-18, owner's decision, build 0.12.0)

The owner supplied five brand images (main logo, app-icon shield, vertical logo, splash screen, desktop logo), all spelling the name **WORD2WORD**. Asked whether to keep the specification's name, the owner chose **"เปลี่ยนเป็น WORD2WORD ทั้งเกม"**. This **replaces the specification's brand lock** (line 7: "The official name is SANOR WORD2WORLD, not 'SANOR Word2Word'", and line 1573: "Do not rename it to Word2Word"). It is the owner's informed decision.

| Decision | Reason |
|---|---|
| Every visible name is now **SANOR WORD2WORD** (`BRAND.name`): tab titles, splash, HUD, loading text, rotate notice, learner report, Teacher Dashboard, class print, PWA name and short name, `index.html` | Owner's choice above; one constant keeps the name consistent |
| File names follow the name: `word2word-<id>-<date>.json` (learner file), `word2word-class-<date>.csv`, `sanor-word2word-old-progress.json` | "the whole game" includes downloaded files |
| **Kept unchanged on purpose:** storage keys and database name (`sanor-word2world:*`, `sanor-word2world-audio`), the learner-file kind `sanor-word2world.learner-report`, the npm package name and the repository/Pages path | Renaming them would lose every learner's saved progress and recordings on their device and make files already given to teachers unreadable. They are internal and never shown to learners |
| The tagline stays *From Words to the Real World* | Not part of the owner's request; it still describes the goal |
| Master artwork kept in `design/brand/` (not served). `npm run icons` builds web sizes: WebP logos (35–100 KB each), splash art at 960 and 1600 px (84 and 162 KB), PWA icons 192/512, a maskable icon (shield inside the 80 % safe circle on #06473F), Apple touch icon and a 48 px favicon | The originals are 1–2.5 MB each; the PWA precache grows by about 0.8 MB, not 8 MB |
| **Splash:** the art fills the screen (cover); on screens squarer than 3:2 (tablets) the whole art is shown over a blurred copy, so the two students are never cut off. A real button sits exactly on the painted "Tap to Start" pill and reads **Start** or **Continue, <name>**; the heading and the promise are kept for screen readers | Painted text cannot change for a returning learner and is not a control; the real button is keyboard- and screen-reader-accessible and at least 44 px tall |
| **Where each logo appears:** shield in the HUD (phones/tablets), the rotate notice and the loading screen; desktop logo in the HUD on computers (width ≥ 1100 px and height > 600 px) and on the Teacher Dashboard; vertical logo beside the learner card on Welcome (with the learning promise); main logo above the Briefing, on the learner report (screen and print) and on the class print | Each format where it fits: square mark for small bars, horizontal for wide bars, vertical for a side column, main for page headers |
| Logos carry the alt text "SANOR WORD2WORD" unless the same name is already next to them in text | Screen readers hear the name once |

