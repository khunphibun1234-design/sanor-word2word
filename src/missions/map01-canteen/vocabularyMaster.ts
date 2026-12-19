/**
 * STEP 02 (SWW-DEV-002) · Map 01 vocabulary master.
 *
 * One structured record per locked target word (W01–W10). The learner's word card stays simple: `content.ts`
 * takes the card example (`coreExample` / `coreExampleTh`) from here, so the example text exists in one place only.
 * Everything else (pronunciation detail, grammar notes, three example levels, teacher notes) is for teachers,
 * reviewers and later steps (STEP 03); it is not shown on the learner card.
 *
 * Honesty rules:
 * - `britishIPA` and the phonetic syllables are the developer's proposal. Cambridge Dictionary and Oxford Learner's
 *   Dictionaries could not be reached from the build environment on 2026-12-19, so every record is
 *   `PENDING EXTERNAL VERIFICATION`. No dictionary was consulted and no citation is claimed.
 * - Example levels are instructional support labels (Support / Core / Challenge), not CEFR levels.
 * - Thai translations are developer drafts, pending a human Thai–English check.
 *
 * This module imports nothing from `content.ts` (content.ts imports this file).
 */
import { z } from 'zod';

export const MASTER_WORD_IDS = ['W01', 'W02', 'W03', 'W04', 'W05', 'W06', 'W07', 'W08', 'W09', 'W10'] as const;
export const VERIFICATION_STATUSES = ['PENDING EXTERNAL VERIFICATION', 'VERIFIED'] as const;

const example = z.object({ en: z.string().min(1), th: z.string().min(1) }).strict();

const masterSchema = z
  .object({
    wordId: z.enum(MASTER_WORD_IDS),
    headword: z.string().min(1),
    /** As shown on the card (same as the headword in Map 01). */
    displayWord: z.string().min(1),
    partOfSpeech: z.enum(['noun', 'verb', 'adjective', 'determiner']),
    countability: z.enum(['countable', 'uncountable', 'plural', 'not-applicable']),
    /** The one sense taught and assessed in Map 01. */
    targetSense: z.string().min(1),
    thaiMeaning: z.string().min(1),
    britishIPA: z.string().regex(/^\/.+\/$/),
    /** Spelling-based syllables used on the card (reading support). They spell the word; this is not phonetic proof. */
    syllables: z.array(z.string().min(1)).min(1),
    /** Phonetic syllables (IPA), separate from the spelling segmentation. */
    phoneticSyllables: z.array(z.string().min(1)).min(1),
    syllableCount: z.number().int().min(1),
    /** 0-based index of the stressed syllable. */
    primaryStress: z.number().int().min(0),
    simpleEnglishMeaning: z.string().min(1),
    sceneObjectId: z.string().min(1),
    sceneDescription: z.string().min(1),
    wordAudioKey: z.string().regex(/^[a-z0-9-]+$/),
    exampleAudioKey: z.string().regex(/^[a-z0-9-]+$/),
    support: example,
    core: example,
    challenge: example,
    /** Other natural examples (e.g. W08 "How much is …?", W10 "Is 50 baht enough?"). Not scored. */
    alternatives: z.array(example),
    /**
     * Other typed answers accepted for this word in typed recall, besides the headword (owner decision, STEP 02:
     * W03 accepts the singular "noodle"). Lower case; compared after the usual normalisation.
     */
    typedRecallVariants: z.array(z.string().regex(/^[a-z][a-z ]*$/)).default([]),
    commonCollocations: z.array(z.string().min(1)).min(1),
    sentenceFrames: z.array(z.string().min(1)).min(1),
    commonLearnerErrors: z.array(z.object({ error: z.string().min(1), correction: z.string().min(1) }).strict()),
    /** Short, kind feedback a later step can show for the common error. */
    correctiveFeedback: z.string().min(1),
    communicationFunction: z.string().min(1),
    learningObjective: z.string().min(1),
    relatedPatternIds: z.array(z.string().regex(/^P\d{2}$/)),
    teacherNotes: z.array(z.string().min(1)),
    /** Where a value came from. Never a citation that was not actually consulted. */
    referenceSource: z.string().min(1),
    /**
     * STEP 02.1: an external cross-check reported by the independent reviewer (ChatGPT, SWW-QA-003). Recorded as an
     * AI-assisted dictionary comparison only; it does not change `verificationStatus`.
     */
    externalCrossCheck: z.string().min(1),
    verificationStatus: z.enum(VERIFICATION_STATUSES),
  })
  .strict()
  .superRefine((w, ctx) => {
    if (w.syllables.join('').toLowerCase() !== w.headword.toLowerCase()) ctx.addIssue({ code: 'custom', message: `${w.wordId}: spelling syllables do not spell the headword` });
    if (w.syllableCount !== w.phoneticSyllables.length) ctx.addIssue({ code: 'custom', message: `${w.wordId}: syllableCount ≠ phonetic syllables` });
    if (w.syllables.length !== w.syllableCount) ctx.addIssue({ code: 'custom', message: `${w.wordId}: spelling and phonetic syllable counts differ` });
    if (w.primaryStress >= w.syllableCount) ctx.addIssue({ code: 'custom', message: `${w.wordId}: stress out of range` });
    // A one-syllable word carries no stress mark; a longer word marks exactly one primary stress, on `primaryStress`.
    const marks = (w.britishIPA.match(/ˈ/g) ?? []).length;
    if (w.syllableCount === 1 ? marks !== 0 : marks !== 1 || !w.phoneticSyllables[w.primaryStress]!.startsWith('ˈ')) ctx.addIssue({ code: 'custom', message: `${w.wordId}: IPA stress mark does not match primaryStress` });
    for (const [k, e] of [['support', w.support], ['core', w.core], ['challenge', w.challenge]] as const) {
      if (/'/.test(e.en)) ctx.addIssue({ code: 'custom', message: `${w.wordId} ${k}: use ’ not '` });
    }
  });
export type VocabularyRecord = z.infer<typeof masterSchema>;

const PENDING = 'PENDING EXTERNAL VERIFICATION' as const;
const CROSS_CHECK = 'ChatGPT (independent review SWW-QA-003, 2026-12-19) compared the proposed IPA with Cambridge Dictionary entries: broadly consistent. AI-assisted dictionary cross-check only; not human-verified; no device audio heard.';
const SOURCE = 'Developer proposal (STEP 02, 2026-12-19). Cambridge Dictionary and Oxford Learner’s Dictionaries were not reachable from the build environment; no dictionary was consulted.';

const RAW: z.input<typeof masterSchema>[] = [
  {
    wordId: 'W01', headword: 'menu', displayWord: 'menu', partOfSpeech: 'noun', countability: 'countable',
    targetSense: 'a list of the food and drinks you can buy and their prices', thaiMeaning: 'รายการอาหาร',
    britishIPA: '/ˈmen.juː/', syllables: ['men', 'u'], phoneticSyllables: ['ˈmen', 'juː'], syllableCount: 2, primaryStress: 0,
    simpleEnglishMeaning: 'a list of food and drinks with prices',
    sceneObjectId: 'menu-board', sceneDescription: 'The menu board: a big green board above the counter that shows the menu.',
    wordAudioKey: 'w01-menu', exampleAudioKey: 'w01-menu-example',
    support: { en: 'The menu, please.', th: 'ขอเมนูหน่อยครับ/ค่ะ' },
    core: { en: 'Can I see the menu, please?', th: 'ขอดูเมนูหน่อยได้ไหมครับ/คะ' },
    challenge: { en: 'Could I see the menu before I order, please?', th: 'ขอดูเมนูก่อนสั่งอาหารได้ไหมครับ/คะ' },
    alternatives: [{ en: 'What’s on the menu today?', th: 'วันนี้มีอะไรในเมนูบ้างครับ/คะ' }],
    commonCollocations: ['the menu', 'look at the menu', 'on the menu', 'the menu board'],
    sentenceFrames: ['Can I see the menu, please?', 'What’s on the menu?'],
    commonLearnerErrors: [{ error: 'Can I see menu?', correction: 'Can I see the menu, please?' }],
    correctiveFeedback: 'Use “the” before menu: the menu.',
    communicationFunction: 'ask to see the food list', learningObjective: 'Ask politely to see the menu.',
    relatedPatternIds: ['P02'],
    teacherNotes: ['menu = the list of food and prices; menu board = the object in the canteen that shows the menu.', 'Countable: one menu, two menus.'],
    referenceSource: SOURCE, externalCrossCheck: CROSS_CHECK, verificationStatus: PENDING,
  },
  {
    wordId: 'W02', headword: 'rice', displayWord: 'rice', partOfSpeech: 'noun', countability: 'uncountable',
    targetSense: 'cooked rice served as food', thaiMeaning: 'ข้าว',
    britishIPA: '/raɪs/', syllables: ['rice'], phoneticSyllables: ['raɪs'], syllableCount: 1, primaryStress: 0,
    simpleEnglishMeaning: 'small white grains you cook and eat',
    sceneObjectId: 'rice-tray', sceneDescription: 'The rice tray: a steel tray full of white rice on the counter.',
    wordAudioKey: 'w02-rice', exampleAudioKey: 'w02-rice-example',
    support: { en: 'Rice, please.', th: 'ข้าวครับ/ค่ะ' },
    core: { en: 'I’d like some rice, please.', th: 'ขอข้าวหน่อยครับ/ค่ะ' },
    challenge: { en: 'I’d like a plate of rice with chicken, please.', th: 'ขอข้าวหนึ่งจานกับไก่ครับ/ค่ะ' },
    alternatives: [{ en: 'Chicken and rice, please.', th: 'ไก่กับข้าวครับ/ค่ะ' }],
    commonCollocations: ['some rice', 'a plate of rice', 'chicken and rice', 'fried rice', 'sticky rice'],
    sentenceFrames: ['I’d like some rice, please.', 'Can I have some rice, please?'],
    commonLearnerErrors: [{ error: 'I’d like a rice.', correction: 'I’d like some rice. / I’d like a plate of rice.' }, { error: 'two rices', correction: 'two plates of rice' }],
    correctiveFeedback: 'Rice is uncountable: say some rice or a plate of rice.',
    communicationFunction: 'order food', learningObjective: 'Order rice politely with some or a plate of.',
    relatedPatternIds: ['P01', 'P02'],
    teacherNotes: ['Uncountable. “a rice” is not the standard form for cooked rice; use some rice / a plate of rice.', 'Thai ข้าว covers both rice and “a meal”; here it means rice.'],
    referenceSource: SOURCE, externalCrossCheck: CROSS_CHECK, verificationStatus: PENDING,
  },
  {
    wordId: 'W03', headword: 'noodles', displayWord: 'noodles', partOfSpeech: 'noun', countability: 'plural',
    targetSense: 'long thin strips of food made from flour or rice, usually eaten in soup or fried', thaiMeaning: 'เส้นก๋วยเตี๋ยวหรืออาหารประเภทเส้น',
    britishIPA: '/ˈnuː.dəlz/', syllables: ['noo', 'dles'], phoneticSyllables: ['ˈnuː', 'dəlz'], syllableCount: 2, primaryStress: 0,
    simpleEnglishMeaning: 'long, thin food that you eat in soup or fried',
    sceneObjectId: 'noodle-bowl', sceneDescription: 'The noodle bowl: a bowl of noodle soup at the counter.',
    wordAudioKey: 'w03-noodles', exampleAudioKey: 'w03-noodles-example',
    support: { en: 'Noodles, please.', th: 'ก๋วยเตี๋ยวครับ/ค่ะ' },
    core: { en: 'Do you have any noodles?', th: 'มีก๋วยเตี๋ยวไหมครับ/คะ' },
    challenge: { en: 'Do you have any noodles that aren’t spicy?', th: 'มีก๋วยเตี๋ยวที่ไม่เผ็ดไหมครับ/คะ' },
    alternatives: [{ en: 'I’d like some fried noodles, please.', th: 'ขอผัดหมี่/ก๋วยเตี๋ยวผัดหน่อยครับ/ค่ะ' }],
    // Owner decision (2026-12-19): typed recall also accepts the singular form.
    typedRecallVariants: ['noodle'],
    commonCollocations: ['some noodles', 'any noodles', 'noodle soup', 'fried noodles', 'a bowl of noodles'],
    sentenceFrames: ['Do you have any noodles?', 'I’d like some noodles, please.'],
    commonLearnerErrors: [{ error: 'Do you have noodle?', correction: 'Do you have any noodles?' }, { error: 'The noodles is good.', correction: 'The noodles are good.' }],
    correctiveFeedback: 'Noodles is plural: the noodles are …',
    communicationFunction: 'ask if food is available', learningObjective: 'Ask whether noodles are available.',
    relatedPatternIds: ['P05'],
    teacherNotes: ['Plural noun: the noodles are.', '“noodle” in noodle soup is an attributive (noun used like an adjective), not a spelling error.', 'Choosing “noodle soup” on a card is not evidence that the learner produced the word noodles (STEP 01 evidence rule).'],
    referenceSource: SOURCE, externalCrossCheck: `${CROSS_CHECK} The dictionary headword checked was "noodle"; the plural ending /z/ in /ˈnuː.dəlz/ is separate notation added by the developer.`, verificationStatus: PENDING,
  },
  {
    wordId: 'W04', headword: 'water', displayWord: 'water', partOfSpeech: 'noun', countability: 'uncountable',
    targetSense: 'drinking water', thaiMeaning: 'น้ำดื่ม',
    britishIPA: '/ˈwɔː.tə/', syllables: ['wa', 'ter'], phoneticSyllables: ['ˈwɔː', 'tə'], syllableCount: 2, primaryStress: 0,
    simpleEnglishMeaning: 'the clear drink that has no taste',
    sceneObjectId: 'water-fridge', sceneDescription: 'The drinks fridge: a glass fridge with bottles of water.',
    wordAudioKey: 'w04-water', exampleAudioKey: 'w04-water-example',
    support: { en: 'Water, please.', th: 'น้ำเปล่าครับ/ค่ะ' },
    core: { en: 'Can I have a bottle of water, please?', th: 'ขอน้ำดื่มหนึ่งขวดได้ไหมครับ/คะ' },
    challenge: { en: 'Could I have a bottle of water with my lunch, please?', th: 'ขอน้ำดื่มหนึ่งขวดกับอาหารกลางวันได้ไหมครับ/คะ' },
    alternatives: [{ en: 'Can I have some water, please?', th: 'ขอน้ำหน่อยได้ไหมครับ/คะ' }, { en: 'Can I have a glass of water, please?', th: 'ขอน้ำหนึ่งแก้วได้ไหมครับ/คะ' }],
    commonCollocations: ['some water', 'a bottle of water', 'a glass of water', 'cold water', 'bottled water'],
    sentenceFrames: ['Can I have a bottle of water, please?', 'Can I have some water, please?'],
    commonLearnerErrors: [{ error: 'Can I have two waters?', correction: 'Can I have two bottles of water, please?' }],
    correctiveFeedback: 'Water is uncountable: some water, a bottle of water, a glass of water.',
    communicationFunction: 'order a drink', learningObjective: 'Ask for water with a quantity (a bottle of).',
    relatedPatternIds: ['P02'],
    teacherNotes: ['a bottle of water = the drink in a bottle; a water bottle = the (often empty) bottle you carry.', '“a water” is heard in informal ordering (a serving); this lesson models “a bottle of water”.', 'British IPA has no final /r/ before a pause; it is heard before a vowel (linking /r/): “water is” /ˈwɔː.tər ɪz/.'],
    referenceSource: SOURCE, externalCrossCheck: CROSS_CHECK, verificationStatus: PENDING,
  },
  {
    wordId: 'W05', headword: 'chicken', displayWord: 'chicken', partOfSpeech: 'noun', countability: 'uncountable',
    targetSense: 'chicken meat as food', thaiMeaning: 'เนื้อไก่',
    britishIPA: '/ˈtʃɪk.ɪn/', syllables: ['chick', 'en'], phoneticSyllables: ['ˈtʃɪk', 'ɪn'], syllableCount: 2, primaryStress: 0,
    simpleEnglishMeaning: 'meat from a chicken (a farm bird)',
    sceneObjectId: 'chicken-tray', sceneDescription: 'The chicken tray: a tray of fried chicken on the counter.',
    wordAudioKey: 'w05-chicken', exampleAudioKey: 'w05-chicken-example',
    support: { en: 'Chicken, please.', th: 'ไก่ครับ/ค่ะ' },
    core: { en: 'I’d like chicken and rice, please.', th: 'ขอไก่กับข้าวครับ/ค่ะ' },
    challenge: { en: 'I’d like fried chicken and rice, but not too spicy, please.', th: 'ขอไก่ทอดกับข้าว แต่ไม่เผ็ดมากนะครับ/คะ' },
    alternatives: [{ en: 'Is there any chicken?', th: 'มีไก่ไหมครับ/คะ' }],
    commonCollocations: ['chicken and rice', 'fried chicken', 'chicken soup', 'some chicken'],
    sentenceFrames: ['I’d like chicken and rice, please.', 'Do you have any chicken?'],
    commonLearnerErrors: [{ error: 'I’d like a chicken.', correction: 'I’d like some chicken. / I’d like chicken and rice.' }],
    correctiveFeedback: 'For food, say chicken (no a): I’d like chicken and rice.',
    communicationFunction: 'order food', learningObjective: 'Order a chicken meal politely.',
    relatedPatternIds: ['P01'],
    teacherNotes: ['a chicken = the animal (countable); chicken = the meat (uncountable) in this lesson.'],
    referenceSource: SOURCE, externalCrossCheck: CROSS_CHECK, verificationStatus: PENDING,
  },
  {
    wordId: 'W06', headword: 'spicy', displayWord: 'spicy', partOfSpeech: 'adjective', countability: 'not-applicable',
    targetSense: 'having a hot, burning taste from chilli', thaiMeaning: 'เผ็ด',
    britishIPA: '/ˈspaɪ.si/', syllables: ['spi', 'cy'], phoneticSyllables: ['ˈspaɪ', 'si'], syllableCount: 2, primaryStress: 0,
    simpleEnglishMeaning: 'with a hot taste from chilli',
    sceneObjectId: 'chilli-sign', sceneDescription: 'The chilli sign: a small red chilli sign next to the curry.',
    wordAudioKey: 'w06-spicy', exampleAudioKey: 'w06-spicy-example',
    support: { en: 'Spicy?', th: 'เผ็ดไหม' },
    core: { en: 'Is it spicy?', th: 'เผ็ดไหมครับ/คะ' },
    challenge: { en: 'Is the curry very spicy, or just a little spicy?', th: 'แกงเผ็ดมาก หรือเผ็ดนิดหน่อยครับ/คะ' },
    alternatives: [{ en: 'No, it isn’t spicy.', th: 'ไม่เผ็ดครับ/ค่ะ' }],
    commonCollocations: ['very spicy', 'not spicy', 'a little spicy', 'too spicy', 'spicy food'],
    sentenceFrames: ['Is it spicy?', 'It’s (not) spicy.'],
    commonLearnerErrors: [{ error: 'It is hot. (meaning spicy)', correction: 'It’s spicy. (hot can also mean high temperature)' }, { error: 'I don’t eat spicy.', correction: 'I don’t eat spicy food.' }],
    correctiveFeedback: 'Spicy is about chilli taste; hot can mean temperature.',
    communicationFunction: 'check a food detail', learningObjective: 'Ask and answer whether food is spicy.',
    relatedPatternIds: ['P06'],
    teacherNotes: ['spicy = chilli taste; hot = temperature or chilli. Keep them apart for A1–A2.', 'Adjective: spicy food, very spicy.'],
    referenceSource: SOURCE, externalCrossCheck: CROSS_CHECK, verificationStatus: PENDING,
  },
  {
    wordId: 'W07', headword: 'order', displayWord: 'order', partOfSpeech: 'verb', countability: 'not-applicable',
    targetSense: 'to ask for food or drink in a shop, café or canteen', thaiMeaning: 'สั่งอาหาร',
    britishIPA: '/ˈɔː.də/', syllables: ['or', 'der'], phoneticSyllables: ['ˈɔː', 'də'], syllableCount: 2, primaryStress: 0,
    simpleEnglishMeaning: 'to say what food or drink you want to buy',
    sceneObjectId: 'order-ticket', sceneDescription: 'The order tickets: when students order, the vendor writes each order on a paper ticket.',
    wordAudioKey: 'w07-order', exampleAudioKey: 'w07-order-example',
    support: { en: 'Order now, please.', th: 'สั่งได้เลยครับ/ค่ะ' },
    core: { en: 'Are you ready to order?', th: 'พร้อมสั่งอาหารหรือยังครับ/คะ' },
    // STEP 02.1 (GPT-F07): the old sentence said "ready" and then asked for more time.
    challenge: { en: 'I’m not ready to order yet. Could I have one more minute, please?', th: 'ฉันยังไม่พร้อมสั่งอาหาร ขอเวลาอีกหนึ่งนาทีได้ไหมครับ/คะ' },
    alternatives: [{ en: 'Can I order now?', th: 'สั่งตอนนี้ได้ไหมครับ/คะ' }],
    commonCollocations: ['ready to order', 'order food', 'order a drink', 'take your order'],
    sentenceFrames: ['Are you ready to order?', 'I’d like to order …'],
    commonLearnerErrors: [{ error: 'Are you ready for order?', correction: 'Are you ready to order?' }],
    correctiveFeedback: 'After ready, use to + verb: ready to order.',
    communicationFunction: 'start or check an order', learningObjective: 'Understand and use order as an action (verb).',
    relatedPatternIds: ['P01'],
    teacherNotes: ['Target sense is the verb (to order). an order (noun) = what you asked for; an order ticket = the paper the vendor writes on.', 'The 3D scene shows tickets, not the action; an ordering animation is recorded for STEP 09.', 'British IPA has no final /r/ before a pause; it is heard before a vowel (linking /r/): “order a drink” /ˈɔː.dər ə/.'],
    referenceSource: SOURCE, externalCrossCheck: CROSS_CHECK, verificationStatus: PENDING,
  },
  {
    wordId: 'W08', headword: 'price', displayWord: 'price', partOfSpeech: 'noun', countability: 'countable',
    targetSense: 'the amount of money something costs', thaiMeaning: 'ราคา',
    britishIPA: '/praɪs/', syllables: ['price'], phoneticSyllables: ['praɪs'], syllableCount: 1, primaryStress: 0,
    simpleEnglishMeaning: 'how much money you pay for something',
    sceneObjectId: 'price-label', sceneDescription: 'The price label: a yellow label on the front of the counter.',
    wordAudioKey: 'w08-price', exampleAudioKey: 'w08-price-example',
    support: { en: 'What’s the price?', th: 'ราคาเท่าไรครับ/คะ' },
    core: { en: 'What’s the price of the noodle soup?', th: 'ก๋วยเตี๋ยวน้ำราคาเท่าไรครับ/คะ' },
    challenge: { en: 'What’s the price of the chicken and rice with a bottle of water?', th: 'ไก่กับข้าวกับน้ำดื่มหนึ่งขวด ราคาเท่าไรครับ/คะ' },
    alternatives: [{ en: 'How much is the noodle soup?', th: 'ก๋วยเตี๋ยวน้ำเท่าไรครับ/คะ' }],
    commonCollocations: ['the price of', 'a low price', 'a high price', 'price label'],
    sentenceFrames: ['What’s the price of ___?', 'The price is ___ baht.'],
    commonLearnerErrors: [{ error: 'How much price?', correction: 'What’s the price? / How much is it?' }, { error: 'The price is expensive.', correction: 'The price is high. / It’s expensive.' }],
    correctiveFeedback: 'Say “What’s the price?” or “How much is it?”, not “How much price?”.',
    communicationFunction: 'ask about cost', learningObjective: 'Ask for the price of an item.',
    relatedPatternIds: ['P03', 'P04'],
    teacherNotes: ['“How much is …?” is the more common spoken question; “price” stays in the core example because it is the target word.'],
    referenceSource: SOURCE, externalCrossCheck: CROSS_CHECK, verificationStatus: PENDING,
  },
  {
    wordId: 'W09', headword: 'change', displayWord: 'change', partOfSpeech: 'noun', countability: 'uncountable',
    targetSense: 'the money you get back when you pay more than the price', thaiMeaning: 'เงินทอน',
    britishIPA: '/tʃeɪndʒ/', syllables: ['change'], phoneticSyllables: ['tʃeɪndʒ'], syllableCount: 1, primaryStress: 0,
    simpleEnglishMeaning: 'money the seller gives back to you',
    sceneObjectId: 'change-tray', sceneDescription: 'The change tray: a small dish with coins next to the cash box.',
    wordAudioKey: 'w09-change', exampleAudioKey: 'w09-change-example',
    support: { en: 'My change, please.', th: 'ขอเงินทอนด้วยครับ/ค่ะ' },
    core: { en: 'Here’s your change.', th: 'นี่เงินทอนครับ/ค่ะ' },
    challenge: { en: 'Here’s your change: 20 baht. Thank you!', th: 'นี่เงินทอน 20 บาทครับ/ค่ะ ขอบคุณครับ/ค่ะ' },
    alternatives: [{ en: 'Here is your change.', th: 'นี่เงินทอนครับ/ค่ะ' }],
    commonCollocations: ['your change', 'give change', 'get change', 'keep the change'],
    sentenceFrames: ['Here’s your change.', 'Here is your change. ___ baht.'],
    commonLearnerErrors: [{ error: 'Here is your changes.', correction: 'Here’s your change.' }],
    correctiveFeedback: 'Money change has no -s: your change.',
    communicationFunction: 'give money back', learningObjective: 'Give and check change after a payment.',
    relatedPatternIds: ['P08'],
    teacherNotes: ['Taught sense: money returned after paying (uncountable noun).', 'Not taught here: change (verb) = make something different.', 'Pattern P08 keeps the full form “Here is your change.”; the core example uses the spoken contraction.'],
    referenceSource: SOURCE, externalCrossCheck: CROSS_CHECK, verificationStatus: PENDING,
  },
  {
    wordId: 'W10', headword: 'enough', displayWord: 'enough', partOfSpeech: 'determiner', countability: 'not-applicable',
    targetSense: 'as much as you need (before a noun: enough money)', thaiMeaning: 'พอ, เพียงพอ',
    britishIPA: '/ɪˈnʌf/', syllables: ['e', 'nough'], phoneticSyllables: ['ɪ', 'ˈnʌf'], syllableCount: 2, primaryStress: 1,
    simpleEnglishMeaning: 'as much as you need',
    sceneObjectId: 'budget-card', sceneDescription: 'The budget card: a card on the table that shows how much money you have.',
    wordAudioKey: 'w10-enough', exampleAudioKey: 'w10-enough-example',
    support: { en: 'Enough money?', th: 'เงินพอไหม' },
    core: { en: 'Do I have enough money?', th: 'ฉันมีเงินพอไหม' },
    challenge: { en: 'I have 50 baht. Is that enough for lunch and a drink?', th: 'ฉันมี 50 บาท พอสำหรับอาหารกลางวันและเครื่องดื่มไหม' },
    alternatives: [{ en: 'Is 50 baht enough?', th: 'เงิน 50 บาทพอไหม' }, { en: 'I don’t have enough money.', th: 'ฉันมีเงินไม่พอ' }],
    commonCollocations: ['enough money', 'enough time', 'big enough', 'not enough'],
    sentenceFrames: ['Do I have enough money?', 'Is ___ baht enough?'],
    commonLearnerErrors: [{ error: 'I have money enough.', correction: 'I have enough money.' }],
    correctiveFeedback: 'Put enough before the noun: enough money.',
    communicationFunction: 'check if money is sufficient', learningObjective: 'Check whether you have enough money.',
    relatedPatternIds: [],
    teacherNotes: ['Primary example shows the determiner (enough + noun). “Is 50 baht enough?” (pronoun use) is kept for the shopping mission and the Transfer talk card.'],
    referenceSource: SOURCE, externalCrossCheck: CROSS_CHECK, verificationStatus: PENDING,
  },
];

export const VOCABULARY_MASTER: readonly VocabularyRecord[] = z
  .array(masterSchema)
  .length(10)
  .superRefine((ws, ctx) => {
    const ids = ws.map((w) => w.wordId);
    if (new Set(ids).size !== 10) ctx.addIssue({ code: 'custom', message: 'duplicate word id in vocabulary master' });
    if (new Set(ws.map((w) => w.headword)).size !== 10) ctx.addIssue({ code: 'custom', message: 'duplicate headword in vocabulary master' });
  })
  .parse(RAW);

export function masterRecord(id: string): VocabularyRecord {
  const r = VOCABULARY_MASTER.find((w) => w.wordId === id);
  if (!r) throw new Error(`Unknown word ${id}`);
  return r;
}

/**
 * Supporting expressions for later steps (STEP 03/04). Not target words, not scored, not mandatory turns.
 */
export const SUPPORTING_EXPRESSIONS: readonly { id: string; en: string; th: string; fn: string }[] = [
  { id: 'S01', en: 'What would you like?', th: 'รับอะไรดีครับ/คะ', fn: 'ask for an order (vendor)' },
  { id: 'S02', en: 'Could you say that again, please?', th: 'ช่วยพูดอีกครั้งได้ไหมครับ/คะ', fn: 'ask for repetition' },
  { id: 'S03', en: 'Sorry, I didn’t catch that.', th: 'ขอโทษครับ/ค่ะ ฟังไม่ทัน', fn: 'signal non-understanding' },
  { id: 'S04', en: 'Do you have anything cheaper?', th: 'มีอะไรที่ถูกกว่านี้ไหมครับ/คะ', fn: 'ask for an alternative' },
  { id: 'S05', en: 'How much is that altogether?', th: 'ทั้งหมดเท่าไรครับ/คะ', fn: 'ask the total' },
  { id: 'S06', en: 'I don’t have enough money.', th: 'ฉันมีเงินไม่พอ', fn: 'explain a problem with money' },
  { id: 'S07', en: 'Can I have something that isn’t spicy?', th: 'ขออะไรที่ไม่เผ็ดได้ไหมครับ/คะ', fn: 'state a preference' },
  { id: 'S08', en: 'I think my change is incorrect.', th: 'ฉันคิดว่าเงินทอนไม่ถูกต้องครับ/ค่ะ', fn: 'check change politely' },
];
