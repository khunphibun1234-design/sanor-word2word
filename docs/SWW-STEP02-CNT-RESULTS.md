# SWW-STEP02 · CNT-001 – CNT-060 Results

Command: `npx vitest run tests/unit/step02content.test.ts tests/unit/step02version.test.ts`
(also part of the full `npm test` run; raw JSON: `logs/step02-cnt.json`).

Result: **61 test cases, 61 passed** (CNT-060 has two cases: a structural check and a real-store check). Distinct
scenarios: 60/60 passed.

Classification: **AUTOMATED 43 scenarios** (fully decided by code) · **COMBINED 17 scenarios** (the automated part
passed; the language judgement is **pending** manual or expert review) · **MANUAL LANGUAGE REVIEW only: 0** ·
**EXPERT REVIEW REQUIRED only: 0**. A COMBINED pass is **not** a claim that the English is natural, that the Thai
is a good translation or that an item suits a CEFR level.

| ID | Class | Scenario (test name) | Automated result | Human judgement still needed | File |
|---|---|---|---|---|---|
| CNT-001 | AUTOMATED | exactly ten target vocabulary words | PASSED | — | step02content.test.ts |
| CNT-002 | AUTOMATED | all target Word IDs and headwords remain unchanged | PASSED | — | step02content.test.ts |
| CNT-003 | AUTOMATED | no duplicate target Word IDs | PASSED | — | step02content.test.ts |
| CNT-004 | AUTOMATED | every word has an English headword | PASSED | — | step02content.test.ts |
| CNT-005 | COMBINED | every word has a Thai meaning (quality: MANUAL LANGUAGE REVIEW) | PASSED | MANUAL LANGUAGE REVIEW / EXPERT REVIEW: Thai meaning quality | step02content.test.ts |
| CNT-006 | COMBINED | every word has a word class matching the card (sense fit: EXPERT REVIEW REQUIRED) | PASSED | MANUAL LANGUAGE REVIEW / EXPERT REVIEW: word sense fit | step02content.test.ts |
| CNT-007 | AUTOMATED | every word has a core example, and the card shows exactly that example | PASSED | — | step02content.test.ts |
| CNT-008 | AUTOMATED | every core example uses the target word | PASSED | — | step02content.test.ts |
| CNT-009 | COMBINED | every core example has a Thai translation (quality: MANUAL LANGUAGE REVIEW) | PASSED | MANUAL LANGUAGE REVIEW / EXPERT REVIEW: Thai example quality | step02content.test.ts |
| CNT-010 | AUTOMATED | every word has a valid, unique scene-object reference | PASSED | — | step02content.test.ts |
| CNT-011 | AUTOMATED | every word has valid audio references (word and example) | PASSED | — | step02content.test.ts |
| CNT-012 | AUTOMATED | syllable segments and spelling are consistent; phonetic syllables are kept apart | PASSED | — | step02content.test.ts |
| CNT-013 | AUTOMATED | stress positions are within bounds and match the IPA stress mark | PASSED | — | step02content.test.ts |
| CNT-014 | AUTOMATED | pronunciation verification status is recorded, and no unverified source is claimed | PASSED | — | step02content.test.ts |
| CNT-015 | AUTOMATED | no unintended duplicate headwords | PASSED | — | step02content.test.ts |
| CNT-016 | COMBINED | ten Support examples are present (level fit: EXPERT REVIEW REQUIRED) | PASSED | MANUAL LANGUAGE REVIEW / EXPERT REVIEW: level fit of Support examples | step02content.test.ts |
| CNT-017 | COMBINED | ten Core examples are present (level fit: EXPERT REVIEW REQUIRED) | PASSED | MANUAL LANGUAGE REVIEW / EXPERT REVIEW: level fit of Core examples | step02content.test.ts |
| CNT-018 | COMBINED | ten Challenge examples are present (level fit: EXPERT REVIEW REQUIRED) | PASSED | MANUAL LANGUAGE REVIEW / EXPERT REVIEW: level fit of Challenge examples | step02content.test.ts |
| CNT-019 | COMBINED | all thirty examples have Thai translations (quality: MANUAL LANGUAGE REVIEW) | PASSED | MANUAL LANGUAGE REVIEW / EXPERT REVIEW: Thai quality of 30 examples | step02content.test.ts |
| CNT-020 | AUTOMATED | no required example is empty, and support/core/challenge are distinct for each word | PASSED | — | step02content.test.ts |
| CNT-021 | AUTOMATED | all twelve existing pattern IDs are preserved | PASSED | — | step02content.test.ts |
| CNT-022 | AUTOMATED | the six core patterns and their build tasks still match | PASSED | — | step02content.test.ts |
| CNT-023 | AUTOMATED | sentence placeholders are valid (at most one ___, never inside a word) | PASSED | — | step02content.test.ts |
| CNT-024 | COMBINED | singular/plural substitution: P03/P09 are filled only with singular or uncountable items | PASSED | MANUAL LANGUAGE REVIEW / EXPERT REVIEW: naturalness of substitutions | step02content.test.ts |
| CNT-025 | AUTOMATED | required articles are preserved in models and examples | PASSED | — | step02content.test.ts |
| CNT-026 | AUTOMATED | countability-sensitive generated phrases (no "a rice", no "Can I have bottled water?") | PASSED | — | step02content.test.ts |
| CNT-027 | AUTOMATED | questions end with "?" and statements do not | PASSED | — | step02content.test.ts |
| CNT-028 | AUTOMATED | contractions use the typographic apostrophe (’) everywhere in learner text | PASSED | — | step02content.test.ts |
| CNT-029 | AUTOMATED | all ten target words are represented in every set and in the clozes | PASSED | — | step02content.test.ts |
| CNT-030 | AUTOMATED | the fifteen-item activity remains intact (10 primary + 5 revisits) | PASSED | — | step02content.test.ts |
| CNT-031 | AUTOMATED | every multiple-choice item offers its intended correct answer, and only that is marked right | PASSED | — | step02content.test.ts |
| CNT-032 | AUTOMATED | distractor IDs do not duplicate the answer or each other | PASSED | — | step02content.test.ts |
| CNT-033 | COMBINED | cloze answers complete the sentence; known second answers are removed (naturalness: MANUAL LANGUAGE REVIEW) | PASSED | MANUAL LANGUAGE REVIEW / EXPERT REVIEW: naturalness of cloze stems; residual distractors | step02content.test.ts |
| CNT-034 | AUTOMATED | no empty answer options | PASSED | — | step02content.test.ts |
| CNT-035 | AUTOMATED | typed recall keeps the approved variants (case, spaces, final full stop, W03 “noodle”) and nothing more | PASSED | — | step02content.test.ts |
| CNT-036 | AUTOMATED | monetary examples are internally consistent | PASSED | — | step02content.test.ts |
| CNT-037 | AUTOMATED | all six existing tasks are available, with the same kinds | PASSED | — | step02content.test.ts |
| CNT-038 | AUTOMATED | every intended token order is constructible from the tiles | PASSED | — | step02content.test.ts |
| CNT-039 | COMBINED | every accepted sequence is an approved sentence (approval list: MANUAL LANGUAGE REVIEW) | PASSED | MANUAL LANGUAGE REVIEW / EXPERT REVIEW: approval of accepted outputs | step02content.test.ts |
| CNT-040 | AUTOMATED | distractor tiles and wrong orders are rejected | PASSED | — | step02content.test.ts |
| CNT-041 | AUTOMATED | missing-word tasks have exactly one valid answer key | PASSED | — | step02content.test.ts |
| CNT-042 | AUTOMATED | pattern-selection tasks match their function | PASSED | — | step02content.test.ts |
| CNT-043 | COMBINED | all 24 meal × drink × spice × budget combinations give the reviewed sentences | PASSED | MANUAL LANGUAGE REVIEW / EXPERT REVIEW: naturalness of the 4 sentence pairs | step02content.test.ts |
| CNT-044 | COMBINED | customer language: polite, approved frames (appropriacy: MANUAL LANGUAGE REVIEW) | PASSED | MANUAL LANGUAGE REVIEW / EXPERT REVIEW: customer appropriacy | step02content.test.ts |
| CNT-045 | COMBINED | vendor language: approved frames (appropriacy: MANUAL LANGUAGE REVIEW) | PASSED | MANUAL LANGUAGE REVIEW / EXPERT REVIEW: vendor appropriacy | step02content.test.ts |
| CNT-046 | AUTOMATED | T01–T13 turn IDs remain intact and in order | PASSED | — | step02content.test.ts |
| CNT-047 | AUTOMATED | listener options report what the speaker said (no switched perspective) | PASSED | — | step02content.test.ts |
| CNT-048 | AUTOMATED | early hints (L0–L2) and the L3 example never expose private card data | PASSED | — | step02content.test.ts |
| CNT-049 | AUTOMATED | neutral example values never equal a real total, budget or change of the mission | PASSED | — | step02content.test.ts |
| CNT-050 | AUTOMATED | all ten mission communication functions remain available | PASSED | — | step02content.test.ts |
| CNT-051 | AUTOMATED | all six partner types remain available | PASSED | — | step02content.test.ts |
| CNT-052 | COMBINED | all six place phrases are listed (fit of "menu" at home: STEP 04 decision) | PASSED | MANUAL LANGUAGE REVIEW / EXPERT REVIEW: fit of place phrases (home + menu) | step02content.test.ts |
| CNT-053 | COMBINED | all eight food phrases build grammatical lines | PASSED | MANUAL LANGUAGE REVIEW / EXPERT REVIEW: food phrase naturalness | step02content.test.ts |
| CNT-054 | COMBINED | all six drink phrases use a quantity phrase in requests | PASSED | MANUAL LANGUAGE REVIEW / EXPERT REVIEW: drink phrase naturalness | step02content.test.ts |
| CNT-055 | AUTOMATED | every generated sold-out sentence has subject–verb agreement | PASSED | — | step02content.test.ts |
| CNT-056 | AUTOMATED | all six Can-do statements are present; cd0 is the owner wording and the briefing shows it | PASSED | — | step02content.test.ts |
| CNT-057 | COMBINED | each Can-do has a Thai version (correspondence of meaning: MANUAL LANGUAGE REVIEW) | PASSED | MANUAL LANGUAGE REVIEW / EXPERT REVIEW: EN–TH Can-do correspondence | step02content.test.ts |
| CNT-058 | AUTOMATED | historical vocabulary IDs and the answer keys (word IDs) are unchanged | PASSED | — | step02content.test.ts |
| CNT-059 | AUTOMATED | the STEP 01 suites run in the same run (see test log); this file imports none of their fixtures | PASSED | — | step02content.test.ts |
| CNT-060 | AUTOMATED | a c0.3 learner keeps progress, responses and c0.3 labels; only new events say c0.4 | PASSED | — | step02version.test.ts |
| CNT-060 | AUTOMATED | the content-version bump does not relabel old evidence (covered with a real store in step02version) | PASSED | — | step02content.test.ts |

## STEP 02.1 additions (CNT-061 – CNT-077)

CNT-061 – CNT-076b are in `tests/unit/step021.test.ts` (17 tests, all pass on the final code). CNT-077 is in
`tests/e2e/practice.spec.ts` (pass in all six viewports). Details: STEP 02.1 package, documents 04 and 07.
