# SWW-STEP02 · Test Results

All commands ran on 2026-12-19 in the development container (Node v22.23.5, npm 10.9.9, Playwright 1.63 with the
pre-installed Chromium) against the working tree with the STEP 02 changes. Full logs are in the review package
(`logs/`).

| Check | Command | Result | Baseline (STEP 01 closed) |
|---|---|---|---|
| TypeScript | `npm run typecheck` | exit 0, no errors | exit 0 |
| Unit and integration | `npx vitest run` | **36 files, 432 passed, 0 failed** | 34 files, 371 passed |
| STEP 02 content suite | `npx vitest run tests/unit/step02content.test.ts tests/unit/step02version.test.ts` | **61 passed** (CNT-001 – CNT-060) | — (new) |
| Production build | `npm run build` | exit 0 (`✓ built in 585ms`, 243 modules) | exit 0 |
| Full E2E (6 viewports + axe) | `npx playwright test --trace off` (after a fresh build) | **461 passed, 49 skipped, 0 failed** (8.5 min) | 461 passed, 49 skipped, 0 failed |
| Pair E2E (two phones) | `npm run e2e:pair -- --trace off` | **4 passed** | 4 passed |

The 49 skips are the same viewport-specific skips as in the baseline (tests that only apply to another viewport).

## New tests (+61)

- `tests/unit/step02content.test.ts`: CNT-001 – CNT-060 (60 cases).
- `tests/unit/step02version.test.ts`: CNT-060 with a real store (c0.3 learner loaded by the c0.4 build).

## Existing tests updated for the new approved content (each with a comment; no assertion weakened)

| File | Change |
|---|---|
| tests/unit/content.test.ts | Exact list of words, Thai meanings, examples **and now also example Thai** (stricter than before). |
| tests/unit/transfer.test.ts | cd0 wording; "Do you have any sandwiches?"; "Sorry, the noodle soup is sold out." |
| tests/unit/personalise.test.ts | "Can I have some orange juice, please?" |
| tests/unit/mission.test.ts | T02 revealed value "What would you like?" |
| tests/unit/learningFlow.test.ts | Event envelope content version map01-c0.4 |
| tests/unit/dataIntegrity.test.ts | Report text "first time without help" (owner decision O02; same numbers) |
| tests/unit/step02content.test.ts | CNT-035 now requires W03 "noodle" accepted, and only for W03 (owner decision O01) |
| tests/e2e/vocabulary.spec.ts | Clue text, W02 example text and TTS strings, event content version |
| tests/e2e/transfer.spec.ts | Talk-card question |
| tests/e2e/interact.spec.ts, tests/e2e/journey.spec.ts, tests/e2e-pair/pair.spec.ts | T02/T13 listener option values |

## What the tests do not show

Automated tests verify structure, exact approved strings, answer relationships, all generated combinations and
regression behaviour. They do not prove that English is natural, that Thai translations are good, that items suit
Thai Grade 8 learners, or any CEFR alignment. Those are listed for human review (17 COMBINED scenarios; expert
review form, 162 items). No audio output was listened to.

Note on the STEP 01 baseline: the final GPT-F05 closure package has not yet been independently rerun by the external
reviewer.

## STEP 02.1 (SWW-DEV-002A, 2026-12-19, final code)

| Check | Result |
|---|---|
| Typecheck | pass |
| Unit (all) | 449 / 449 (37 files; +17 in `tests/unit/step021.test.ts`, CNT-061 – CNT-076b) |
| STEP 01 suites | 105 / 105 |
| STEP 02 suites | 61 / 61 |
| Build | pass |
| Full E2E | 467 passed, 49 skipped (by design), 0 failed — 516 tests (+6: CNT-077 in six viewports) |
| Pair E2E | 4 / 4 |

Before the fix, 10 of the first 15 STEP 02.1 tests failed (see the STEP 02.1 package, 07-REGRESSION-TEST-RESULTS).
Updated E2E: the B01 wrong-order check in `practice.spec.ts` now asserts the full new message (it previously checked
only the word "order"); this is a stricter assertion, not a weaker one.
