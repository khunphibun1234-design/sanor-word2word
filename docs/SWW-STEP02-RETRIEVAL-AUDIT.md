# SWW-STEP02 · Retrieval Audit (Stage 3)

Structure unchanged: 15 items per set (10 primary + 5 delayed revisits), six item types, one hint level, answer keys
are word IDs (CNT-029 – CNT-032). Choice items other than cloze use three random other target words as distractors;
cloze items use the hand-picked options in `practice.ts`.

## 1. Cloze items (after STEP 02)

| Word | Stem | Options | Filled sentence | Status |
|---|---|---|---|---|
| W01 | Look at the ___. It shows all the food and the prices. | menu · change · spicy · enough | Look at the menu. It shows all the food and the prices. | Kept |
| W02 | Chicken and ___ is 25 baht. | rice · spicy · enough · order | Chicken and rice is 25 baht. | Kept ("Chicken and rice" is one dish → "is") |
| W03 | I don’t want rice today. Do you have any ___? | noodles · price · spicy · enough | … Do you have any noodles? | **Changed** (R01) |
| W04 | I’m thirsty. Can I have some ___? | water · spicy · menu · price | … Can I have some water? | **Changed** (R02) |
| W05 | I don’t eat meat, so no ___ for me, please. | chicken · menu · enough · price | … so no chicken for me, please. | **Changed** (R03) |
| W06 | This curry is very ___. I need some water! | spicy · enough · price · menu | This curry is very spicy. … | Kept |
| W07 | Are you ready to ___? What would you like? | order · enough · menu · price | Are you ready to order? … | **Changed** (R04) |
| W08 | The ___ of the noodle soup is 20 baht. | price · spicy · menu · enough | The price of the noodle soup is 20 baht. | **Changed** (R05) |
| W09 | Your lunch costs 30 baht. You pay with 50 baht. Here’s your ___: 20 baht. | change · price · menu · spicy | … Here’s your change: 20 baht. | **Changed** (R06; 50 − 30 = 20) |
| W10 | I only have 10 baht. I don’t have ___ money for lunch. | enough · spicy · price · menu | … I don’t have enough money for lunch. | **Changed in STEP 02.1** (S02; GPT-F08) |

## 2. Ambiguity review

Each distractor was tested by substitution. Removed: every distractor that produced a grammatical **and** sensible
sentence (R01–R05). Remaining distractors are ungrammatical in the slot ("any enough", "very price", "ready to menu")
or grammatical only with a nonsensical meaning (W05 "no menu for me"). STEP 02 had also listed W10 "Is that change for
lunch?" here; the independent review (SWW-QA-003, GPT-F08) showed that it can be read as sensible, so W10 was revised in
STEP 02.1 (§5).

Random distractors (meaning-to-word, word-to-meaning, word-to-object, audio-to-word) are whole target words or their
Thai meanings, so only one option matches the prompt; no change.

## 3. Money consistency

All money in retrieval content is consistent with the Map 01 menu: chicken and rice 25 baht (W02), noodle soup
20 baht (W08), 50 − 30 = 20 baht change (W09), 10 baht is not enough for any meal (W10). CNT-036.

## 4. Typed recall (owner decision taken 2026-12-19)

`normaliseTyped` accepts case, extra spaces and one final full stop/question mark/exclamation mark. **By owner
decision, W03 also accepts the singular "noodle"** (`typedRecallVariants: ['noodle']` in the vocabulary master, read by
`isCorrect`). No other word has a variant; "menus" for W01 is still not accepted (CNT-035). Note for comparison:
a typed "noodle" counted wrong in c0.3 and counts right in c0.4.

## 5. Historical comparability

Answer keys are unchanged, so first-try and unaided results from c0.3 and c0.4 can be compared per word with a
note that the W03, W04, W05, W07, W08 clozes are stricter in c0.4 (one less defensible distractor) and the W03 stem
no longer contains "noodle". Each retrieval event carries its content version.

## 5. STEP 02.1 distractor review: W05 and W10 (GPT-F08)

Method: each option was put into the stem and judged for grammar, meaning in the canteen context, uniqueness of the key,
suitability for A1–A2, coverage of the target, and whether word class alone removes it. This is the developer's
analytical judgement. No item statistics exist yet (no class has used c0.4); nothing here is a psychometric result.

**W05** "I don’t eat meat, so no ___ for me, please." (key chicken) · decision **RETAIN, scored**.

| Option | Filled | Grammar | Meaning | Note |
|---|---|---|---|---|
| chicken (key) | so no chicken for me | ✓ | ✓ (chicken is meat) | Needs the meaning link meat → chicken: good for A2 |
| menu | so no menu for me | ✓ | ✗ not linked to "I don’t eat meat" | Plausible only with a different reason |
| price | so no price for me | ✓ | ✗ | |
| enough | so no enough for me | ✗ ("no enough") | — | Word class removes it, so in practice there are 3 options |

Risk: a negative stem ("don’t … no") can be harder to read for A1 learners. A positive stem is possible later, but only
with owner approval. The key is unique, so no change in STEP 02.1.

**W10** · decision **REVISE, scored** (existing target words only; no new assessed vocabulary).

STEP 02 stem: "I only have 10 baht. Is that ___ for lunch?" (enough · spicy · change · price). "Is that change for
lunch?" can be read as sensible (*that* = the coins), and almost any noun fits "Is that ___ for lunch?", so the key
was not clearly unique.

STEP 02.1 stem: "I only have 10 baht. I don’t have ___ money for lunch." (enough · spicy · price · menu).

| Option | Filled | Grammar | Meaning | Note |
|---|---|---|---|---|
| enough (key) | I don’t have enough money for lunch | ✓ | ✓ (10 baht is less than every meal) | A2 pattern *enough + noun* |
| spicy | I don’t have spicy money | ✓ (adjective + noun) | ✗ | Removed by meaning |
| price | I don’t have price money | ✗ not a standard compound | ✗ | |
| menu | I don’t have menu money | ✗ not a standard compound | ✗ | |

Distractors *change*, *rice*, *chicken*, *water* and *noodles* were not used: *water money* / *rice money* ("money for
water/rice") and *change* (money) could be read as sensible. The new stem does not contain the answer (CNT-033), and the
money is consistent with the menu (CNT-036; CNT-072). Remaining risk: *spicy money* is grammatical, so a learner
removes it by meaning, not by word class. Teacher review is still recommended (expert review form CLZ-W10).

Formative-only was considered for both and not chosen: each key is unique after STEP 02.1, and the item scores stay as
in STEP 02 (one point for the first answer).
