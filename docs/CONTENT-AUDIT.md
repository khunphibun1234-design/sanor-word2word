# Content and grammar audit: Map 01 (content `map01-c0.2` + practice set)

**Who did this audit:** Claude (the developer), during Phase 04, 2026-12-15.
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

## 5. Audio

No recorded audio exists yet. The app uses the device's speech engine and asks for an **en-GB** voice. If the device has no British voice, it uses another English voice **and says so on screen** ("this device has no British voice; using en-US"), and the evidence log records the real voice language. Every clip has a visible transcript. Recorded British English MP3s can be added in `RECORDED_AUDIO` (`src/audio/audio.ts`) without code changes elsewhere (decision D5).

## 6. Open items for the project owner

1. **Thai translations of the examples and clue support**: please have a Thai English teacher check them (the Thai meanings in column 3 of spec §4.2 are yours and are used unchanged).
2. **W07 *order***: the spec's Thai meaning (สั่งอาหาร) and example (*Are you ready to order?*) are the **verb**, but the scene referent is an *order ticket* (noun). The card teaches the verb and says "In the canteen: order ticket". Acceptable, or should the referent change (for example the vendor taking an order)?
3. **Recorded audio**: synthesised voices differ by device and some phones have no British voice. Recorded clips (20 files: 10 words + 10 examples) would make listening consistent for research use.
