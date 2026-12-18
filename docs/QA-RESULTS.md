# QA results

Every row records what was actually run. "Emulated" means Chromium with a phone-sized viewport, touch and a mobile user agent. **It is not a real device.**

## Brand: SANOR WORD2WORD and the owner's artwork; no portrait escape (build 0.12.0, content map01-c0.3, 2026-12-18)

Owner's decisions: rename to SANOR WORD2WORD, use the five supplied images, remove "I can’t turn my device" (see `DECISIONS.md`). Emulated Chromium, **not real devices**.

| Check | Command | Result |
|---|---|---|
| Type check | `npm run typecheck` | Pass |
| Unit + integration | `npm test` | **265 passed** (one assertion narrowed: "no `<img>` on the splash" became "no image injected from the nickname; only brand art") |
| Full E2E, 6 projects | `npm run build && npx playwright test --trace off` | First run: 454 passed, 49 skipped, **7 failed**: the splash subtitle test (5 projects; the subtitle is now painted in the art) and the desktop HUD brand-text test (the desktop logo replaces the text). Both tests updated |
| Re-run of the changed specs, 6 projects | `navigation`, `responsive`, `orientation`, `journey` | **106 passed**, 20 skipped, 0 failed |
| Two phones | `npm run e2e:pair` | **4 passed** |
| Orientation | `orientation.spec.ts` test 2 | Rewritten: the notice has no button and the Accessibility dialog has no portrait switch |
| Precache | `vite build` | 29 entries, 2793 KiB (logos and splash as WebP) |

Visual review (screenshots at 852×393, 568×320, 1024×768 and 1280×800): the splash art fills the screen and the real Start / "Continue, Ploy" button sits on the painted pill at every size. On the 4:3 tablet the whole art shows over a blurred copy. HUD shield on phones; desktop logo in the HUD at 1280×800. Vertical logo beside the learner card on Welcome. Main logo above the Briefing. Desktop logo on the Teacher Dashboard. Shield on the rotate notice.

## Landscape-only play (build 0.11.0, content map01-c0.3, 2026-12-17)

Owner's decision after acceptance: learner screens are played sideways (see `DECISIONS.md`). All touch projects are now landscape: `iphone-se-land` 667×375, `iphone-15-land` 852×393, `small-land` 568×320, `pixel-7-land` 915×412, `tablet-land` 1024×768 (plus `desktop-chromium`). Still emulated Chromium, **not real devices**.

| Check | Command | Result |
|---|---|---|
| Type check | `npm run typecheck` | Pass |
| Unit + integration | `npm test` | **265 passed** |
| E2E, 6 projects | `npm run e2e` | **461 passed, 49 skipped, 0 failed** (7.1 min). Skips +19 against Phase 10: the 4 new orientation tests run on one project only (+20); one scene test that used to skip now has a single marker to tap (−1) |
| Orientation (new `orientation.spec.ts`) | as above | 4 passed: upright phone → notice, game inert, axe clean, turning sideways continues and keeps typed text; "I can’t turn my device" remembered after reload, Accessibility switch turns it off; Teacher Dashboard works upright; manifest `orientation: landscape`; a desktop browser in a tall window is never blocked |
| Scenario-1 journey + tap targets | `journey.spec.ts` | Pass on all 6 landscape projects |
| Two browsers (local server), phones held sideways | `npm run e2e:pair` | **4 passed** |
| Visual review | screenshots of every journey screen at 568×320, 667×375 and 852×393 | Header now ~95 px instead of ~150 px on a 375 px-tall phone; Summary and Speaking evidence use the full width. At 568×320 (the smallest) Retrieve and Build need a short scroll to reach Check |

## Phase 10: Final QA (build 0.10.0, content map01-c0.3, 2026-12-17)

Environment: Linux build container, Node 22, Playwright 1.63 with its bundled Chromium (6 projects: `desktop-chromium` 1280×800, `iphone-se-emu` 375×667, `iphone-15-emu` 393×852, `small-320-emu` 320×640, `pixel-7-emu` 412×915, `landscape-phone-emu` 844×390). **Every "phone" is emulated Chromium, not a real device, and never WebKit/Safari.** The live site (GitHub Pages) was reachable from this container in Phase 10; the Supabase project was not.

### Automated checks

| Check | Command | Result |
|---|---|---|
| Type check (strict) | `npm run typecheck` | Pass, 0 errors |
| Unit + integration | `npm test` | **265 passed, 0 failed** (30 files; `transfer.test.ts` gained sold-out-line checks) |
| E2E, one device (6 emulated projects) | `npm run e2e` | **456 passed, 30 skipped, 0 failed** (9.2 min; +6 = the new journey test on each project). The 30 skips are on purpose: some tests run on 1–3 projects only (axe, keyboard path, audio fallback), and some scene tests skip when a viewport has no single marker or cluster to tap (same as Phase 09) |
| E2E, two browsers (local test server with the server rules) | `npm run e2e:pair` | **4 passed, 0 failed** |
| **§20.3 scenario 1: full journey through the UI, nothing seeded** (new `journey.spec.ts`) | `npx playwright test tests/e2e/journey.spec.ts` | **6 of 6 projects pass**: Encounter → Notice (10 cards) → Retrieve (15/15) → Build (6) → Personalise → Interact (both rounds, roles swapped; 35/15 and 30/20 baht) → Transfer → Summary → Report ("Speaking not assessed"); reload keeps progress; zero requests to other origins; free text, card name and pair code absent from events; no console errors |
| Tap targets on every journey screen + Speaking evidence + Teacher Dashboard (new check in `journey.spec.ts`) | as above | Found 3 controls under 44×44 px (skip link 42 px; "Change" 24 px; dashboard text buttons 24–26 px). **Fixed**; now 0 issues on all 6 projects |
| Same journey against the **live site** (deployed build 0.9.0) | `E2E_BASE_URL=https://khunphibun1234-design.github.io/sanor-word2word/ E2E_ROOT=./ npx playwright test tests/e2e/journey.spec.ts` on desktop, iPhone 15 and Pixel 7 projects | Whole journey passes on the live site, including **zero requests to other origins and no console errors**; fails only the new tap-target check, on exactly the 3 controls fixed in this branch (fixed in 0.10.0; see the next row) |
| Same journey against the **live site after the Phase 10 deploy** (build 0.10.0; merge `1ee1d5d`, Actions run 50062936685 succeeded) | `E2E_BASE_URL=https://khunphibun1234-design.github.io/sanor-word2word/ E2E_ROOT=./ npx playwright test tests/e2e/journey.spec.ts` on all 6 projects | **6 of 6 projects pass**, including the tap-target check (the 3 controls that failed on 0.9.0 now pass): whole journey to the report, zero requests to other origins, no console errors. Still emulated Chromium against the real site, not a real phone |
| Live site basics | Playwright script | HTTP 200, title "Welcome · SANOR WORD2WORLD", service worker scope `/sanor-word2word/`, no errors |
| Content sweep + calculations | string extraction script + independent price table | 698 strings read; 4 defects fixed (`CONTENT-AUDIT.md` §4f); all 18 total/change values correct |
| Secrets in the production bundle (built exactly like the deploy workflow) | `grep` for `sb_secret_`, `service_role`, JWTs (`eyJhbGciOi`), private keys | None. The only hit for `sb_secret_` is the supabase-js library's key-prefix check. The publishable key is present (public by design) |
| Secrets in git history | `git log -p` scan for the same patterns and `.env` files | None in 17 commits (all branches); no `.env` file ever committed |
| Broken links/assets | script over `index.html`, `manifest.webmanifest` and the service-worker precache list of the production build | 8 references + 19 precache entries, **0 missing**; manifest scope and start URL `/sanor-word2word/` |
| No public matchmaking | read `protocol.ts` and the Edge Function | Operations are only `create`, `join` (private code), `join-link` (QR token), `act`, `resume`, `leave`. No list, search or discovery operation exists |
| No automatic recording upload | code search + `speaking.spec.ts` network check | Recordings go only to IndexedDB on the device; the recording test records every request and finds none leaving the app |
| Edge Function unchanged | `npm run build:edge`, SHA-256 before/after | Identical (`fbdf25f0…`): Phase 10 changes nothing on the server, so no redeploy |

### §20.3 end-to-end scenarios

| # | Scenario | Where | Status |
|---|---|---|---|
| 1 | New learner completes the happy path | `journey.spec.ts` (new) | Pass, 6 projects |
| 2 | Wrong retrieval answer, feedback, retry | `practice.spec.ts` "answers stay hidden until commitment; feedback ladder…" | Pass |
| 3 | Each hint level | `practice.spec.ts` (Build L1–L2 and pattern study), `interact.spec.ts` "four-level hints…" (L0–L3, show the answer after 3 misses) | Pass |
| 4 | Sold-out noodles → non-spicy chicken and rice | `interact.spec.ts` "§20.3 scenarios 4-6" | Pass |
| 5 | Customer role alone cannot finish | same test | Pass |
| 6 | Vendor: 30-baht total, 20-baht change | same test; `journey.spec.ts` | Pass |
| 7 | Connection drops; local progress remains | `interact.spec.ts` "scenario 7: offline reload…", `navigation.spec.ts` "works offline…", `e2e-pair` connection-loss test | Pass |
| 8 | Accessible object list (no 3D) | `no-webgl.spec.ts`, `scene.spec.ts` | Pass |
| 9 | Refuses recording, still completes | `speaking.spec.ts` "§20.3 scenario 9…" | Pass |
| 10 | iPhone Safari audio starts after a gesture | `audio.test.ts` (play only from a tap; fake speech engine) | **Partial: not tested on Safari.** Playwright's WebKit is not installed here and no iPhone was available |
| 11 | Print/Save report on one page | `speaking.spec.ts` (print emulation), `teacher.spec.ts` | Pass in Chromium print emulation; paper and Safari not tested |
| 12 | Returning learner sees the review queue | `transfer.spec.ts` "§20.3 scenario 12…" | Pass |

### §20.4 manual device matrix (actual status)

| Device / browser | Orientation | Build | Result | Evidence |
|---|---|---|---|---|
| Recent iPhone, Safari | — | — | **NOT TESTED** | No device available to the developer |
| Older/smaller iPhone, Safari | — | — | **NOT TESTED** | No device available |
| Android phone, Chrome | — | — | **NOT TESTED** | No device available |
| Desktop Chrome | — | — | **NOT TESTED as a real browser.** Closest evidence: Playwright Chromium 1280×800 (headless), full suite pass, live-site journey pass | this table's automated rows |
| Desktop Safari or Firefox | — | — | **NOT TESTED** | Not installed in the build container |
| Emulated phones (Chromium, 6 projects) | portrait + one landscape project | 0.10.0 | Pass | automated rows above |

**Manual checklist for the owner** (live site, about 20 minutes per phone). Please note the phone model, iOS/Android version, browser, orientation and pass/fail for each line:

1. Open the site holding the phone upright: "Turn your phone sideways" appears. Turn it sideways: the splash appears, then the 3D canteen (no blank screen); nothing is cut off, and nothing is hidden by the notch. (From build 0.11.0.)
2. Drag to look around; pinch to zoom; tap a marker; open "Object list".
3. Open a word card and tap the sound button: you hear the word (first tap after opening the page). Note whether it says "British English" or names another voice.
4. Check that buttons at the bottom are not hidden behind the home bar (iPhone) and the top bar is below the notch.
5. Play Stage 1–6 on one phone with a partner; hide-and-handoff hides the cards.
6. Optional: "Play on two phones" with a second phone (code and QR).
7. Close the browser completely, open the site again: progress is still there.
8. Turn on aeroplane mode, reload: the game still opens (after the first visit).
9. Learning Report → Print / Save as PDF: one readable page.

### Defects found and fixed during Phase 10

- Touch targets under 44×44 px: skip link (42 px), inline text buttons (`.link-btn`: "Change", "Erase all teacher data", learner rows, recording delete/confirm) at 24–26 px. Fixed in `global.css`.
- Content: *Sorry, a sandwich is sold out.* → *Sorry, the sandwiches are sold out.*; B06 *hot food* → *spicy food*; "letter by letter" → "one letter or number at a time"; straight quotes in a teacher flag. See `CONTENT-AUDIT.md` §4f.
- Test tooling: `playwright.config.ts` can now run the specs against a deployed site (`E2E_BASE_URL`); `journey.spec.ts` treats any origin other than the app's own as outbound.

### §21 acceptance criteria

| Criterion | Status | Evidence |
|---|---|---|
| All ten words have meaning, audio and contextual examples | Pass (audio = device speech engine; recorded clips not yet made) | `content.test.ts`, `vocabulary.spec.ts` |
| Retrieval hides full answers until commitment | Pass | `practice.spec.ts` (no `data-correct`/`data-answer` before Check) |
| At least three sentence-building tasks work | Pass (6) | `practice.spec.ts`, `journey.spec.ts` |
| Personalisation changes mission language | Pass | `interact.spec.ts`, `journey.spec.ts` (orange juice → 35/15 in round 1) |
| Information gap is genuine | Pass | Customer card has no prices or stock; Vendor card has no customer needs (`mission.test.ts`, `interact.spec.ts`, two-phone redacted views in `realtime.test.ts`) |
| Both players initiate and respond | Pass | `speaking_turn_marked` speakers p1 and p2 (`interact.spec.ts`) |
| Both roles are mandatory | Pass | scenario 5 |
| Transfer changes at least two details | Pass | `transfer.test.ts`, `transfer.spec.ts` |
| Can-do reflection is stored | Pass | `transfer.spec.ts` (survives reload) |
| Scene loads without a blank screen | Pass (emulated) | `scene.spec.ts`, live-site check |
| Camera controls work by touch | Pass (emulated touch only) | `scene.spec.ts` |
| Interactive targets are easy to select | Pass (≥ 44×44 px everywhere, Phase 10) | `responsive.spec.ts`, `journey.spec.ts` |
| Overlapping markers are handled | Pass | `markerLayout.test.ts`, `scene.spec.ts` (clusters) |
| Accessible object list works | Pass | `no-webgl.spec.ts` |
| Mobile controls remain visible above safe areas | Pass in emulation (insets are 0 in Chromium); **real notch/home-bar not verified** | `env(safe-area-inset-*)` + `viewport-fit=cover`; `responsive.spec.ts` |
| Core flow does not depend on hover | Pass | the whole journey is driven by clicks/taps and keyboard (`a11y.spec.ts`) |
| Local pass-and-play works without network | Pass | `interact.spec.ts` scenario 7, `navigation.spec.ts` offline |
| Private role data hidden during handoff | Pass | `interact.spec.ts` "private cards…" |
| Pair code/QR contains no personal data | Pass | code = 6 random characters; QR = room id + random token (`pairRoom.test.ts`, `realtime.test.ts`) |
| No public matchmaking exists | Pass | protocol operations listed above |
| Mission cannot pass with only one completed role | Pass | scenario 5 |
| First and latest attempts are separate | Pass | `retrieval.test.ts`, `practice.spec.ts` |
| Hints are recorded | Pass | `hint_requested` events (`practice.spec.ts`, `interact.spec.ts`) |
| Speaking assessment is separate from XP | Pass | `speakingFlow.test.ts`, `teacher.spec.ts` |
| Report clearly labels unassessed speaking | Pass | `speaking.spec.ts`, `journey.spec.ts` |
| Progress survives reload | Pass | `navigation.spec.ts`, `journey.spec.ts` |
| Data export is readable | Pass | JSON learner file + CSV (`teacher.spec.ts`, `speakingFlow.test.ts`) |
| Type checking passes | Pass | |
| Automated tests pass | Pass (265 unit/integration, 456 E2E + 30 skipped, 4 two-browser; 0 failed) | |
| No critical console errors | Pass | `watchErrors` in `journey.spec.ts` (local and live) |
| No broken links/assets | Pass | asset check above |
| No secret values committed | Pass | scans above |
| Documentation matches the implemented version | Pass | README, ARCHITECTURE, DELIVERABLES, ALIGNMENT-MATRIX, CONTENT-AUDIT, PRIVACY, KNOWN-LIMITATIONS updated to 0.10.0 |

## Phase 09 (build 0.9.0, content map01-c0.2 + two-phone pairing, 2026-12-16)

Environment: as Phase 08. **This build machine cannot reach the Supabase project** (the network change was declined), so **no live two-phone test against the deployed backend was run**. The two-browser tests use a local test server running the same room rules as the deployed Edge Function. The game is **not deployed to the web**, so **no real phones were used**. All "phones" are emulated Chromium contexts.

| Check | Command | Result |
|---|---|---|
| Type check (strict) | `npm run typecheck` (`tsc -b`) | Pass, 0 errors |
| Unit + integration | `npm test` | **265 passed, 0 failed** (30 files; new: `realtime.test.ts` 14, `pairFlow.test.ts` 7) |
| E2E, one phone (6 emulated viewports) | `npm run e2e` | **450 passed, 30 skipped, 0 failed** (7.7 min) |
| E2E, two phones (2 browser contexts, local test server) | `npm run e2e:pair` | **4 passed, 0 failed**: full two-round mission on two phones with role privacy and axe (host waiting/QR, guest briefing, speaker board, listener waiting, complete); invalid codes + QR-link join; connection loss + catch-up + reload resume; expired room on both phones + one-phone fallback |
| Production build without backend variables | `npm run build` | No `supabase` or test-transport chunk; precache 23 entries (1,735 KiB). Two-phone option hidden |
| Build with backend variables (placeholder values) | `vite build` with `VITE_SUPABASE_*` | `supabase` chunk 220.5 kB (57.5 kB gzip), loaded only when two phones are chosen; `qrcode` chunk 20.7 kB; no secret key text; no test code |
| Edge Function bundle | `npm run build:edge` | 22.8 kB; imports only `npm:@supabase/supabase-js@2` and `npm:zod@4.6.7`; no key material. Rebuilt after the app changes: identical SHA-256 to the deployed source |
| Migration on the real project | Supabase MCP `apply_migration` | Applied. Tables `pair_rooms`, `pair_views`, `pair_join_failures`; RLS on all three; Realtime publication on `pair_views`; cron `pair-housekeeping` `*/5 * * * *` active |
| Edge Function deploy | Supabase MCP `deploy_edge_function` | `pair` version 1, ACTIVE, JWT verification on |
| RLS and housekeeping on the real database | SQL in a rolled-back transaction (2 test users, 1 room) | Player 1 reads only row `p1`; player 2 only `p2`; signed-out (`anon`) reads none; apps have no select/insert/update on `pair_rooms` / `pair_join_failures`; an idle room (20 min) is closed by `pair_housekeeping()` as `closed/idle` and both views show `closed` |
| Security advisor | Supabase `get_advisors security` | INFO "RLS enabled, no policy" on `pair_rooms` and `pair_join_failures` (intended: only the Edge Function's service role uses them). WARN "anonymous access" on `pair_views` (intended: anonymous players read their own row) and on `cron.job` / `cron.job_run_details` (pg_cron's own tables) |
| Live HTTP call to the deployed function | — | **Not run** (no network path from this machine) |

### Defects found and fixed during Phase 09

- An unconfigured build still contained the Supabase and test-transport chunks (reading `import.meta.env` through a variable stops Vite from removing them). Fixed by reading each variable directly; verified in the build output.
- The host's own Customer card showed no card name on two phones (the server never receives it). Fixed: added back on the host's screen only.
- Test mistakes, not app defects: the listener's expected answer was first taken from the Vendor's hidden copy of the card; the reload test reused a helper that made a new learner.

### Known open items (Phase 09)

- Live end-to-end test with the deployed backend and two **real** phones (needs the game hosted somewhere, and a machine that can reach the project).
- Free plan: the project pauses after 7 days without activity; 200 concurrent Realtime connections (about 100 pairs at once).
- No teacher view of live rooms (deliberately not built: no room list).

## Phase 08 (build 0.8.0, content map01-c0.2 + speaking evidence, 2026-12-15)

Environment: as Phase 07. All "phones" are emulated. Recording was tested only with **Chromium's fake microphone** (`--use-fake-device-for-media-stream`): no real voice was recorded, and **iOS Safari's MediaRecorder was not tested**. **No real teacher has used the dashboard and no real learner has been scored.** The rubric scores in the tests are test inputs, not results.

| Check | Command | Result |
|---|---|---|
| Type check (strict) | `npm run typecheck` | Pass, 0 errors |
| Unit + integration | `npm test` | **245 passed, 0 failed** (28 files; 35 new in `assessment`, `dashboard`, `speakingFlow`, incl. 2 for the Gate 08 option C recording approval) |
| Production build | `npm run build` | Pass. App shell JS 164.8 KB gzip (+14.0 KB for speaking evidence and the report); Teacher Dashboard is a separate lazy chunk of 6.9 KB gzip; 3D chunk unchanged 249.1 KB gzip; CSS 8.9 KB gzip |
| End-to-end | `npm run verify` | **450 passed, 0 failed, 30 skipped** (6 viewports). New `speaking.spec.ts` (7 tests) and `teacher.spec.ts` (5 tests): 72/72. The option C test repeated 3×: 18/18. `speaking`, `teacher` and `navigation` specs repeated 3× on all viewports: **378/378** (after fix 7 below) |
| axe-core WCAG 2.1 A/AA | Speaking evidence (3 ways, consent, recorder, list), Learning Report, teacher PIN setup, dashboard with table and filters, learner panel with rubric and errors (all 6 viewports) | 0 violations |
| Print | `page.pdf` A4 on desktop Chromium | Learner report = **1 page**; class list and single-learner print render only the print area |
| Manual visual review | 320×568 and 1280×800 screenshots of every new screen (scratch script); horizontal overflow measured | Issues found and fixed (below); 0 console errors |

Skipped tests (30): unchanged from Phase 05.

### What the Phase 08 tests prove

| Rule (PROMPT 08 / spec) | Test |
|---|---|
| Three ways to give speaking evidence: teacher observation, peer checklist, optional recording; the map can be finished **without recording** (scenario 9) | Unit `speakingFlow.test.ts`; E2E `speaking.spec.ts` (refuse recording → complete the map) |
| Recording is off until the teacher turns it on for the device (Gate 08, option C); then one Yes from the learner; the store refuses recordings without approval | Unit `speakingFlow.test.ts`; E2E (off → teacher PIN → switch on → one-tap Yes → recorder) |
| Recording only after an explicit Yes; refusing or withdrawing consent deletes every recording | Unit (`setConsent`); E2E (withdraw → list empty, IndexedDB empty) |
| Max 60 s (auto-stop); listen, re-record (new one replaces the old) and delete with confirmation | Unit `recorderMachine` (tick to 60 s, start again from *saved*); E2E with fake mic |
| **Never uploaded**: no network request leaves the page during recording, saving and playback (local `blob:` playback excluded) | E2E (request listener) |
| Blocked microphone → clear message and the other two ways | E2E (permission denied) |
| Peer checklist needs ≥ 2 of 4 items and the learner's own confirmation; errors are focused | Unit; E2E |
| XP, mission completion and the speaking score are separate: no XP for evidence; the report and dashboard say **"Speaking not assessed"** / **"No speaking evidence · not assessed"** until a teacher scores | Unit `dashboard.test.ts` (`speakingStatus`); E2E (both labels, also for a learner who finished the mission) |
| Four-dimension rubric 1–4 each, total /16; all four needed; *first* then *latest*; latest needs a first | Unit `assessment.test.ts`; E2E (incomplete form refused and focused, first 9/16, latest 12/16, both shown) |
| Teacher notes (≤ 300 chars, no quotes or `=`), class codes, filters (class, completion, stage, needs support, missing speaking) | Unit; E2E |
| CSV: one row per learner, BOM + CRLF, formula injection guarded, nicknames only if the learner allowed it **and** the teacher ticks "include nicknames" | Unit (`toCsv`, `csvCell`); E2E (download parsed) |
| Learner report file: strict schema, ≤ 64 KB, no free text, no audio, nickname only if shared; broken/foreign/oversized files refused with a reason (scenario 11) | Unit (`buildReport`, `parseReportFile`); E2E (5 files: 3 added, damaged, not a learner file) |
| Teacher data: local PIN (salted SHA-256, never stored in clear), 5 wrong → 30 s lock, unlock not remembered after reload; erase teacher data | Unit; E2E |
| Print / save as PDF of the learner report (1 A4 page), one learner, and the class list | E2E (`page.pdf` page count; print stub called) |
| v5 data from Phase 07 loads (migration v5 → v6 adds empty speaking state) | Unit |

### Defects found and fixed during Phase 08

| # | Defect | How found | Fix |
|---|---|---|---|
| 1 | Ticking an unknown peer-check id also counted towards "at least two" | Unit test | Only known check ids are counted |
| 2 | "Record again" after saving opened the microphone but the recorder stayed on *saved* | E2E (re-record) | `start` allowed from *saved*; the component never opens the mic twice |
| 3 | The lazy-loaded dashboard missed the app's heading focus on open and after unlocking | E2E (focus check) | The dashboard focuses its own heading |
| 4 | axe: `listitem` violation from `<ul role="status">` in the import result | axe | `role="status"` moved to a wrapping `div` |
| 5 | On 320 px and 1280 px the teacher page was wider than the screen (the table set the grid's min-content width) | Overflow measurement script | `minmax(0, 1fr)` columns and `min-width: 0` on report/teacher cards; the table scrolls inside its own box |
| 6 | Navigation test still expected the Phase 08 placeholder for `#teacher` | `npm run verify` | Test now expects the PIN gate |
| 7 | 1 flaky run in 198 (pixel-7): after `reload()`, a hash-only `goto('/#teacher')` could fire before the app's `hashchange` listener | `--repeat-each=3` | Test helper sets the hash before reloading; 150/150 and 378/378 afterwards |

### Known open items (Phase 08)

- **Not tested with real teachers, real learners or real devices.** Recording tested with a fake microphone in Chromium only; iOS Safari recording format (MP4/AAC) untested.
- Recordings stay on the learner's device and are **not** in the report file: the teacher listens on that device (or observes live).
- Report files are not signed: a learner could edit one. The dashboard validates the format, not the honesty.
- The rubric descriptors and the criterion (≥ 11/16, Interaction ≥ 2, Task ≥ 2) are a **developer draft and a project specification**, not validated cut scores.
- The Thai labels (rubric, peer checklist, consent) need the native-speaker check.

## Phase 07 (build 0.7.0, content map01-c0.2 + transfer, 2026-12-15)

Environment: as Phase 06. All "phones" are emulated. **No real learner has done a Transfer conversation, and no real partner has confirmed one.** Review dates were tested with a faked clock, not by waiting a real day.

| Check | Command | Result |
|---|---|---|
| Type check (strict) | `npm run typecheck` | Pass, 0 errors |
| Unit + integration | `npm test` | **210 passed, 0 failed** (25 files; 32 new in `review`, `transfer`, `transferFlow`) |
| Production build | `npm run build` | Pass. App shell JS 150.8 KB gzip (+10.8 KB for Transfer, review, summary); 3D chunk unchanged 249.1 KB gzip; CSS 8.2 KB gzip |
| End-to-end | `npm run verify` | **378 passed, 0 failed, 30 skipped** (6 viewports). New `transfer.spec.ts`: 8 tests × 6 viewports = 48/48; repeated 3× on all viewports: **144/144** |
| axe-core WCAG 2.1 A/AA | Transfer partner, details with error, talk card, evidence with error, reflection, map complete, Learning Summary, review queue (waiting / due / next day), review item with feedback (all 6 viewports) | 0 violations |
| Manual visual review | 320×568, 375×667, 667×375, 1280×800; full walk-through personalise → pairing → 2 rounds → Transfer → reflection → summary → review → next day (scratch script, 0 console errors) | Issues found and fixed (below) |

Skipped tests (30): unchanged from Phase 05.

### What the Phase 07 tests prove

| Rule (PROMPT 07 / spec) | Test |
|---|---|
| Unlock: Transfer opens only after Interact; the end-of-lesson review opens only when the mission is complete | Unit `transferFlow.test.ts`; E2E (locked stage, "after the Lunch Mission") |
| Five trusted-partner types + classroom activity; neutral label "Trusted Friend/Partner"; no names asked | Unit (content); E2E (6 options) |
| At least two changed details; the partner counts unless classmate/classroom; the personal budget is not a change; the sold-out item cannot be the order | Unit `transfer.test.ts` (every rule); E2E (1 change refused with a focused error, sold-out refused, 2+ accepted) |
| Talk card: steps first, sentences only on request (recorded as a level-2 hint) | Unit; E2E |
| Evidence: ≥ 4 steps incl. ordering food and asking the price, and the partner's confirmation; self-report, **not a speaking score** | Unit; E2E (refused without confirmation) |
| Classroom route = same steps, same XP (+50) and star | Unit; E2E |
| Reflection stored apart from score and XP; all six Can-do statements needed; comment validated, kept in state only, never in events; survives reload | Unit; E2E |
| Review queue: immediate (Retrieve) → end of lesson → next day → day 3 → day 7; first attempt counts; wrong → tomorrow, same step | Unit `review.test.ts` (scheduler, fake Date across days); E2E scenario 12 (faked clock 15 → 16 Dec) |
| Seven word-learning dimensions instead of one "mastered" flag | Unit (`dimensionsOf`, interaction / transfer / retained use); E2E (summary table, no "mastered") |
| Offline: saved plan and review queue open after an offline reload | E2E (service worker, `setOffline`) |
| Keyboard: partner, details (select type-ahead) and saving the plan | E2E (all viewports) |
| v4 data from Phase 06 loads (migration v4 → v5, review dates rebuilt from completed stages) | Unit |

### Defects found and fixed during Phase 07

| # | Defect | How found | Fix |
|---|---|---|---|
| 1 | Plan and evidence errors appeared below the fold on phones | Screenshot review | Error box takes focus (scrolls into view) |
| 2 | On 320 px the review item card was wider than the screen (330 px) | Overflow measurement script | `minmax(0, 1fr)` grid columns on practice cards |
| 3 | "Review my words" jumped straight into questions, so the learner never saw what was due and when | New E2E test (scenario 12) | Review opens on the queue; an unfinished session resumes |

### Known open items (Phase 07)

- **Not tested with real learners, real partners or real devices.** Whether learners really talk outside class is unknown.
- Transfer evidence is the learner's tick list plus a partner tick: **not a speaking score** and not verified by a teacher (teacher rubric: Phase 08).
- No push notifications: due reviews are shown in the app only (banner, menu, summary).
- The Thai Can-do statements and Transfer lines need the native-speaker check.
- Interaction word use is not back-filled for missions finished before this build.

## Phase 06 (build 0.6.0, content map01-c0.2 + mission turns, 2026-12-15)

Environment: as Phase 05. Headless Chromium has no speech voices: E2E uses the fake en-GB speech engine. **No real voice was heard and no real pair of learners has played the mission.** All "phones" are emulated.

| Check | Command | Result |
|---|---|---|
| Type check (strict) | `npm run typecheck` | Pass, 0 errors |
| Unit + integration | `npm test` | **178 passed, 0 failed** (22 files; 42 new in `mission`, `missionFlow`, `pairRoom`, `personalise`) |
| Production build | `npm run build` | Pass. App shell JS 140.0 KB gzip (+11.8 KB for Personalise, Interact, mission rules); 3D chunk unchanged 249.1 KB gzip; CSS 7.8 KB gzip; precache 21 entries / 1,584 KB |
| End-to-end | `npm run verify` | **330 passed, 0 failed, 30 skipped** (6 viewports). New `interact.spec.ts`: 7 tests × 6 viewports = 42/42; repeated 3× on all viewports: **126/126** |
| axe-core WCAG 2.1 A/AA | Personalise, card preview, pair intro, pair code, join with error, handoff (card hidden), Customer card, Vendor card, board (speak), board with all hints, listen step, round done, mission complete (all 6 viewports) | 0 violations |
| Manual visual review | 320×568, 375×667, 667×375, 1280×800; full walk-through Retrieve → Build → Personalise → pairing → 2 rounds → complete (scratch script) | Issues found and fixed (below) |

Skipped tests (30): unchanged from Phase 05 (tests that run by design on fewer viewports). The new Phase 06 tests run on all six.

### What the Phase 06 tests prove

| Rule (PROMPT 06 / spec) | Test |
|---|---|
| Menu, prices, stock, budget and constraints come from locked data; totals and change are computed, never typed | Unit `mission.test.ts` (transaction rules: every failure code) |
| Different private payloads: Customer has budget, needs, first choice, plan B, drink, steps and **no prices or stock**; Vendor has the menu and **nothing about the customer** | Unit (key lists); E2E (Customer card shows no prices/stock) |
| Hints never leak private facts: no L1–L3 text or L3 model contains a card's first choice, budget, total or change | Unit (all 13 turns); E2E (spoken model has no "noodle") |
| Hide-and-handoff: card hidden by default; unmounted after "hide"; hidden when the app goes to the background; peek needs a look-away step and shows only the speaker's own card; no history entry is pushed | E2E `interact.spec.ts` |
| No complete script by default: the speaker sees the goal; key words, frame and model appear only on request (L1 → L2 → L3) and are recorded | Unit; E2E (each level, `hint_requested` 1, 2, 3) |
| Sold-out problem, alternative, spice check (spicy curry with a "no spicy" card goes back to choosing), drink, total, payment, change | Unit (reducer incl. branches); E2E scenarios 4 and 6 |
| Both roles + swap before success: one valid round does not complete Interact; swap only after a valid round, once | Unit `mission.test.ts`, `missionFlow.test.ts`; E2E scenario 5 |
| §20.3 scenario 6: Vendor total 30, change 20 | Unit; E2E |
| §20.3 scenario 7: offline reload resumes the same turn with cards hidden | E2E (service worker, `setOffline`) |
| 3 wrong listener picks → "Show the answer"; recorded as `revealed`, not as correct | Unit; E2E |
| Pair code: alphabet without 0/O/1/I/L; only the token hash stored; wrong code refused; 5 wrong → 30 s lock; expiry; room closed after the mission | Unit `pairRoom.test.ts`, `missionFlow.test.ts`; E2E |
| `PairRoomService` interface: local adapter works; real-time adapter refuses (`NOT_CONFIGURED`) | Unit |
| Privacy: card name, note, code, token and hash never in events; free text validated and rendered as text (`<b>` is not markup) | Unit; E2E |
| Keyboard: speak, choose and confirm a turn with Enter / Space | E2E (all viewports) |
| v3 data from Phase 05 loads (migration v3 → v4) | Unit `missionFlow.test.ts` |

### Defects found and fixed during Phase 06

| # | Defect | How found | Fix |
|---|---|---|---|
| 1 | Spicy branch: the meal was cleared before the next turn was chosen, so the total options were wrong and the correct total was refused | Unit test | Choose the next turn first, then clear the meal |
| 2 | An invalid card name showed an error but "Make my card" stayed enabled (the card was then made without the name) | New E2E test | Button disabled while a text field has an error |
| 3 | On 320 px the listener's "That’s what I heard" button was cut off | Screenshot review | Primary action labels may wrap on narrow screens |
| 4 | The pair room stayed "paired" after the mission ended | Data inventory review | Room closed when Interact completes (tested) |
| 5 | Nested fieldsets on the Personalise screen | Code review | One fieldset per choice group with a visible legend |

### Known open items (Phase 06)

- **Not tested with real learners or real devices.** Pass-and-play timing, whether partners really look away, and noise in a real canteen are unknown.
- **No real speech was heard.** The listener confirmation is evidence of an exchange, **not a speaking score**.
- Support / Core / Challenge differentiation (spec §8.5) is not implemented.
- Two-device real-time pairing is a refusing stub (needs an authorised backend, Phase 09).
- Landscape phones (667×375): the board scrolls inside a short area. Usable, not comfortable.
- The Thai goal lines for the 13 turns need the native-speaker check.

## Phase 05 (build 0.5.0, content map01-c0.2, 2026-12-15)

Environment: as Phase 04. Headless Chromium has no speech voices: E2E uses the fake en-GB speech engine, and one test removes speech completely. **No real voice was heard in testing.**

| Check | Command | Result |
|---|---|---|
| Type check (strict) | `npm run typecheck` | Pass, 0 errors |
| Unit + integration | `npm test` | **136 passed, 0 failed** (18 files; 30 new) |
| Production build | `npm run build` | Pass. App shell JS 128.2 KB gzip (+11.0 KB for Retrieve, Build, practice content); 3D chunk unchanged 249.1 KB gzip; CSS 7.3 KB gzip; precache 21 entries / 1,538 KB |
| End-to-end | `npm run e2e` | **288 passed, 0 failed, 30 skipped** (6 viewports, `npm run verify`); new practice tests repeated 3× on all 6 viewports: 54/54 (54 skipped by design) |
| axe-core WCAG 2.1 A/AA | retrieval item, hint, wrong-answer feedback, Retrieve summary, Build task with 3 hints, pattern study (3 viewports) | 0 violations |
| Manual visual review | 320×568, 375×667, 667×375, 1280×800, full Retrieve → Build walk-through at each size | Issues found and fixed (below) |

Skipped tests (30): the 12 from Phase 04, plus new tests that run by design on fewer viewports (axe on 3; keyboard, typed-recall and no-speech tests on desktop only).

### What the Phase 05 tests prove

| Rule (spec) | Test |
|---|---|
| 15 items = 10 words + 5 delayed revisits with a different item type; six item types incl. typed productive recall; never in taught order; order changes on replay | Unit `retrieval.test.ts`; E2E replay |
| Answers hidden until commitment: the item view has no answer field; no DOM attribute marks the right option; Check disabled until an answer is chosen | Unit (view model); E2E |
| First attempt stored separately from latest; retry keeps every attempt | Unit `retrieval.test.ts`, `practiceFlow.test.ts`; E2E reads stored records |
| Feedback ladder: 1st wrong → what the chosen answer means + focused clue; 2nd wrong → model shown, learner answers it themselves; feedback is a focused `role=status` panel | Unit; E2E |
| Hints recorded separately from correctness; unaided first-try = full XP (10), after hint/retry/model = 50% (5) | Unit (store flow) |
| Mastery dimensions separate; set only by an unaided first-try success; summary never says "mastered" | Unit; E2E summary text |
| Build: word order (with an accepted variant and a distractor), missing word, pattern choice; specific problem named (wrong order / extra word / missing words / wrong choice) | Unit `builder.test.ts`; E2E |
| Hint ladder L1 keywords → L2 pattern frame → L3 audio model | Unit; E2E |
| Build completes only with ≥ 3 sentences built before the model; otherwise model-only tasks come back (no dead end) | Unit (reducer + store) |
| Stage unlock: Build locked until Retrieve completes; Personalise after Build | Unit (store); E2E stage rail |
| Reload resumes the same item; completion is recorded once | Unit; E2E reload |
| Keyboard: arrow keys choose, Enter checks, Tab to Next, focus moves to feedback and to the new item | E2E (desktop) |
| No audio: the listening item becomes a reading item and evidence says `modality: text-fallback` | E2E with speech removed |
| Typed free text is never stored: only a normalised a–z word or `other` | Unit; E2E |
| v2 data from Phase 04 loads (migration v2 → v3) | Unit `practiceFlow.test.ts` |

### Defects found and fixed during Phase 05

| # | Defect | How found | Fix |
|---|---|---|---|
| 1 | On a device without speech, the listening item showed the reading fallback but evidence recorded `modality: audio` | E2E (no-speech test failed) | The item switches to fallback in state when audio is unavailable |
| 2 | New option tiles reused the class name of the Welcome-screen pills and rendered as small pills | Screenshot review | Separate `opt` classes |
| 3 | Cloze gap wrapped away from its "?"; hint text broke into a grid of fragments | Screenshot review | Gap and punctuation kept together; hint box is plain text flow |
| 4 | On 320×568 and 375×667 the mission panel left ~250 px for the activity, and Check was below the fold | Screenshot review | Compact mission panel for Retrieve/Build (progress pill only on short phones); Check/Hint row sticks to the bottom of the activity |
| 5 | Phase 04 E2E expected the "Phase 05" placeholder | Full E2E run | Now expects the Retrieve screen |

### Known open items (Phase 05)

- **No real speech was heard.** The audio-to-word item and the L3 audio model depend on the device voice.
- Landscape phones (667×375): the activity area is short (~225 px), so learners scroll inside it. Usable, not comfortable.
- Response time is recorded per attempt but not shown to learners (spec §10.1: speed is not the goal).
- Practice text (10 cloze sentences, 6 build situations with Thai) needs the same native-speaker check as Phase 04 text.

## Phase 04 (build 0.4.0, content map01-c0.2, 2026-12-15)

Environment: as Phase 03 (Linux container, Node 22, headless Chromium 1.63). Headless Chromium has **no speech voices**, so E2E tests use a small fake en-GB speech engine (checks what the app asks for: language, rate, text) and a second setup with speech removed entirely. **No real voice was heard in testing.**

| Check | Command | Result |
|---|---|---|
| Type check (strict) | `npm run typecheck` | Pass, 0 errors |
| Unit + integration | `npm test` | **106 passed, 0 failed** (14 files) |
| Production build | `npm run build` | Pass. App shell JS 117.2 KB gzip (+8.2 KB for content, evidence, Encounter, Notice, audio); 3D chunk unchanged 249.1 KB gzip; CSS 6.3 KB gzip; precache 1,492 KB |
| End-to-end | `npm run e2e` | **270 passed, 0 failed, 12 skipped** (6 viewports, two full runs); new vocabulary tests repeated 3× on two viewports: 42/42 |
| axe-core WCAG 2.1 A/AA | clue card (before/after guess), canteen after Encounter, word-card grid, open word card | 0 violations (after fixing defect 2 below) |
| Manual visual review | 320×568, 375×667, 667×375, 1280×800 | Issues found and fixed (below) |

Skipped tests: the 9 from Phase 03 plus the new axe test on 3 viewports where axe is not run by design.

### What the Phase 04 tests prove

| Rule (spec) | Test |
|---|---|
| Words do not appear before exploring; nothing is marked on page load | E2E: no word grid and Notice locked at start; stored `vocabulary` is `{}`; all 10 tiles "New" when Notice opens |
| Encounter = 3 explored clues + story acknowledged; opening alone does not count; the vendor is not a word clue | Unit `encounterNotice.test.ts`; E2E Encounter test |
| A prediction cannot be changed; "not sure" is valid and recorded as `matches: null` | Unit + E2E |
| Exposure = card opened + (audio played **or** example visible ≥ 5 s); audio and reading recorded separately | Unit; E2E with fake voice (audio) and without speech (5 s reading) |
| Muted or unavailable audio is never recorded as listening | Unit (store flow); E2E "sound off" and "no speech" |
| Notice completes once, only after all ten words | Unit (store flow); E2E full run with keyboard and "Next card" |
| Reload keeps progress | Unit (new store on same storage); E2E page reload |
| Event envelope (spec §14), closed event names, no personal data or free text | Unit `evidence.test.ts`; E2E checks every event has no learner name |
| v1 saved data from Phases 02–03 still loads (migration v1 → v2) | Unit `persist.test.ts` |
| British voice preferred; real voice language reported when none exists | Unit `audio.test.ts` |

### Defects found and fixed during Phase 04

| # | Defect | How found | Fix |
|---|---|---|---|
| 1 | Evidence log re-wrote all events on every record; a 5,000-event cap made writes slow | Unit test timed out | Cap 3,000 (a Map 01 run is a few hundred) and configurable in tests |
| 2 | Word tiles' accessible name ("menu, not opened") did not contain the visible text ("menu New") (WCAG 2.5.3) | axe | Visible text is the name |
| 3 | "Next card" kept the old 5-second reading timer and left keyboard focus behind | Code review while writing E2E | Timer resets per word; focus moves into the new card (E2E checks it) |
| 4 | Thai answer buttons wrapped mid-word; word tiles too tall (4 visible at 375×667); progress text clipped at 320×568; "Open the word cards" overflowed; landscape progress squeezed | Screenshot review | One-column answers, compact tiles, short progress rows on small phones, wrapping rows |
| 5 | Caption said "British English" even if the device used another English voice | Code review | Caption and evidence show the real voice language |
| 6 | Clue line used "strips" (above A2) | Content audit | "pieces" |

### Known open items (Phase 04)

- **No real speech was heard in testing.** iOS Safari, Android Chrome and desktop voices still need a listening check on real devices (en-GB availability differs by device).
- Thai example translations need a native-speaker check (`docs/CONTENT-AUDIT.md`, open item 1).
- The 5-second reading rule cannot tell whether a learner actually read; the evidence log keeps "listened" and "read" apart so a teacher can see the difference.

## Phase 03 (build 0.3.0, content map01-c0.1, 2026-12-15)

Environment: Linux cloud container, Node 22, Chromium from Playwright 1.63 (headless). WebGL runs on **SwiftShader (software rendering)**: frame times here say nothing about a phone GPU.

| Check | Command | Result |
|---|---|---|
| Type check (strict) | `npm run typecheck` | Pass, 0 errors |
| Unit + integration | `npm test` | **70 passed, 0 failed** (9 files) |
| Production build | `npm run build` | Pass (sizes below) |
| End-to-end | `npm run e2e` | **231 passed, 0 failed, 9 skipped** (two clean full runs; scene tests also repeated 3× on desktop: 54/54) |
| Console errors / HTTP errors | automatic in every E2E test | none (the forced asset-failure test allows only its own expected error) |
| axe-core WCAG 2.1 A/AA | E2E, canteen with 3D view, dialogs, tutorial | 0 violations |
| Manual visual review | screenshots at 320×568, 375×667, 393×852, 412×915, 667×375, 1280×800 | Issues found and fixed (below) |

Skipped tests (by design, each with a stated reason): axe and high-contrast runs limited to selected viewports (8); "cluster marker" test at 412×915, where no cluster forms even fully zoomed out (1). A guard that skips "tap a single marker" when every object is grouped did not trigger in the final run.

### Load size (measured from `vite build`)

| Item | Raw | Gzip | When it downloads |
|---|---|---|---|
| App shell JS (`index-*.js`) | 354.6 KB | **109.0 KB** | First load |
| 3D chunk (`CanteenView-*.js`: Three.js core + React Three Fiber + scene) | 936.8 KB | **249.1 KB** | Only when the learner enters the canteen (lazy). E2E test confirms the splash screen does not request it. |
| CSS | 21.6 KB | 5.5 KB | First load |
| `dist/` without source maps (incl. fonts, icons) | 1.5 MB | — | — |
| Service-worker precache | 21 entries / 1,462 KB | — | After first visit (offline) |
| 3D model / texture files | 0 | — | The canteen is built from code; one 512×256 canvas texture is drawn at runtime |

### Scene cost (measured with `renderer.info`, identical at every viewport)

| Metric | Value | Budget used in tests |
|---|---|---|
| Draw calls | 58 | ≤ 100 |
| Triangles | 6,010 | ≤ 50,000 |
| Geometries / textures | 30 / 1 | textures ≤ 4 |
| Frames drawn while idle | 0 (render on demand) | E2E: frame counter unchanged over 800 ms idle |
| Frames while the tab is hidden | 0 (`frameloop="never"`) | E2E test |
| "Enter the canteen" → first frame | 680–733 ms | Headless software rendering, warm local server; **not** a phone measurement |
| Shadow maps / post-processing | none (blob shadows, no tone mapping) | — |

Frame rate during drag/pinch on a real phone: **not measured** (no device). Rendering is on demand, so a still scene costs no GPU time.

### Phase 03 E2E coverage (all 6 viewport projects)

Lazy loading; scene draws within budget; all 11 objects reachable (single marker or cluster); markers ≥ 44 px, inside the stage, never overlapping each other or the tool buttons; tap selects with a typed `scene_object_selected` event; generous canvas hit area (48 px); drag rotation with limits, Reset view; two-finger pinch; wheel zoom clamp; keyboard (arrows, +/−, 0); markers are named buttons; cluster opens the nearby-object list; vendor and menu/price area selectable; selection never resizes the stage and the selected object keeps its own marker; rendering stops when hidden; idle = no frames; asset failure → fallback geometry; **no WebGL → accessible object list** (Chromium with WebGL disabled); first-run tutorial (5 steps, skip, replay from menu).

### Defects found and fixed during Phase 03

| # | Defect | How found | Fix |
|---|---|---|---|
| 1 | Marker at the bottom edge pushed 52 px away when clamping was enough | Unit test | Clamp the anchor into the stage before trying offsets |
| 2 | Draw-call stats read as 0 | Debug probe | Read `renderer.info` after the frame |
| 3 | Front cross beams hid the students' heads | Screenshot review | Beams removed |
| 4 | Markers placed under the Reset view / Object list buttons | Screenshot review | 60 px reserved strip + unit and E2E checks |
| 5 | On tall portrait phones (393×852, 412×915) the drinks fridge and order tickets were outside the view | E2E (11 objects reachable) | Default camera distance fitted to the stage's aspect ratio (`defaultOrbitFor`) |
| 6 | Selecting an object grew the mission panel, shrank the 3D stage (to 127 px on 320×568), moved every marker and dropped keyboard focus | E2E (focus/pressed state lost) + measurement | Panel body has a reserved height; compact one-line card on short portrait phones; selected object is "pinned" so it is never folded into a cluster |
| 7 | When no vertical spot was free, a crowded object could only join the selected marker as a cluster | Unit test written for #6 | Sideways offsets tried before clustering |
| 8 | Selected object's name tag hidden under the tool buttons on small phones | Screenshot review | Tag flips above the marker near the bottom and aligns to the edge near the sides |
| 9 | Test harness: an array option was read by Playwright as a fixture tuple; pinch/keyboard checks read state before React committed it | E2E | String pattern option; polling assertions |

### Known open items (Phase 03)

- **3D chunk is 249 KB gzip.** It is lazy and cached offline, but on a slow 3G link the first canteen visit can take several seconds (the Loading panel is shown). Reducing it needs a custom Three.js build or dropping React Three Fiber; not attempted in this phase.
- On landscape phones (667×375) and 320×568, several objects share cluster markers, so they need two taps (marker → list). The Object list is always one tap away.
- On short portrait phones the selected-object card shows one line of the description (full text in the Object list and to screen readers).
- iOS Safari WebGL, real touch gestures, GPU frame rate, battery and heat: **not verified** on hardware.
- `npm audit`: unchanged (4 moderate, build-time only).

## Phase 02 (build 0.2.0, content map01-c0.1, 2026-12-15)

Environment: Linux cloud container, Node 22.23.5, Chromium from Playwright 1.63 (headless).

| Check | Command | Result |
|---|---|---|
| Type check (strict) | `npm run typecheck` | Pass, 0 errors |
| Unit + integration | `npm test` | **46 passed, 0 failed** (5 files) |
| Production build | `npm run build` | Pass. JS 102.5 KB gzip, CSS 4.6 KB gzip, `dist/` 566 KB without source maps, precache 20 entries / 535 KB |
| End-to-end | `npm run e2e` | **118 passed, 0 failed, 8 skipped** (skips are axe/high-contrast checks limited to selected viewports by design) |
| Console errors / HTTP errors | automatic in every E2E test | none |
| axe-core WCAG 2.1 A/AA | E2E, 3 viewports + high-contrast/large-text run | 0 violations |
| Manual visual review | screenshots at 375×667, 320×568, 667×375 | Issues found and fixed (below) |

### E2E viewport matrix (all emulated in Chromium)

| Project | Viewport | Result |
|---|---|---|
| desktop-chromium | 1280×800 | Pass |
| iphone-se-emu | 375×667, touch, iOS UA | Pass |
| iphone-15-emu | 393×852, touch, iOS UA | Pass |
| small-320-emu | 320×568, touch, iOS UA | Pass |
| pixel-7-emu | 412×915, touch, Android UA | Pass |
| landscape-phone-emu | 667×375, touch, iOS UA | Pass |

### Real-device matrix (spec §20.4)

| Device / browser | Status |
|---|---|
| Recent iPhone, Safari | **Not yet verified.** No device in this environment. |
| Older/smaller iPhone, Safari | **Not yet verified** |
| Android phone, Chrome | **Not yet verified** |
| Desktop Chrome | Emulated only (headless Chromium) |
| Desktop Safari / Firefox | **Not tested.** WebKit and Firefox are not installed here. |

### Defects found and fixed during Phase 02

| # | Defect | How found | Fix |
|---|---|---|---|
| 1 | Hash typed while the app was open was ignored silently (no unlock, but no message, hash left in URL) | E2E | `hashchange` handler, hash cleared |
| 2 | Splash Start button below the fold in landscape (667×375) | E2E | Two-column landscape splash |
| 3 | HUD brand/map title truncated at 375 px and 320 px | Screenshot review, then new E2E test | XP/stars moved to rail row; compact narrow layout |
| 4 | Lock message covered the stage rail | Screenshot review, then new E2E test | Message rendered inside the stage area |
| 5 | Landscape mission panel left only a thin strip for the scene | Screenshot review | Side panel in landscape; area test tightened to ≥ 33 % |
| 6 | Thai level labels drawn as nested pills | Screenshot review | Child-only CSS selector |
| 7 | Input/choice borders 1.55:1 and switch track 1.70:1 (below WCAG 1.4.11's 3:1) | Contrast calculation (axe does not check this) | New `--control-line` token, 3.9–4.1:1 |
| 8 | High-contrast mode made the main button text 3.58:1 (worse than normal) | Contrast calculation | Keep original orange (6.8:1) + dark outline; new axe test in high-contrast mode |
| 9 | Thai text in mixed elements fell back to the system font before Noto Sans Thai | Code review | Font stack order fixed |

### Known open items

- `npm audit`: 4 moderate advisories in build-time tooling (`minimatch` via `workbox-build`, used by vite-plugin-pwa). They do not ship to learners. The only automatic fix downgrades vite-plugin-pwa to an older major version. Re-check at Phase 10.
- iOS Safari specifics (safe-area insets on a notched phone, `100dvh` with the toolbar, add-to-home-screen) are designed for but **not verified** on hardware.
