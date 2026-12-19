# SWW-STEP02 · Sentence Patterns P01–P12

IDs, frames, functions and the six core patterns are unchanged (CNT-021, CNT-022). STEP 02 changed how patterns are
**filled** by generators, so that substitutions stay grammatical.

| ID | Frame | Function | Core | Substitution rule (STEP 02) | Example fills (generated or authored) |
|---|---|---|---|---|---|
| P01 | I’d like ___, please. | order food or drink | ✓ | Bare uncountable or dish name, or "a/an" + singular countable | I’d like chicken and rice, please. · I’d like a sandwich, please. |
| P02 | Can I have ___? | request an item | ✓ | Uncountable drinks take a quantity phrase (`requestPhrase`); "please" added in generated lines | Can I have a bottle of water, please? · Can I have some milk, please? |
| P03 | How much is ___? | ask the price of an item | ✓ | Singular or uncountable only; plural would need "are" | How much is the noodle soup? |
| P04 | How much is it? | ask the total price | ✓ | No slot | How much is it? |
| P05 | Do you have ___? | ask if an item is available | ✓ | Countable items use "any" + plural (`askPhrase`) | Do you have any noodles? · Do you have any sandwiches? · Do you have fried rice? |
| P06 | Is it spicy? | check a food detail | ✓ | No slot | Is it spicy? |
| P07 | Here you are. | give money or an item | | No slot | Here you are. 50 baht. |
| P08 | Here is your change. | give change | | Full form kept; "Here’s" is an accepted spoken form | Here is your change. 85 baht. (neutral example) |
| P09 | Sorry, ___ is sold out. | report that an item is unavailable | | Definite article; plural items use their own line (`soldOutLine`) | Sorry, the noodle soup is sold out. · Sorry, the sandwiches are sold out. |
| P10 | Would you like ___ instead? | suggest an alternative | | Bare dish name | Would you like fish instead? (neutral example) |
| P11 | Yes, please. / No, thank you. | accept or decline | | No slot | — |
| P12 | Thank you. | close politely | | No slot | Thank you. Goodbye! |

## Never generated (enforced by CNT-026 over all generated sentences)

"How much is the noodles?" · "The noodles is sold out." · "a rice" / "a water" / "a chicken" (meal) ·
"a sandwich is sold out" · "Can I have bottled water?" · "Do you have a sandwich?" · straight apostrophes ·
space before punctuation.

## Code

- `src/missions/map01-canteen/transfer.ts`: `requestPhrase(o)`, `askPhrase(o)`, `soldOutLine(o)`. A food/drink whose
  phrase starts with "a/an" must define `askPhrase` and `soldOutLine` (Zod refine), so a new countable item cannot
  silently produce "a … is sold out".
- `src/learning/personalise/personalise.ts`: the second personal sentence uses the same `requestPhrase`.

## Supporting expressions (not mandatory, not scored)

S01–S08 in the vocabulary master: "What would you like?", "Could you say that again, please?",
"Sorry, I didn’t catch that.", "Do you have anything cheaper?", "How much is that altogether?",
"I don’t have enough money.", "Can I have something that isn’t spicy?", "I think my change is incorrect."
They prepare clarification and repair language for STEP 03/04 (cd3 gap, see CEFR alignment).
