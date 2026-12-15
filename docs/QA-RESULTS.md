# QA results

Every row records what was actually run. "Emulated" means Chromium with a phone-sized viewport, touch and a mobile user agent. **It is not a real device.**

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
