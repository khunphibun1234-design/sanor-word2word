# SWW-STEP02 · Vocabulary Master (Map 01)

Source of truth: `src/missions/map01-canteen/vocabularyMaster.ts` (Zod-validated at load; 10 records).
`content.ts` reads each card example (`example`, `exampleTh`) from the master's `core` example, so the learner card and the
master can never disagree. The learner card stays simple (word, Thai meaning, syllables, stress, one example, audio);
the other fields are for teachers, reviewers and STEP 03.

**Status of every record: `PENDING EXTERNAL VERIFICATION`.** The British IPA and phonetic syllables are the developer's
proposal. Cambridge Dictionary and Oxford Learner's Dictionaries could not be reached from the build environment
(DNS `ENOTFOUND`, host not in the network allowlist), so no dictionary was consulted and no citation is claimed.
Thai text is a developer draft and has not been checked by a human Thai–English reviewer.

**STEP 02.1 (SWW-QA-003):** the independent reviewer (ChatGPT) compared the proposed IPA with Cambridge Dictionary entries
and found it broadly consistent. This is recorded in each record's `externalCrossCheck` as an **AI-assisted dictionary
cross-check only**: it is not a human verification, the build environment still could not reach the dictionaries, and
no device audio was heard. For W03 the headword checked was "noodle"; the plural ending /z/ is the developer's notation.
The status therefore stays `PENDING EXTERNAL VERIFICATION`.

Example levels (Support / Core / Challenge) are instructional support labels. They are **not** CEFR levels.
No adaptive engine uses them (STEP 03 may).

## 1. Summary table

| ID | Headword | Class | Countability | Target sense | Thai meaning | British IPA (proposed) | Spelling syllables | Phonetic syllables | Stress |
|---|---|---|---|---|---|---|---|---|---|
| W01 | menu | noun | countable | a list of the food and drinks you can buy and their prices | รายการอาหาร | /ˈmen.juː/ | men·u | ˈmen.juː | 1 of 2 |
| W02 | rice | noun | uncountable | cooked rice served as food | ข้าว | /raɪs/ | rice | raɪs | 1 of 1 |
| W03 | noodles | noun | plural | long thin strips of food made from flour or rice, usually eaten in soup or fried | เส้นก๋วยเตี๋ยวหรืออาหารประเภทเส้น | /ˈnuː.dəlz/ | noo·dles | ˈnuː.dəlz | 1 of 2 |
| W04 | water | noun | uncountable | drinking water | น้ำดื่ม | /ˈwɔː.tə/ | wa·ter | ˈwɔː.tə | 1 of 2 |
| W05 | chicken | noun | uncountable | chicken meat as food | เนื้อไก่ | /ˈtʃɪk.ɪn/ | chick·en | ˈtʃɪk.ɪn | 1 of 2 |
| W06 | spicy | adjective | not-applicable | having a hot, burning taste from chilli | เผ็ด | /ˈspaɪ.si/ | spi·cy | ˈspaɪ.si | 1 of 2 |
| W07 | order | verb | not-applicable | to ask for food or drink in a shop, café or canteen | สั่งอาหาร | /ˈɔː.də/ | or·der | ˈɔː.də | 1 of 2 |
| W08 | price | noun | countable | the amount of money something costs | ราคา | /praɪs/ | price | praɪs | 1 of 1 |
| W09 | change | noun | uncountable | the money you get back when you pay more than the price | เงินทอน | /tʃeɪndʒ/ | change | tʃeɪndʒ | 1 of 1 |
| W10 | enough | determiner | not-applicable | as much as you need (before a noun: enough money) | พอ, เพียงพอ | /ɪˈnʌf/ | e·nough | ɪ.ˈnʌf | 2 of 2 |

## 2. Thirty differentiated examples (10 Support + 10 Core + 10 Challenge) with Thai

| ID | Level | English | Thai (draft, pending human review) |
|---|---|---|---|
| W01 | Support | The menu, please. | ขอเมนูหน่อยครับ/ค่ะ |
| W01 | Core | Can I see the menu, please? | ขอดูเมนูหน่อยได้ไหมครับ/คะ |
| W01 | Challenge | Could I see the menu before I order, please? | ขอดูเมนูก่อนสั่งอาหารได้ไหมครับ/คะ |
| W02 | Support | Rice, please. | ข้าวครับ/ค่ะ |
| W02 | Core | I’d like some rice, please. | ขอข้าวหน่อยครับ/ค่ะ |
| W02 | Challenge | I’d like a plate of rice with chicken, please. | ขอข้าวหนึ่งจานกับไก่ครับ/ค่ะ |
| W03 | Support | Noodles, please. | ก๋วยเตี๋ยวครับ/ค่ะ |
| W03 | Core | Do you have any noodles? | มีก๋วยเตี๋ยวไหมครับ/คะ |
| W03 | Challenge | Do you have any noodles that aren’t spicy? | มีก๋วยเตี๋ยวที่ไม่เผ็ดไหมครับ/คะ |
| W04 | Support | Water, please. | น้ำเปล่าครับ/ค่ะ |
| W04 | Core | Can I have a bottle of water, please? | ขอน้ำดื่มหนึ่งขวดได้ไหมครับ/คะ |
| W04 | Challenge | Could I have a bottle of water with my lunch, please? | ขอน้ำดื่มหนึ่งขวดกับอาหารกลางวันได้ไหมครับ/คะ |
| W05 | Support | Chicken, please. | ไก่ครับ/ค่ะ |
| W05 | Core | I’d like chicken and rice, please. | ขอไก่กับข้าวครับ/ค่ะ |
| W05 | Challenge | I’d like fried chicken and rice, but not too spicy, please. | ขอไก่ทอดกับข้าว แต่ไม่เผ็ดมากนะครับ/คะ |
| W06 | Support | Spicy? | เผ็ดไหม |
| W06 | Core | Is it spicy? | เผ็ดไหมครับ/คะ |
| W06 | Challenge | Is the curry very spicy, or just a little spicy? | แกงเผ็ดมาก หรือเผ็ดนิดหน่อยครับ/คะ |
| W07 | Support | Order now, please. | สั่งได้เลยครับ/ค่ะ |
| W07 | Core | Are you ready to order? | พร้อมสั่งอาหารหรือยังครับ/คะ |
| W07 | Challenge | I’m not ready to order yet. Could I have one more minute, please? | ฉันยังไม่พร้อมสั่งอาหาร ขอเวลาอีกหนึ่งนาทีได้ไหมครับ/คะ |
| W08 | Support | What’s the price? | ราคาเท่าไรครับ/คะ |
| W08 | Core | What’s the price of the noodle soup? | ก๋วยเตี๋ยวน้ำราคาเท่าไรครับ/คะ |
| W08 | Challenge | What’s the price of the chicken and rice with a bottle of water? | ไก่กับข้าวกับน้ำดื่มหนึ่งขวด ราคาเท่าไรครับ/คะ |
| W09 | Support | My change, please. | ขอเงินทอนด้วยครับ/ค่ะ |
| W09 | Core | Here’s your change. | นี่เงินทอนครับ/ค่ะ |
| W09 | Challenge | Here’s your change: 20 baht. Thank you! | นี่เงินทอน 20 บาทครับ/ค่ะ ขอบคุณครับ/ค่ะ |
| W10 | Support | Enough money? | เงินพอไหม |
| W10 | Core | Do I have enough money? | ฉันมีเงินพอไหม |
| W10 | Challenge | I have 50 baht. Is that enough for lunch and a drink? | ฉันมี 50 บาท พอสำหรับอาหารกลางวันและเครื่องดื่มไหม |

The **Core** example is the one shown on the learner's word card (owner-approved STEP 02 §9 wording).

## 3. Full records

### W01 · menu

- Display word: menu · class: noun · countability: countable
- Target sense: a list of the food and drinks you can buy and their prices  
- Simple English meaning: a list of food and drinks with prices  
- Thai meaning: รายการอาหาร
- British IPA (proposed): `/ˈmen.juː/` · spelling syllables ['men', 'u'] · phonetic ['ˈmen', 'juː'] · stress on syllable 1
- Scene object: `menu-board` — The menu board: a big green board above the counter that shows the menu.
- Audio keys: word `w01-menu` · example `w01-menu-example` (no recorded file exists yet; Web Speech en-GB fallback is used)
- Alternatives (not scored): What’s on the menu today? / วันนี้มีอะไรในเมนูบ้างครับ/คะ
- Collocations: the menu, look at the menu, on the menu, the menu board
- Sentence frames: Can I see the menu, please? · What’s on the menu?
- Common learner errors: ✗ Can I see menu? → ✓ Can I see the menu, please?
- Corrective feedback: Use “the” before menu: the menu.
- Communication function: ask to see the food list · objective: Ask politely to see the menu. · patterns: P02
- Teacher notes: menu = the list of food and prices; menu board = the object in the canteen that shows the menu. Countable: one menu, two menus.
- Reference source: Developer proposal (STEP 02, 2026-12-19). Cambridge Dictionary and Oxford Learner’s Dictionaries were not reachable from the build environment; no dictionary was consulted.  
- External cross-check (STEP 02.1): ChatGPT (independent review SWW-QA-003, 2026-12-19) compared the proposed IPA with Cambridge Dictionary entries: broadly consistent. AI-assisted dictionary cross-check only; not human-verified; no device audio heard.  
- Verification status: **PENDING EXTERNAL VERIFICATION**

### W02 · rice

- Display word: rice · class: noun · countability: uncountable
- Target sense: cooked rice served as food  
- Simple English meaning: small white grains you cook and eat  
- Thai meaning: ข้าว
- British IPA (proposed): `/raɪs/` · spelling syllables ['rice'] · phonetic ['raɪs'] · stress on syllable 1
- Scene object: `rice-tray` — The rice tray: a steel tray full of white rice on the counter.
- Audio keys: word `w02-rice` · example `w02-rice-example` (no recorded file exists yet; Web Speech en-GB fallback is used)
- Alternatives (not scored): Chicken and rice, please. / ไก่กับข้าวครับ/ค่ะ
- Collocations: some rice, a plate of rice, chicken and rice, fried rice, sticky rice
- Sentence frames: I’d like some rice, please. · Can I have some rice, please?
- Common learner errors: ✗ I’d like a rice. → ✓ I’d like some rice. / I’d like a plate of rice.; ✗ two rices → ✓ two plates of rice
- Corrective feedback: Rice is uncountable: say some rice or a plate of rice.
- Communication function: order food · objective: Order rice politely with some or a plate of. · patterns: P01, P02
- Teacher notes: Uncountable. “a rice” is not the standard form for cooked rice; use some rice / a plate of rice. Thai ข้าว covers both rice and “a meal”; here it means rice.
- Reference source: Developer proposal (STEP 02, 2026-12-19). Cambridge Dictionary and Oxford Learner’s Dictionaries were not reachable from the build environment; no dictionary was consulted.  
- External cross-check (STEP 02.1): ChatGPT (independent review SWW-QA-003, 2026-12-19) compared the proposed IPA with Cambridge Dictionary entries: broadly consistent. AI-assisted dictionary cross-check only; not human-verified; no device audio heard.  
- Verification status: **PENDING EXTERNAL VERIFICATION**

### W03 · noodles

- Typed-recall variants accepted (owner decision 2026-12-19): **noodle**
- Display word: noodles · class: noun · countability: plural
- Target sense: long thin strips of food made from flour or rice, usually eaten in soup or fried  
- Simple English meaning: long, thin food that you eat in soup or fried  
- Thai meaning: เส้นก๋วยเตี๋ยวหรืออาหารประเภทเส้น
- British IPA (proposed): `/ˈnuː.dəlz/` · spelling syllables ['noo', 'dles'] · phonetic ['ˈnuː', 'dəlz'] · stress on syllable 1
- Scene object: `noodle-bowl` — The noodle bowl: a bowl of noodle soup at the counter.
- Audio keys: word `w03-noodles` · example `w03-noodles-example` (no recorded file exists yet; Web Speech en-GB fallback is used)
- Alternatives (not scored): I’d like some fried noodles, please. / ขอผัดหมี่/ก๋วยเตี๋ยวผัดหน่อยครับ/ค่ะ
- Collocations: some noodles, any noodles, noodle soup, fried noodles, a bowl of noodles
- Sentence frames: Do you have any noodles? · I’d like some noodles, please.
- Common learner errors: ✗ Do you have noodle? → ✓ Do you have any noodles?; ✗ The noodles is good. → ✓ The noodles are good.
- Corrective feedback: Noodles is plural: the noodles are …
- Communication function: ask if food is available · objective: Ask whether noodles are available. · patterns: P05
- Teacher notes: Plural noun: the noodles are. “noodle” in noodle soup is an attributive (noun used like an adjective), not a spelling error. Choosing “noodle soup” on a card is not evidence that the learner produced the word noodles (STEP 01 evidence rule).
- Reference source: Developer proposal (STEP 02, 2026-12-19). Cambridge Dictionary and Oxford Learner’s Dictionaries were not reachable from the build environment; no dictionary was consulted.  
- External cross-check (STEP 02.1): ChatGPT (independent review SWW-QA-003, 2026-12-19) compared the proposed IPA with Cambridge Dictionary entries: broadly consistent. AI-assisted dictionary cross-check only; not human-verified; no device audio heard. The dictionary headword checked was "noodle"; the plural ending /z/ in /ˈnuː.dəlz/ is separate notation added by the developer.  
- Verification status: **PENDING EXTERNAL VERIFICATION**

### W04 · water

- Display word: water · class: noun · countability: uncountable
- Target sense: drinking water  
- Simple English meaning: the clear drink that has no taste  
- Thai meaning: น้ำดื่ม
- British IPA (proposed): `/ˈwɔː.tə/` · spelling syllables ['wa', 'ter'] · phonetic ['ˈwɔː', 'tə'] · stress on syllable 1
- Scene object: `water-fridge` — The drinks fridge: a glass fridge with bottles of water.
- Audio keys: word `w04-water` · example `w04-water-example` (no recorded file exists yet; Web Speech en-GB fallback is used)
- Alternatives (not scored): Can I have some water, please? / ขอน้ำหน่อยได้ไหมครับ/คะ; Can I have a glass of water, please? / ขอน้ำหนึ่งแก้วได้ไหมครับ/คะ
- Collocations: some water, a bottle of water, a glass of water, cold water, bottled water
- Sentence frames: Can I have a bottle of water, please? · Can I have some water, please?
- Common learner errors: ✗ Can I have two waters? → ✓ Can I have two bottles of water, please?
- Corrective feedback: Water is uncountable: some water, a bottle of water, a glass of water.
- Communication function: order a drink · objective: Ask for water with a quantity (a bottle of). · patterns: P02
- Teacher notes: a bottle of water = the drink in a bottle; a water bottle = the (often empty) bottle you carry. “a water” is heard in informal ordering (a serving); this lesson models “a bottle of water”. British IPA has no final /r/ before a pause; it is heard before a vowel (linking /r/): “water is” /ˈwɔː.tər ɪz/.
- Reference source: Developer proposal (STEP 02, 2026-12-19). Cambridge Dictionary and Oxford Learner’s Dictionaries were not reachable from the build environment; no dictionary was consulted.  
- External cross-check (STEP 02.1): ChatGPT (independent review SWW-QA-003, 2026-12-19) compared the proposed IPA with Cambridge Dictionary entries: broadly consistent. AI-assisted dictionary cross-check only; not human-verified; no device audio heard.  
- Verification status: **PENDING EXTERNAL VERIFICATION**

### W05 · chicken

- Display word: chicken · class: noun · countability: uncountable
- Target sense: chicken meat as food  
- Simple English meaning: meat from a chicken (a farm bird)  
- Thai meaning: เนื้อไก่
- British IPA (proposed): `/ˈtʃɪk.ɪn/` · spelling syllables ['chick', 'en'] · phonetic ['ˈtʃɪk', 'ɪn'] · stress on syllable 1
- Scene object: `chicken-tray` — The chicken tray: a tray of fried chicken on the counter.
- Audio keys: word `w05-chicken` · example `w05-chicken-example` (no recorded file exists yet; Web Speech en-GB fallback is used)
- Alternatives (not scored): Is there any chicken? / มีไก่ไหมครับ/คะ
- Collocations: chicken and rice, fried chicken, chicken soup, some chicken
- Sentence frames: I’d like chicken and rice, please. · Do you have any chicken?
- Common learner errors: ✗ I’d like a chicken. → ✓ I’d like some chicken. / I’d like chicken and rice.
- Corrective feedback: For food, say chicken (no a): I’d like chicken and rice.
- Communication function: order food · objective: Order a chicken meal politely. · patterns: P01
- Teacher notes: a chicken = the animal (countable); chicken = the meat (uncountable) in this lesson.
- Reference source: Developer proposal (STEP 02, 2026-12-19). Cambridge Dictionary and Oxford Learner’s Dictionaries were not reachable from the build environment; no dictionary was consulted.  
- External cross-check (STEP 02.1): ChatGPT (independent review SWW-QA-003, 2026-12-19) compared the proposed IPA with Cambridge Dictionary entries: broadly consistent. AI-assisted dictionary cross-check only; not human-verified; no device audio heard.  
- Verification status: **PENDING EXTERNAL VERIFICATION**

### W06 · spicy

- Display word: spicy · class: adjective · countability: not-applicable
- Target sense: having a hot, burning taste from chilli  
- Simple English meaning: with a hot taste from chilli  
- Thai meaning: เผ็ด
- British IPA (proposed): `/ˈspaɪ.si/` · spelling syllables ['spi', 'cy'] · phonetic ['ˈspaɪ', 'si'] · stress on syllable 1
- Scene object: `chilli-sign` — The chilli sign: a small red chilli sign next to the curry.
- Audio keys: word `w06-spicy` · example `w06-spicy-example` (no recorded file exists yet; Web Speech en-GB fallback is used)
- Alternatives (not scored): No, it isn’t spicy. / ไม่เผ็ดครับ/ค่ะ
- Collocations: very spicy, not spicy, a little spicy, too spicy, spicy food
- Sentence frames: Is it spicy? · It’s (not) spicy.
- Common learner errors: ✗ It is hot. (meaning spicy) → ✓ It’s spicy. (hot can also mean high temperature); ✗ I don’t eat spicy. → ✓ I don’t eat spicy food.
- Corrective feedback: Spicy is about chilli taste; hot can mean temperature.
- Communication function: check a food detail · objective: Ask and answer whether food is spicy. · patterns: P06
- Teacher notes: spicy = chilli taste; hot = temperature or chilli. Keep them apart for A1–A2. Adjective: spicy food, very spicy.
- Reference source: Developer proposal (STEP 02, 2026-12-19). Cambridge Dictionary and Oxford Learner’s Dictionaries were not reachable from the build environment; no dictionary was consulted.  
- External cross-check (STEP 02.1): ChatGPT (independent review SWW-QA-003, 2026-12-19) compared the proposed IPA with Cambridge Dictionary entries: broadly consistent. AI-assisted dictionary cross-check only; not human-verified; no device audio heard.  
- Verification status: **PENDING EXTERNAL VERIFICATION**

### W07 · order

- Display word: order · class: verb · countability: not-applicable
- Target sense: to ask for food or drink in a shop, café or canteen  
- Simple English meaning: to say what food or drink you want to buy  
- Thai meaning: สั่งอาหาร
- British IPA (proposed): `/ˈɔː.də/` · spelling syllables ['or', 'der'] · phonetic ['ˈɔː', 'də'] · stress on syllable 1
- Scene object: `order-ticket` — The order tickets: when students order, the vendor writes each order on a paper ticket.
- Audio keys: word `w07-order` · example `w07-order-example` (no recorded file exists yet; Web Speech en-GB fallback is used)
- Alternatives (not scored): Can I order now? / สั่งตอนนี้ได้ไหมครับ/คะ
- Collocations: ready to order, order food, order a drink, take your order
- Sentence frames: Are you ready to order? · I’d like to order …
- Common learner errors: ✗ Are you ready for order? → ✓ Are you ready to order?
- Corrective feedback: After ready, use to + verb: ready to order.
- Communication function: start or check an order · objective: Understand and use order as an action (verb). · patterns: P01
- Teacher notes: Target sense is the verb (to order). an order (noun) = what you asked for; an order ticket = the paper the vendor writes on. The 3D scene shows tickets, not the action; an ordering animation is recorded for STEP 09. British IPA has no final /r/ before a pause; it is heard before a vowel (linking /r/): “order a drink” /ˈɔː.dər ə/.
- Reference source: Developer proposal (STEP 02, 2026-12-19). Cambridge Dictionary and Oxford Learner’s Dictionaries were not reachable from the build environment; no dictionary was consulted.  
- External cross-check (STEP 02.1): ChatGPT (independent review SWW-QA-003, 2026-12-19) compared the proposed IPA with Cambridge Dictionary entries: broadly consistent. AI-assisted dictionary cross-check only; not human-verified; no device audio heard.  
- Verification status: **PENDING EXTERNAL VERIFICATION**

### W08 · price

- Display word: price · class: noun · countability: countable
- Target sense: the amount of money something costs  
- Simple English meaning: how much money you pay for something  
- Thai meaning: ราคา
- British IPA (proposed): `/praɪs/` · spelling syllables ['price'] · phonetic ['praɪs'] · stress on syllable 1
- Scene object: `price-label` — The price label: a yellow label on the front of the counter.
- Audio keys: word `w08-price` · example `w08-price-example` (no recorded file exists yet; Web Speech en-GB fallback is used)
- Alternatives (not scored): How much is the noodle soup? / ก๋วยเตี๋ยวน้ำเท่าไรครับ/คะ
- Collocations: the price of, a low price, a high price, price label
- Sentence frames: What’s the price of ___? · The price is ___ baht.
- Common learner errors: ✗ How much price? → ✓ What’s the price? / How much is it?; ✗ The price is expensive. → ✓ The price is high. / It’s expensive.
- Corrective feedback: Say “What’s the price?” or “How much is it?”, not “How much price?”.
- Communication function: ask about cost · objective: Ask for the price of an item. · patterns: P03, P04
- Teacher notes: “How much is …?” is the more common spoken question; “price” stays in the core example because it is the target word.
- Reference source: Developer proposal (STEP 02, 2026-12-19). Cambridge Dictionary and Oxford Learner’s Dictionaries were not reachable from the build environment; no dictionary was consulted.  
- External cross-check (STEP 02.1): ChatGPT (independent review SWW-QA-003, 2026-12-19) compared the proposed IPA with Cambridge Dictionary entries: broadly consistent. AI-assisted dictionary cross-check only; not human-verified; no device audio heard.  
- Verification status: **PENDING EXTERNAL VERIFICATION**

### W09 · change

- Display word: change · class: noun · countability: uncountable
- Target sense: the money you get back when you pay more than the price  
- Simple English meaning: money the seller gives back to you  
- Thai meaning: เงินทอน
- British IPA (proposed): `/tʃeɪndʒ/` · spelling syllables ['change'] · phonetic ['tʃeɪndʒ'] · stress on syllable 1
- Scene object: `change-tray` — The change tray: a small dish with coins next to the cash box.
- Audio keys: word `w09-change` · example `w09-change-example` (no recorded file exists yet; Web Speech en-GB fallback is used)
- Alternatives (not scored): Here is your change. / นี่เงินทอนครับ/ค่ะ
- Collocations: your change, give change, get change, keep the change
- Sentence frames: Here’s your change. · Here is your change. ___ baht.
- Common learner errors: ✗ Here is your changes. → ✓ Here’s your change.
- Corrective feedback: Money change has no -s: your change.
- Communication function: give money back · objective: Give and check change after a payment. · patterns: P08
- Teacher notes: Taught sense: money returned after paying (uncountable noun). Not taught here: change (verb) = make something different. Pattern P08 keeps the full form “Here is your change.”; the core example uses the spoken contraction.
- Reference source: Developer proposal (STEP 02, 2026-12-19). Cambridge Dictionary and Oxford Learner’s Dictionaries were not reachable from the build environment; no dictionary was consulted.  
- External cross-check (STEP 02.1): ChatGPT (independent review SWW-QA-003, 2026-12-19) compared the proposed IPA with Cambridge Dictionary entries: broadly consistent. AI-assisted dictionary cross-check only; not human-verified; no device audio heard.  
- Verification status: **PENDING EXTERNAL VERIFICATION**

### W10 · enough

- Display word: enough · class: determiner · countability: not-applicable
- Target sense: as much as you need (before a noun: enough money)  
- Simple English meaning: as much as you need  
- Thai meaning: พอ, เพียงพอ
- British IPA (proposed): `/ɪˈnʌf/` · spelling syllables ['e', 'nough'] · phonetic ['ɪ', 'ˈnʌf'] · stress on syllable 2
- Scene object: `budget-card` — The budget card: a card on the table that shows how much money you have.
- Audio keys: word `w10-enough` · example `w10-enough-example` (no recorded file exists yet; Web Speech en-GB fallback is used)
- Alternatives (not scored): Is 50 baht enough? / เงิน 50 บาทพอไหม; I don’t have enough money. / ฉันมีเงินไม่พอ
- Collocations: enough money, enough time, big enough, not enough
- Sentence frames: Do I have enough money? · Is ___ baht enough?
- Common learner errors: ✗ I have money enough. → ✓ I have enough money.
- Corrective feedback: Put enough before the noun: enough money.
- Communication function: check if money is sufficient · objective: Check whether you have enough money. · patterns: —
- Teacher notes: Primary example shows the determiner (enough + noun). “Is 50 baht enough?” (pronoun use) is kept for the shopping mission and the Transfer talk card.
- Reference source: Developer proposal (STEP 02, 2026-12-19). Cambridge Dictionary and Oxford Learner’s Dictionaries were not reachable from the build environment; no dictionary was consulted.  
- External cross-check (STEP 02.1): ChatGPT (independent review SWW-QA-003, 2026-12-19) compared the proposed IPA with Cambridge Dictionary entries: broadly consistent. AI-assisted dictionary cross-check only; not human-verified; no device audio heard.  
- Verification status: **PENDING EXTERNAL VERIFICATION**

## 4. Supporting expressions (not target words, not scored, not mandatory turns)

| ID | English | Thai | Function |
|---|---|---|---|
| S01 | What would you like? | รับอะไรดีครับ/คะ | ask for an order (vendor) |
| S02 | Could you say that again, please? | ช่วยพูดอีกครั้งได้ไหมครับ/คะ | ask for repetition |
| S03 | Sorry, I didn’t catch that. | ขอโทษครับ/ค่ะ ฟังไม่ทัน | signal non-understanding |
| S04 | Do you have anything cheaper? | มีอะไรที่ถูกกว่านี้ไหมครับ/คะ | ask for an alternative |
| S05 | How much is that altogether? | ทั้งหมดเท่าไรครับ/คะ | ask the total |
| S06 | I don’t have enough money. | ฉันมีเงินไม่พอ | explain a problem with money |
| S07 | Can I have something that isn’t spicy? | ขออะไรที่ไม่เผ็ดได้ไหมครับ/คะ | state a preference |
| S08 | I think my change is incorrect. | ฉันคิดว่าเงินทอนไม่ถูกต้องครับ/ค่ะ | check change politely |

## 5. Rules enforced by code (Zod, at module load)

- Exactly 10 records, ids W01–W10, unique ids and headwords.
- Spelling syllables join to the headword; phonetic syllable count = spelling syllable count = `syllableCount`.
- `primaryStress` is inside the word; a one-syllable IPA has no `ˈ`; a longer word has exactly one `ˈ`, on the stressed syllable.
- Examples use the typographic apostrophe (’).
- `typedRecallVariants` are lower-case words; only W03 has one ("noodle").
- `content.ts` additionally checks that each card example contains the target word.
