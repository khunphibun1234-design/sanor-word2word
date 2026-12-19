# SWW-STEP02 · Sentence Builder Audit (Stage 4)

Six tasks, same IDs, kinds, patterns, goals, target words, hint ladder, scoring and threshold (CNT-037, CNT-058).

| Task | Kind | Pattern | Situation (EN / TH) | Model | Accepted outputs | STEP 02 |
|---|---|---|---|---|---|---|
| B01 | order | P01 | Order chicken and rice politely. / สั่งไก่กับข้าวอย่างสุภาพ | I’d like chicken and rice, please. | "I’d like chicken and rice please" · "I’d like rice and chicken please" | Thai situation fixed (S04) |
| B02 | missing | P02 | Ask for some water politely. / ขอน้ำอย่างสุภาพ | Can I have some water, please? | have (options have / has / having / to have) | Model, frame, situation changed (S01, S02) |
| B03 | order | P03 | Ask the price of the noodle soup. / ถามราคาก๋วยเตี๋ยวน้ำ | How much is the noodle soup? | "How much is the noodle soup" (distractor "are") | Kept |
| B04 | missing | P04 | You have your food and drink. Ask for the total price. / ได้อาหารและเครื่องดื่มแล้ว ถามราคารวม | How much is it? | much (options much / many / price / old) | Kept |
| B05 | order | P05 | Your first choice is noodles. Ask if the vendor has them. / อยากได้ก๋วยเตี๋ยว ถามว่ามีไหม | Do you have any noodles? | "Do you have any noodles" · "Do you have noodles" (distractor "does") | Model changed, tile "any" (t6) added, second order accepted (S03) |
| B06 | frame | P06 | You cannot eat spicy food. Check the curry before you buy it. / กินเผ็ดไม่ได้ ถามเรื่องแกงก่อนซื้อ | Is it spicy? | P06 (options P05 / P06 / P01 / P04) | Thai situation fixed (S05) |

## Checks

- Every accepted order is built from the task's own tiles, with no tile used twice (CNT-038).
- Every accepted order is in the approved-output list; the list itself is for manual review (CNT-039).
- Distractor tiles give "extra-word"; a wrong position gives "wrong-order"; too few tiles give "missing-words"
  (CNT-040). **Corrected in STEP 02.1 (GPT-F06):** in STEP 02 the diagnosis took its length from the first accepted
  answer only, so all 23 wrong orders of the short B05 answer "Do you have noodles?" were labelled "missing-words".
  `diagnose()` now compares the learner's tiles with every accepted answer as a multiset (see §STEP 02.1 below).
- Missing-word tasks have exactly one key, and frame + key = model (CNT-041).
- B06 asks for the function "check a food detail" → P06 (CNT-042).

## Alternatives considered and not added

- B01 without "please" ("I’d like chicken and rice"): not accepted; the task asks for a polite order.
- B03 "What’s the price of the noodle soup?": correct but uses different tiles; adding it would add tiles and change
  the task. Recorded for STEP 03 (pattern variety).
- B05 "Have you got any noodles?": correct British alternative; needs new tiles; STEP 03.

## Historical comparability

B05: tile ids t1–t5 keep their words, so a c0.3 answer "t1-t2-t3-t4" is still correct in c0.4 (CNT-058). B02: the key
"have" is unchanged. Build events carry the content version.

## STEP 02.1 · Feedback diagnosis (GPT-F06)

`diagnose(task, value)` in `src/learning/build/builder.ts`, for order tasks:

1. Exact sequence of any accepted answer → accepted (no problem).
2. A tile used more times than any accepted answer uses it (duplicate), or a tile in no accepted answer (distractor)
   → **extra-word**.
3. Exactly the tiles of an accepted answer (same multiset), wrong order → **wrong-order**. Message: "You have all the words you need.
   Check the word order."
4. A strict subset of an accepted answer (including empty) → **missing-words**.
5. Otherwise (more tiles than one answer needs, or tiles from two different answers) → **extra-word**.

Nothing assumes that `accepted[0]` is the shortest answer; the rule is generic and has no task-specific code.
Correctness is unchanged: an answer is correct only when it is exactly an accepted sequence, so scores, first-attempt
records and accepted answers are the same as in STEP 02. Only the feedback label changes. Evidence: CNT-061 – CNT-070,
CNT-076/076b (unit), CNT-077 (E2E, the message on screen), and `diagnose-before-after.csv` in the STEP 02.1 package
(23 B05 cases change missing-words → wrong-order; 3 duplicate-tile cases change wrong-order → extra-word; every other
case keeps its label).

Historical events: `sentence_submitted` and `sentence_feedback_viewed` keep the label recorded at the time. When a saved
wrong attempt is shown again, its label is recomputed with the new rule (CNT-069).
