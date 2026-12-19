# SWW-STEP02 · Customer and Vendor Dialogue Audit (Stages 5–6)

Protocol, turn IDs, speakers, functions, hint ceiling (3), reveal rule, information gap, budgets and prices are
unchanged (CNT-046, CNT-050). Hints still contain no private card facts (CNT-048).

## 1. Turns T01–T13

| Turn | Speaker | Goal | Frame (L2) | L3 example (**Example only**) | Listener options (function turns) | STEP 02 |
|---|---|---|---|---|---|---|
| T01 | Customer | Greet the vendor. | Hello! | Hello! Good afternoon. | A greeting · A price · Goodbye | Kept |
| T02 | Vendor | Greet the customer and ask what they want. | What would you like? | Hello! What would you like? | **What would you like?** · Is it spicy? · Here is your change. | Option 1 fixed (M01) |
| T03 | Customer | Ask for your first-choice meal. | Do you have ___? | Do you have rice? | (meal list) | Kept |
| T04 | Vendor | Check your card. Tell the customer if you have it. | Sorry, ___ is sold out. | Sorry, the rice is sold out. | They have it · It is sold out | Kept |
| T05 | Vendor | Suggest a meal you have today. | Would you like ___ instead? | Would you like fish instead? | (meal list) | Kept |
| T06 | Customer | Check if this meal is spicy. | Is it spicy? | Is it spicy? | Is it spicy? · How much is it? · Do you have water? | Kept |
| T07 | Vendor | Check your card. Answer the spice question. | Yes, it is. / No, it isn’t. | No, it isn’t spicy. | Yes, it is spicy · No, it is not spicy | Kept |
| T08 | Customer | Order your drink. | Can I have ___? | **Can I have some milk, please?** | (drink list) | Example fixed (M03) |
| T09 | Customer | Ask the total price. | How much is it? | How much is it? | How much is it? · Is it spicy? · Thank you. | Kept |
| T10 | Vendor | Add the prices on your card. Tell the total. | It’s ___ baht. | It’s 15 baht. | (amounts) | Kept |
| T11 | Customer | Pay with the money on your card. | Here you are. ___ baht. | Here you are. 100 baht. | (amounts) | Kept |
| T12 | Vendor | Work out the change. Give it to the customer. | Here is your change. ___ baht. | **Here is your change. 85 baht.** | (amounts) | Example fixed (M04) |
| T13 | Customer | Thank the vendor and say goodbye. | Thank you. Goodbye! | Thank you. Goodbye! | **Thank you. Goodbye!** · Do you have noodles? · How much is it? | Option 1 fixed (M02) |

## 2. Perspective

The listener confirms *what they heard*. Option labels are therefore the speaker's words. "What would I like?" (T02)
was the listener paraphrasing in the first person, which reads like a different question; now the vendor's exact
words are shown (CNT-047). Other non-function labels ("They have it", "It is sold out", "Yes, it is spicy") are the
listener's report of the content, which is consistent within each turn.

## 3. Neutral example values (information gap)

| Value | Neutral example | Real values in the Lunch Mission | Overlap? |
|---|---|---|---|
| Total | 15 baht | 25 · 30 · 35 | No |
| Payment | 100 baht | budgets 40 · 50 · 60 (default 50) | No (100 is a listener distractor, never correct) |
| Change | 85 baht | 5 · 10 · 15 · 20 · 25 · 30 · 35 | No |
| Food / drink | rice, fish, milk | noodle soup, chicken and rice, curry, bottled water, orange juice | No (rice appears only inside "chicken and rice"; the example uses rice alone) |

The three amounts are now consistent (100 − 15 = 85). The L3 note starts with **"Example only:"** (CNT-049).

## 4. Customer and vendor language

Customer lines model polite requests ("please", "Can I have …?", "Thank you. Goodbye!"). Vendor lines model service
language ("What would you like?", "Sorry, the … is sold out.", "Would you like … instead?", "Here is your change.").
Appropriacy for Thai Grade 8 learners is a human judgement: manual language review (CNT-044, CNT-045).

## 5. Personalise (Stage 5)

24 combinations (backup meal 2 × drink 2 × spice 2 × budget 3) give 4 distinct sentence pairs (CNT-043):

| Backup meal | Drink | Sentence 1 | Sentence 2 |
|---|---|---|---|
| chicken and rice | bottled water | I’d like chicken and rice, please. | Can I have a bottle of water, please? |
| chicken and rice | orange juice | I’d like chicken and rice, please. | Can I have some orange juice, please? |
| spicy curry with rice | bottled water | I’d like spicy curry with rice, please. | Can I have a bottle of water, please? |
| spicy curry with rice | orange juice | I’d like spicy curry with rice, please. | Can I have some orange juice, please? |

Spice and budget do not change the sentences; the existing choice checks (spicy backup with "no spicy", over budget)
are unchanged. Full list: `personalise-combinations.csv`.
