# Content and grammar audit: Map 01 (content `map01-c0.3`, build 0.10.0)

**Who did this audit:** Claude (the developer), during Phase 04, 2026-12-15, extended each phase, and re-done as a full sweep in Phase 10, 2026-12-17 (§4f).
**What it is not:** an expert review, a native-speaker check of the Thai, or an IOC/validity study. Those still need people (see "Open items").

Source of truth: `src/missions/map01-canteen/content.ts`. It is checked by Zod when the app loads and by `tests/unit/content.test.ts`.
Automatic checks: exactly 10 words / 12 patterns / 5 menu items; unique ids; one scene object per word; syllables spell the word; stress index valid; every example contains its word; no straight apostrophe in display text; exactly six core patterns visible.

## 1. Target words (spec §4.2, locked)

| ID | Word | POS on card | Syllables (stress) | Locked example | Grammar | Level | Notes |
|---|---|---|---|---|---|---|---|
| W01 | menu | noun | MEN·u | Can I see the menu? | ✓ | A1 | Natural request. |
| W02 | rice | noun (uncountable) | RICE | I’d like rice, please. | ✓ | A1 | Polite order with *I’d like*. |
| W03 | noodles | noun (plural) | NOO·dles | Do you have noodles? | ✓ | A1 | The menu item is **noodle soup** (content note §4.2); the target word stays *noodles*. |
| W04 | water | noun (uncountable) | WA·ter | Can I have water? | ✓ | A1 | Grammatical. When buying, *a bottle of water* / *bottled water* is more natural; the menu uses **Bottled water** as the spec asks. |
| W05 | chicken | noun (uncountable, food) | CHICK·en | I’d like chicken and rice. | ✓ | A1 | Matches the menu item *Chicken and rice*. |
| W06 | spicy | adjective | SPI·cy | Is it spicy? | ✓ | A1 | Also core pattern P06. |
| W07 | order | verb | OR·der | Are you ready to order? | ✓ | A2 | See open item 2 (verb on the card, ticket in the scene). |
| W08 | price | noun | PRICE | What is the price? | ✓ | A1–A2 | Correct but less frequent than *How much is it?* (P04), which the mission also teaches. |
| W09 | change | noun (money) | CHANGE | Here is your change. | ✓ | A2 | *Here’s your change* is the common spoken form; the full form is clearer for A1–A2 readers. |
| W10 | enough | determiner | e·NOUGH | Is 50 baht enough? | ✓ | A2 | Here *enough* is used as a pronoun-like determiner after the noun phrase; labelled "determiner" on the card. Stress on the 2nd syllable. |

British English: no words in the slice have British/American spelling differences. The only regional points are *chips/fries* and *queue/line*, neither of which is used. Display text uses the typographic apostrophe (’).

## 2. Sentence patterns (spec §4.3)

All twelve frames are grammatical and A1–A2. P01–P06 (the owner's six core patterns) are marked `coreVisible` and the content check enforces exactly six.
P09 *Sorry, ___ is sold out.* fits singular items (*noodle soup*). For a plural slot (*noodles*) it would need *are*. The mission (Phase 06) only fills it with *noodle soup*.

## 3. Menu (spec §4.4)

Chicken and rice 25 ฿ (not spicy) · Spicy curry with rice 20 ฿ (spicy) · Noodle soup 20 ฿ (sold out during the mission) · Bottled water 5 ฿ · Orange juice 10 ฿ · budget 50 ฿.
The default valid purchase (25 + 5 = 30 ฿, change 20 ฿) is **not** stored anywhere as text. Phase 06 computes it from these data.

## 4. Text written for Phase 04 (not in the spec, so reviewed here)

| Item | Check |
|---|---|
| Encounter clue lines (one per word) | A1–A2 words only. They describe the object without using the target word. The W03 line was changed from "long, thin **strips**" (above A2) to "long, thin **pieces**". "burn your mouth" (W06) and "says *cluck*" (W05) are playful but understandable at A2. |
| Prediction question | "What do you think *menu* means?" + Thai "คิดว่า “menu” แปลว่าอะไร". Options are the Thai meanings of the word and two other target words, plus "Not sure · ไม่แน่ใจ". The answer is never shown as right or wrong in the canteen; it is checked on the word card. |
| Thai example translations | Written for meaning support, using natural spoken Thai (e.g. *50 บาทพอไหม* rather than the formal *เพียงพอ*). Polite particles shown as ครับ/ค่ะ. **Needs a native-speaker check** (open item 1). |
| Part-of-speech labels | English + Thai (คำนาม, คำกริยา, คำคุณศัพท์, คำบอกปริมาณ). |
| UI instructions | Short imperative sentences ("Open every card, then listen or read."), each with Thai support where a learner must act. |

## 4b. Text written for Phase 05 (practice content, `practice.ts`)

| Item | Check |
|---|---|
| 10 cloze sentences (one per word) | A1–A2 words; each has exactly one gap and four options where only one fits by meaning or grammar (W02 *Chicken and ___ is 25 baht* — distractors spicy/enough/order do not fit a noun slot). Schema checks one gap, four different options, the answer included. |
| 6 build tasks (P01–P06) | Models use the locked frames exactly (schema check: frame + answer = model; ordered tokens spell the model). Distractors target common Thai-learner errors: *has/having/to have* after *Can I*, *many/price/old* in *How ___ is it?*, *are* in a price question, *does* in a *Do you have* question. |
| Build situations | Short English instruction + Thai support (e.g. "Ask the price of the noodle soup." / ถามราคาก๋วยเตี๋ยวน้ำ). **Needs the native-speaker check** with the Phase 04 Thai text. |
| Feedback text | Names the problem without blame ("Not yet. Good try. The words are right, but the order is not."). Never says "wrong" or "mastered". |
| Retrieve word→object options | Use the Encounter clue lines and icons, never object labels (labels such as "Rice tray" contain the target word). |

## 4c. Text written for Phase 06 (mission turns, `interaction.ts`; cards, `payloads.ts`)

| Turn | Fn (§4.7) | Speaker | Goal (EN / TH) | Frame | L3 model (neutral) | Check |
|---|---|---|---|---|---|---|
| T01 | 1 greet | Customer | Greet the vendor. / ทักทายแม่ค้า/พ่อค้า | Hello! | Hello! Good afternoon. | ✓ A1 |
| T02 | 2 ask what they want | Vendor | Greet the customer and ask what they want. / ทักทายและถามว่าลูกค้าต้องการอะไร | What would you like? | Hello! What would you like? | ✓ A1–A2 (*would like*) |
| T03 | 3 request | Customer | Ask for your first-choice meal. / ขออาหารที่อยากกินเป็นอันดับแรก | Do you have ___? | Do you have rice? | ✓ P05 core pattern |
| T04 | 4 sold out | Vendor | Check your card. Tell the customer if you have it. / ดูการ์ด แล้วบอกลูกค้าว่ามีหรือไม่มี | Sorry, ___ is sold out. | Sorry, the rice is sold out. | ✓ singular slot (*noodle soup*), see §2 P09 |
| T05 | 5 alternative | Vendor | Suggest a meal you have today. / แนะนำอาหารที่มีวันนี้ | Would you like ___ instead? | Would you like fish instead? | ✓ A2 (*instead*) |
| T06 | 6 detail | Customer | Check if this meal is spicy. / ถามว่าอาหารนี้เผ็ดไหม | Is it spicy? | Is it spicy? | ✓ P06; fixed sentence, so the model equals the frame (it carries no private fact) |
| T07 | 6 detail | Vendor | Check your card. Answer the spice question. / ดูการ์ด แล้วตอบว่าเผ็ดหรือไม่ | Yes, it is. / No, it isn’t. | No, it isn’t spicy. | ✓ short answers |
| T08 | 7 drink | Customer | Order your drink. / สั่งเครื่องดื่ม | Can I have ___? | Can I have milk, please? | ✓ P02; *milk* is not on the menu on purpose |
| T09 | 8 total | Customer | Ask the total price. / ถามราคารวม | How much is it? | How much is it? | ✓ P04 |
| T10 | 8 total | Vendor | Add the prices on your card. Tell the total. / บวกราคาจากการ์ด แล้วบอกราคารวม | It’s ___ baht. | It’s 15 baht. | ✓ 15 is never a real total in this mission |
| T11 | 9 pay | Customer | Pay with the money on your card. / จ่ายเงินตามที่มีในการ์ด | Here you are. ___ baht. | Here you are. 100 baht. | ✓ 100 is not a card budget |
| T12 | 9 change | Vendor | Work out the change. Give it to the customer. / คิดเงินทอน แล้วทอนให้ลูกค้า | Here is your change. ___ baht. | Here is your change. 5 baht. | ✓ W09 example form |
| T13 | 10 close | Customer | Thank the vendor and say goodbye. / ขอบคุณและบอกลา | Thank you. Goodbye! | Thank you. Goodbye! | ✓ A1 |

Other Phase 06 text: Customer card lines ("You have 50 baht.", "You do not want spicy food.", "If you cannot have it: …", 8 steps such as "Ask how much it is."), Vendor card (menu table with prices and *Available / Sold out*, "Total = meal price + drink price."), handoff lines ("Give the phone to Player 2 (partner). Only the Vendor looks at the next screen."), listener prompts ("Vendor: what did the customer say?"), and feedback ("Not quite. Good try. … please say it again."). All A1–A2; the Customer card contains no prices or stock (tested).
Personal sentences on the card preview are built from data: "I’d like {meal}, please." and "Can I have {drink}?" (P01, P02).
**The Thai goals need the same native-speaker check** as the Phase 04–05 Thai (open item 1). "แม่ค้า/พ่อค้า" is used to avoid choosing a gender for the vendor.

## 4d. Text written for Phase 07 (`transfer.ts`, talk card, reflection)

Partner labels: Classmate, Parent/Guardian, **Trusted Friend/Partner** (neutral label, spec §17), M.1 Junior Buddy, M.3–6 Senior Buddy, Classroom activity, each with Thai and a one-line idea. Places, 8 foods and 6 drinks with noun phrases built for frames (*I’d like fried rice, please.* / *Can I have iced tea, please?* / *Do you have a sandwich?* / *Sorry, a sandwich is sold out.*). Talk-card goals are imperatives at A1–A2 (*Ask if it is spicy.*). Can-do: the target statement and five supporting statements from spec §3.2, unchanged in English, with developer Thai; levels *Yes, I can / With some help / Not yet*.

Checked: article use in the phrases (*a sandwich*, *a café*, uncountable *fried rice*, *iced tea*); *Sorry, ___ is sold out.* is only filled with singular or uncountable items. **The Thai Can-do lines are a developer translation and need the native-speaker check.**

## 4e. Text written for Phase 09 (two-phone pairing, `RemoteInteract.tsx`)

Two-phone instructions, waiting messages, room-closed reasons and error messages (for example *This code has expired. Ask your partner to make a new one.* / *Nobody joined within 10 minutes, so the code stopped working.* / *Your partner was faster. The screen is up to date now.*). All short A2 sentences that say what happened and what to do next; none blames the learner; no technical words (no "server", "token", "session").

## 4f. Phase 10 full sweep (2026-12-17)

**Method.** A script pulled every English string from `src/` (JSX text and string literals, 698 lines), and every line was read: words, instructions, examples, sentence patterns, menu items, feedback and error messages, teacher-facing text. `content.ts`, `practice.ts`, `interaction.ts`, `transfer.ts`, `menu.ts`, `payloads.ts`, `rubric.ts` were also read in full. A separate hand-written table of the §4.4 prices checked every calculation the app makes (below).

**Defects found and fixed (content `map01-c0.2` → `map01-c0.3`):**

| Where | Before | After | Why |
|---|---|---|---|
| Transfer talk card, sold-out line for *sandwich* (`transfer.ts`) | *Sorry, a sandwich is sold out.* | *Sorry, the sandwiches are sold out.* | An indefinite article before *is sold out* is not natural English. Other foods are uncountable (*noodle soup*, *fried rice*) and stay *Sorry, ___ is sold out.* A unit test now checks every food. |
| Build task B06 situation (`practice.ts`) | *You do not want hot food.* | *You cannot eat spicy food.* | *Hot* also means temperature, so the situation could mean "not warm". The Thai support line already said เผ็ด. |
| Pair code instruction, one and two phones | *Say the code … letter by letter.* | *Say the code … one letter or number at a time.* | The code alphabet contains digits 2–9. |
| Teacher flag text (`dashboard.ts`) | straight quotes "Not yet" | curly quotes “Not yet” | House style (typographic quotes and apostrophes). |

**Checked and left unchanged (with reason):**

- *Can I have water?* (W04, P02): grammatical; *a bottle of water* is more natural when buying, which the menu reflects with *Bottled water* (§1).
- *Here is your change.* (W09): full form kept for A1–A2 readers (§1).
- *Sorry, the rice is sold out.* (T04 neutral model): the model deliberately uses food that is not the learner's real answer.
- *Trusted Friend/Partner*: neutral label required by spec §17.
- *Home kitchen* place phrase *home*: used only as a label (the talk card never puts a place into a sentence).
- Feedback lines never say "wrong", "fail" or "mastered"; every practice summary says it is "not a test score"; the Mission complete screen says "It is not a speaking score".

**Calculations (all checked against an independent table from spec §4.4):**

| Meal + drink | Total | Change from 40 / 50 / 60 |
|---|---|---|
| Chicken and rice (25) + Bottled water (5) | 30 | 10 / **20** / 30 |
| Chicken and rice (25) + Orange juice (10) | 35 | 5 / **15** / 25 |
| Spicy curry with rice (20) + Bottled water (5) | 25 | 15 / 25 / 35 |
| Spicy curry with rice (20) + Orange juice (10) | 30 | 10 / 20 / 30 |
| Noodle soup (20) + Bottled water (5) | 25 | 15 / 25 / 35 (sold out in the mission) |
| Noodle soup (20) + Orange juice (10) | 30 | 10 / 20 / 30 (sold out in the mission) |

`total()` and `change()` returned these 18 values exactly; paying less than the total returns no change (refused). The end-to-end tests check the two on-screen summaries: *Chicken and rice + Orange juice = 35 baht. Paid 50 baht, change 15 baht.* and *Chicken and rice + Bottled water = 30 baht. Paid 50 baht, change 20 baht.* The L3 model numbers (15, 100, 5) are never a real total, payment or change in this mission (tested in Phase 06).

## 4g. Text written for landscape-only play (0.11.0)

Notice: *Turn your phone sideways* / หมุนโทรศัพท์เป็นแนวนอน; *SANOR WORD2WORD is played in landscape. Your progress is safe.*; *If the screen does not turn, switch off rotation lock.* (The button *I can’t turn my device* and the Accessibility switch *Allow upright (portrait) screen* were removed in 0.12.0, owner's decision.) Short sentences; *rotation lock* and *portrait* are above A2 but are the words the phone itself uses, and each line has Thai support. **Thai lines need the native-speaker check** (open item 1).

## 5. Audio

No recorded audio exists yet. The app uses the device's speech engine and asks for an **en-GB** voice. If the device has no British voice, it uses another English voice **and says so on screen** ("this device has no British voice; using en-US"), and the evidence log records the real voice language. Every clip has a visible transcript. Recorded British English MP3s can be added in `RECORDED_AUDIO` (`src/audio/audio.ts`) without code changes elsewhere (decision D5).

## 5b. Speaking evidence and rubric (Phase 08)

Rubric (`src/assessment/rubric.ts`): four dimensions (Pronunciation and intelligibility / การออกเสียงและความชัดเจน; Vocabulary and expressions / คำศัพท์และสำนวน; Interaction and turn-taking / การโต้ตอบและการผลัดกันพูด; Task achievement / การทำภารกิจสำเร็จ), four levels each, written as **observable behaviour in the Lunch Mission** (for example level 3 Interaction: *Asks and answers with short pauses; deals with the sold-out problem with a little help.*). No level mentions accent or native-likeness: intelligibility is the target (A1–A2).

Peer checklist (4 items, EN + TH): *My partner ordered food and a drink in English.* / *My partner asked or answered about the price.* / *My partner dealt with the sold-out food.* / *I understood most of what my partner said.* Statements are about what was done, not how well.

Consent text: short sentences at A2 with a Thai summary line. Checked for plain English (no "consent", "data controller", etc. in learner-facing text).

**The rubric descriptors are a developer draft. They need review by an English-assessment expert, and the Thai labels need the native-speaker check.**

## 6. Open items for the project owner

1. **Thai translations of the examples and clue support**: please have a Thai English teacher check them (the Thai meanings in column 3 of spec §4.2 are yours and are used unchanged).
2. **W07 *order***: the spec's Thai meaning (สั่งอาหาร) and example (*Are you ready to order?*) are the **verb**, but the scene referent is an *order ticket* (noun). The card teaches the verb and says "In the canteen: order ticket". Acceptable, or should the referent change (for example the vendor taking an order)?
3. **Recorded audio**: synthesised voices differ by device and some phones have no British voice. Recorded clips (20 files: 10 words + 10 examples) would make listening consistent for research use.
4. **Thai Can-do statements and Transfer goals (Phase 07)**: developer translations; please include them in the native-speaker check.
5. **Rubric descriptors, peer checklist and consent text (Phase 08)**: please have them reviewed (assessment expert for the descriptors and criterion; Thai teacher for the Thai lines).
