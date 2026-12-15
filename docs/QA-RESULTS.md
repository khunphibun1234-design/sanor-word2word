# QA results

Every row records what was actually run. "Emulated" means Chromium with a phone-sized viewport, touch and a mobile user agent. **It is not a real device.**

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
