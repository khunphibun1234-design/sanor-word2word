# Known limitations: Map 01 vertical slice

**Version:** build 0.12.0, content `map01-c0.3`, 2026-12-18 (Phase 10 Final QA; updated for landscape-only play, 0.11.0, and the brand change, 0.12.0).
Each item says what is limited, why it matters, and the recommended next step. "Owner" means the project owner (or the people the owner chooses). Items are grouped by severity for a classroom pilot.

## A. Must be done before research use or a real class pilot

| # | Limitation | Why it matters | Next step |
|---|---|---|---|
| A1 | **No real device has been tested by the developer.** All phone results come from emulated Chromium (6 viewport projects). iPhone Safari, Android Chrome, desktop Safari and Firefox are untested (see the device matrix in `QA-RESULTS.md`). | WebKit audio, Safari safe areas, real touch, low-end GPU performance and on-screen keyboards can behave differently from emulation. | Owner runs the manual checklist in `QA-RESULTS.md` (Phase 10) on the live site with at least one recent iPhone, one older iPhone and one Android phone, and records the results. |
| A2 | **Two-phone play has never run end to end against the live backend.** The build machine cannot reach the Supabase project (network change declined). The server rules are tested locally (unit tests and 4 two-browser E2E tests against a local server running the same rules) and RLS was tested in SQL on the real database. | A deployment or configuration problem would only show up on real phones. One-phone play does not depend on it and always works. | Owner tries "Play on two phones" on the live site with two phones; if it fails, one-phone play remains the fallback. |
| A3 | **Thai text is a developer translation** (examples, clue support, build situations, mission goals, Can-do lines, rubric labels). The Thai meanings of the ten words are the owner's and are unchanged. | Wrong or unnatural Thai can mislead A1–A2 learners. | A Thai English teacher checks every Thai line (list in `CONTENT-AUDIT.md` §6). |
| A4 | **Speaking rubric descriptors, peer checklist and the lesson criterion are a developer draft.** No expert review, IOC, reliability or validity study exists. | Rubric scores are only as valid as the descriptors and the training of the teachers who use them. | English-assessment experts review the descriptors; run IOC and rater-agreement checks before any research claim. |
| A5 | **No recorded British English audio.** The app uses the device's speech engine and asks for en-GB; when a device has no British voice it says so on screen and records the real voice language. | Listening input differs by device, which matters for research consistency. | Record 20 clips (10 words + 10 examples) and add them to `RECORDED_AUDIO` (no other code change). |
| A6 | **School approval for recordings.** Recording is off until a teacher switches it on for the device after the school/guardian procedure (Gate 08 option C); the app cannot verify that the procedure took place. | Ethics requirements for minors. | School follows its own consent procedure before a teacher switches recording on. |

## B. Known gaps in this version (acceptable for the vertical slice)

| # | Limitation | Note |
|---|---|---|
| B1 | **Evidence stays on each device.** There is no central server for learning data (by design, D4). The teacher sees learners only through imported learner files or the same device. | Minimises personal data. A class-wide server would need a new privacy review. |
| B2 | **Clearing browser data erases progress.** Progress is in `localStorage`/IndexedDB; a learner can download a report file first. | The game warns before "Erase my data". Safari may clear storage for sites not used for 7 days (WebKit policy); learners should download their report after the lesson. |
| B3 | **Free Supabase plan**: the project pauses after 7 days without use; about 200 concurrent Realtime connections (~100 pairs). | A paused project only disables the two-phone option; the owner can restore it in the Supabase dashboard. |
| B4 | **Teacher PIN is a simple lock, not an account.** It keeps learners out of the dashboard on a shared device. | No passwords or accounts are stored, by design. |
| B5 | **Listening checks use taps.** In Interact the listener taps what they heard; the app cannot know what was actually said. | This is interaction evidence, not a speaking score (shown on screen and in the report). Speaking scores come only from the teacher rubric. |
| B6 | **No automatic speech recognition.** | Deliberate (spec: ASR alone is never a valid speaking score). |
| B7 | **Only Map 01.** Other maps are not built. | Vertical slice scope. |
| B8 | **3D scene is procedural geometry** (no artist-made models or textures). | Keeps the download small (precache ~1.7 MB) and works offline. Art can replace the slots in the asset manifest later. |
| B9 | **No teacher view of live rooms.** | Deliberate: there is no room list (no public matchmaking). |
| B10 | **Print layout verified only in Chromium print emulation**, not on paper or in Safari's print dialog. | Report is designed for one A4 page. |
| B13 | **Brand artwork (owner decision, 0.12.0).** The splash art has painted text (logo, *Pair & Speak Adventure*, *Tap to Start*); a real button covers the painted pill. Painted text does not grow with *Larger text* and is not read by screen readers (the same text is provided in hidden text). The name is now SANOR WORD2WORD, which differs from the specification and from the master prompt's file name. | Not yet seen on a real phone or installed from the home screen: check the splash button lines up with the art, and the new app icon and maskable icon on Android and iOS. |
| B12 | **Landscape only (owner decision, 0.11.0).** A web page cannot turn an iPhone screen, so the game asks the learner to turn the phone. If rotation lock is on, the learner must switch it off. **There is no portrait escape (owner decision, 0.12.0): WCAG 2.1 SC 1.3.4 Orientation is not met;** a learner whose device is mounted upright or who cannot turn it cannot play. | Not yet seen on a real phone: check that the notice appears upright and disappears when turned (manual checklist item 1). Landscape phones with a notch have side safe areas; the layout uses `env(safe-area-inset-left/right)`, not verified on a real device. |
| B11 | **Accessibility checked with axe and keyboard tests only.** No screen-reader user testing (VoiceOver/TalkBack). | Recommend one session with a screen reader on a real phone. |

## STEP 01 (build 0.13.0): learning-evidence limits

See `SWW-STEP01-READINESS-REPORT.md` for the full list.

| # | Limitation | Note |
|---|---|---|
| S1 | **Pair-talk and new-place word evidence is not checked speech.** "Pair talk" = the word was in a Lunch Mission line the learner said and the partner understood; "New place" = the word is in the learner's own line of a Transfer step the pair said they did. A menu-item answer (for example *noodle soup*) is linked to the word family (*noodles*). | No speech recognition (out of scope). |
| S2 | **The guest on one device has no learner record.** Only Player 1 (the registered learner) gets word, response and hint evidence; XP stays a shared pair reward. Two registered learners on one device are not supported. | By design. |
| S3 | **Data from builds ≤ 0.12.0** is migrated on the device (schema v8). Values the stored records cannot settle become unknown or are marked `legacy-unverified` (`evidence_origin` in the CSV). Old one-device responses may include the guest's answers; they are kept, not reported. Report files already exported (version 1) keep their old numbers. | `SWW-STEP01-MIGRATION.md`. |
| S4 | **Hints of an earlier Retrieve round (before a replay) and of earlier review sessions are not kept.** | Counts cover the stored round/session. |
| S5 | **Live two-phone play against the real backend was not tested in STEP 01** (host not reachable from the test machine). | Local test server with the same room rules was used. |
| S6 | **STEP 01.1:** the support status (Highly Independent … Not Enough Data) is a provisional, formative band from owner-chosen thresholds; not validated, not CEFR, not a grade. | Thresholds in one file (`src/missions/map01-canteen/support.ts`). |
| S7 | **STEP 01.1:** mission attempts replaced before schema 9 cannot be recovered (marked `earlier-attempts-unknown`); the teacher rubric is linked to learner and session, not to a mission attempt; a one-device mission cannot be abandoned; repeating the whole learning cycle is not supported. | Documented in `SWW-STEP01-REPLAY-VALIDATION.md`. |
| S8 | **STEP 01.2:** detailed mission summaries are capped at 20 (first, latest, latest completed and best always kept; lifetime counts and hints kept as totals). A schema-9 history already at 20 is marked truncated with unknown removed totals. Item metrics appear in the JSON file and CSV only. | `SWW-STEP01-2-CORRECTIONS.md` |

## C. Fixed in Phase 10 (kept here for the version history)

- Inline text buttons (for example "Change" on the Transfer plan, "Erase all teacher data", learner rows in the dashboard) were 24–26 px tall; now at least 44×44 px. The skip link was 42 px; now 44 px.
- Content: unnatural sold-out sentence for *sandwich*; ambiguous *hot food* in build task B06; "letter by letter" for a code that contains digits (see `CONTENT-AUDIT.md` §4f).

## Recommendation

The vertical slice is ready for **owner review and a small supervised try-out** (one class, a teacher present) once A1 and A2 are checked on real phones. It is **not ready for research data collection** until A3–A5 are done. The next development step after acceptance is A5 (recorded audio), then the expert review cycle (A3, A4), then Map 02.
