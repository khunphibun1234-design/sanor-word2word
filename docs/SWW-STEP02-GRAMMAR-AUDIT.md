# SWW-STEP02 · English Grammar and Usage Audit

Reviewer: the developer (AI-assisted review). **This is not a human expert review.** Every judgement below that is
not a structural rule is marked for manual language review in `SWW-STEP02-EXPERT-REVIEW-FORM.md`.

Standard: British English in authored learning content (§7). American spelling in a learner's typed answer is never
marked wrong; no Map 01 typed-recall word has a British/American spelling difference.

## 1. Method

1. A TypeScript-AST extractor collected every string literal, template and JSX text in `src/` (1,498 strings before,
   1,789 after; the increase is the new vocabulary master). Full list: `content-inventory.csv` in the review package.
2. All learner-facing learning content (content.ts, practice.ts, interaction.ts, transfer.ts, the talk-card and
   personalise generators, hint/feedback screens) was read line by line against the §7 checklist.
3. Every dynamically generated sentence was enumerated: 24 personalise combinations and 26,208 talk-card plans
   (65 distinct lines). A forbidden-pattern scan runs over all of them in CNT-026.
4. UI chrome (navigation, teacher dashboard, errors) was scanned for spelling variety, mastery claims and
   misleading status words.

## 2. Findings by type (STEP 02 §7 classification)

| Type | Count | Items (see Content Change Log) |
|---|---:|---|
| Actual grammatical error | 2 | C12 W04 clue pronoun reference; M01 T02 listener option perspective ("What would I like?") |
| Incorrect or unclear meaning | 7 | C05 W02 clue names the answer; C17 W07 clue points at the ticket, not the verb; C22 W09 clue "pay too much"; C06/C09/C13 Thai meanings too narrow or wrong sense (Thai audit); R06 W09 cloze missing price |
| Ambiguous scored item | 5 | R01–R05 cloze distractors that also completed the sentence |
| Unnatural expression | 5 | G01 "Can I have bottled water?"; G03 "Do you have a sandwich?"; G04 bare noun before "is sold out"; G05 drink requests; C21 Thai translationese |
| Internal inconsistency | 5 | C14, M02, M04, S02, S06 |
| Pedagogical simplification (kept or upgraded) | 4 | C03, C10, S01, M03 — the shorter forms were not wrong; owner examples now model "some" / quantity |
| Stylistic preference | 5 | C01, C20, G02, G06, and the "first try" wording (changed to "first time" by owner decision O02/O04, see §4) |

Not counted as errors: short A1 forms such as "Is it spicy?", "Yes, it is. / No, it isn’t.", "Here you are.",
"How much is it?". They are correct and appropriate.

## 3. Checklist results for the core learning content

| Check | Result |
|---|---|
| Subject–verb agreement | Fixed generator risk ("the sandwiches are"; "the noodles are" in teacher notes). P03/P09 frames are only filled with singular or uncountable items (CNT-024, CNT-055). |
| Articles | "the menu", "the price of the noodle soup", "Sorry, the … is sold out." (CNT-025). |
| Countable/uncountable | rice, water, chicken (meat), change (money) uncountable; noodles plural; menu, price countable. No "a rice", "a water", "a chicken" (meal) is generated (CNT-026). |
| Question formation | All questions end with "?"; inversion correct (CNT-027). |
| Contractions / apostrophes | Typographic ’ everywhere in learner text (CNT-028; Zod rules). |
| Politeness | Requests model "please" (P01, P02, B02, W01, W04, talk card, personalise). |
| Perspective | Listener options now report the speaker's words (CNT-047). |
| Collocations | "ready to order", "a bottle of water", "pay with 50 baht", "enough money". |
| Capitalisation | Sentence case for content; "Thai tea" keeps the proper adjective. |
| Spelling variety | British forms used where they occur: personalise, recognise, practise (verb), practice (noun, 8 uses checked). No American spellings found in learner text. |

## 4. Items reviewed and kept (acceptable)

- "first try": acceptable international English. **Owner decision: the whole app now says "first time"** (report,
  retrieval and review summaries, teacher-dashboard support reason).
- P08 "Here is your change." and T12 frame keep the full form; the W09 card example uses the spoken contraction.
  Both are correct.
- T03 example "Do you have rice?": correct; "any" is optional with uncountable nouns.
- "Ask for a sandwich. Your partner says it is sold out." (talk-card goal): acceptable instruction language.
- "Is it spicy?" on the talk card for a dessert or a sandwich: grammatical, but an odd question for those foods;
  logged for STEP 03/04 (content choice, not grammar).
- "OK" in "spicy food is OK": accepted British spelling.

## 5. Hint and feedback language (§18)

Read every feedback string in RetrievalScreen, SentenceBuilder, InteractScreen and TransferScreen. They describe the
next action ("Take it out", "Look at the pattern", "Read the sentence again"), never call the learner wrong or claim
mastery ("This is practice, not a test score"; "not a grade or a CEFR level"). No change needed. Evidence
classification text from STEP 01 was not touched.

## 6. UI status words (§22)

"Saved" appears only with local meaning ("Saved on this device", "Your plan is saved on this device",
"Note saved."). No "Submitted" or "Connected" claim refers to a server action that did not happen; the pair
connection banner reports the real channel state. No change.
