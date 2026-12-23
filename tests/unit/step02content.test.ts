/**
 * SWW-DEV-002 · STEP 02 content validation suite, CNT-001 … CNT-060.
 *
 * Each test name starts with its CNT id and its classification:
 *   [AUTOMATED]  the rule is fully structural or an exact approved string;
 *   [COMBINED]   the automated part is checked here, the language judgement is listed for human review
 *                (docs/SWW-STEP02-EXPERT-REVIEW-FORM.md);
 * A scenario that is only a human judgement is still listed, and the test checks only what can honestly be
 * automated (for example, that the item exists and is the approved string). No test here claims that English is
 * natural, that Thai is a good translation, or that content matches a CEFR level.
 */
import { describe, expect, it } from 'vitest';
import { CONTENT_VERSION, MAP01 } from '../../src/data/brand';
import { SCENE_OBJECT_IDS } from '../../src/game3d/assets/manifest';
import * as B from '../../src/learning/build/builder';
import * as M from '../../src/learning/mission/mission';
import { DRINK_IDS, MEAL_IDS, total } from '../../src/learning/mission/transaction';
import { BACKUP_MEALS, BUDGETS, DEFAULT_CUSTOMER_CARD, SPICE, checkChoices, personalSentences, type PersonalChoices } from '../../src/learning/personalise/personalise';
import { createRetrieveSet, isCorrect, SET_SIZE, type RetrievalItem } from '../../src/learning/retrieval/retrieval';
import * as T from '../../src/learning/transfer/transfer';
import { MAP01_CONTENT, WORDS, WORD_IDS } from '../../src/missions/map01-canteen/content';
import { TURNS, TURN_ORDER } from '../../src/missions/map01-canteen/interaction';
import { BUILD_TASKS, CLOZES, patternFrame } from '../../src/missions/map01-canteen/practice';
import { CAN_DO, DRINKS, FOODS, NOTHING_SOLD_OUT, PARTNER_TYPES, PARTNERS, PLACES, TRANSFER_BUDGETS, soldOutLine } from '../../src/missions/map01-canteen/transfer';
import { masterRecord, SUPPORTING_EXPRESSIONS, VOCABULARY_MASTER } from '../../src/missions/map01-canteen/vocabularyMaster';

const LOCKED: [string, string][] = [
  ['W01', 'menu'], ['W02', 'rice'], ['W03', 'noodles'], ['W04', 'water'], ['W05', 'chicken'],
  ['W06', 'spicy'], ['W07', 'order'], ['W08', 'price'], ['W09', 'change'], ['W10', 'enough'],
];
const THAI = /[\u0E00-\u0E7F]/;
const LEVELS = ['support', 'core', 'challenge'] as const;
const PATTERN_IDS = ['P01', 'P02', 'P03', 'P04', 'P05', 'P06', 'P07', 'P08', 'P09', 'P10', 'P11', 'P12'];

/** Every English sentence the app builds dynamically for learners (personalise + talk cards), for the grammar checks. */
function allPersonalSentences(): { choices: PersonalChoices; lines: string[] }[] {
  const out: { choices: PersonalChoices; lines: string[] }[] = [];
  for (const backupMealId of BACKUP_MEALS)
    for (const drinkId of DRINK_IDS)
      for (const spice of SPICE)
        for (const budget of BUDGETS) {
          const choices: PersonalChoices = { cardName: null, backupMealId, drinkId, spice, budget, foodNote: null };
          out.push({ choices, lines: personalSentences(choices) });
        }
  return out;
}
let talkCardsCache: { d: T.TransferDetails; steps: T.TalkStep[] }[] | null = null;
function allTalkCards(): { d: T.TransferDetails; steps: T.TalkStep[] }[] {
  if (talkCardsCache) return talkCardsCache;
  const out: { d: T.TransferDetails; steps: T.TalkStep[] }[] = [];
  const soldOuts = [NOTHING_SOLD_OUT, ...FOODS.map((f) => f.id), ...DRINKS.map((x) => x.id)];
  for (const place of PLACES)
    for (const food of FOODS)
      for (const drink of DRINKS)
        for (const soldOut of soldOuts)
          for (const budget of TRANSFER_BUDGETS) {
            if (soldOut === food.id || soldOut === drink.id) continue; // rejected by checkPlan (SOLD_OUT_IS_YOUR_ORDER)
            const d: T.TransferDetails = { place: place.id, food: food.id, drink: drink.id, budget, soldOut };
            out.push({ d, steps: T.talkCard(d) });
          }
  talkCardsCache = out;
  return out;
}
/** Grammar patterns that must never be generated (SWW-DEV-002 §13). */
const FORBIDDEN = [
  /\bhow much is (the )?noodles\b/i,
  /\bthe noodles is\b/i,
  /\ban? (rice|water|chicken|milk|juice|tea|soup|fried rice)\b/i,
  /\ban? \w+ is sold out\b/i,
  /\bsandwiches is\b/i,
  /\bCan I have bottled water\b/,
  /\bDo you have a sandwich\b/,
  /'/, // straight apostrophe in display text
  /\s[,.?!]/, // space before punctuation
  /\s{2,}/,
];

describe('STEP 02 · Vocabulary (CNT-001 – CNT-015)', () => {
  it('CNT-001 [AUTOMATED] exactly ten target vocabulary words', () => {
    expect(WORDS).toHaveLength(10);
    expect(VOCABULARY_MASTER).toHaveLength(10);
  });
  it('CNT-002 [AUTOMATED] all target Word IDs and headwords remain unchanged', () => {
    expect(WORDS.map((w) => [w.id, w.en])).toEqual(LOCKED);
    expect(VOCABULARY_MASTER.map((w) => [w.wordId, w.headword])).toEqual(LOCKED);
    expect([...WORD_IDS]).toEqual(LOCKED.map((l) => l[0]));
  });
  it('CNT-003 [AUTOMATED] no duplicate target Word IDs', () => {
    expect(new Set(WORDS.map((w) => w.id)).size).toBe(10);
    expect(new Set(VOCABULARY_MASTER.map((w) => w.wordId)).size).toBe(10);
  });
  it('CNT-004 [AUTOMATED] every word has an English headword', () => {
    for (const w of VOCABULARY_MASTER) expect(w.headword, w.wordId).toMatch(/^[a-z]+$/);
  });
  it('CNT-005 [COMBINED] every word has a Thai meaning (quality: MANUAL LANGUAGE REVIEW)', () => {
    for (const w of WORDS) expect(w.th, w.id).toMatch(THAI);
    for (const w of VOCABULARY_MASTER) expect(w.thaiMeaning, w.wordId).toBe(WORDS.find((x) => x.id === w.wordId)!.th);
    // Owner-approved STEP 02 §9 meanings.
    expect(masterRecord('W03').thaiMeaning).toBe('เส้นก๋วยเตี๋ยวหรืออาหารประเภทเส้น');
    expect(masterRecord('W04').thaiMeaning).toBe('น้ำดื่ม');
    expect(masterRecord('W05').thaiMeaning).toBe('เนื้อไก่');
    expect(masterRecord('W10').thaiMeaning).toContain('พอ');
  });
  it('CNT-006 [COMBINED] every word has a word class matching the card (sense fit: EXPERT REVIEW REQUIRED)', () => {
    const expected = { W01: 'noun', W02: 'noun', W03: 'noun', W04: 'noun', W05: 'noun', W06: 'adjective', W07: 'verb', W08: 'noun', W09: 'noun', W10: 'determiner' };
    for (const w of VOCABULARY_MASTER) {
      expect(w.partOfSpeech, w.wordId).toBe(expected[w.wordId]);
      expect(WORDS.find((x) => x.id === w.wordId)!.pos).toBe(w.partOfSpeech);
    }
    expect(masterRecord('W02').countability).toBe('uncountable');
    expect(masterRecord('W03').countability).toBe('plural');
    expect(masterRecord('W04').countability).toBe('uncountable');
    expect(masterRecord('W05').countability).toBe('uncountable');
    expect(masterRecord('W09').countability).toBe('uncountable');
  });
  it('CNT-007 [AUTOMATED] every word has a core example, and the card shows exactly that example', () => {
    for (const w of WORDS) expect(w.example, w.id).toBe(masterRecord(w.id).core.en);
  });
  it('CNT-008 [AUTOMATED] every core example uses the target word', () => {
    for (const w of VOCABULARY_MASTER) expect(w.core.en.toLowerCase(), w.wordId).toMatch(new RegExp(`\\b${w.headword}\\b`));
  });
  it('CNT-009 [COMBINED] every core example has a Thai translation (quality: MANUAL LANGUAGE REVIEW)', () => {
    for (const w of WORDS) {
      expect(w.exampleTh, w.id).toMatch(THAI);
      expect(w.exampleTh).toBe(masterRecord(w.id).core.th);
    }
  });
  it('CNT-010 [AUTOMATED] every word has a valid, unique scene-object reference', () => {
    for (const w of VOCABULARY_MASTER) {
      expect(SCENE_OBJECT_IDS as readonly string[]).toContain(w.sceneObjectId);
      expect(WORDS.find((x) => x.id === w.wordId)!.sceneObjectId).toBe(w.sceneObjectId);
    }
    expect(new Set(VOCABULARY_MASTER.map((w) => w.sceneObjectId)).size).toBe(10);
  });
  it('CNT-011 [AUTOMATED] every word has valid audio references (word and example)', () => {
    for (const w of VOCABULARY_MASTER) {
      expect(w.wordAudioKey).toBe(WORDS.find((x) => x.id === w.wordId)!.audioKey);
      expect(w.wordAudioKey).toMatch(new RegExp(`^${w.wordId.toLowerCase()}-${w.headword}$`));
      expect(w.exampleAudioKey).toBe(`${w.wordAudioKey}-example`);
    }
  });
  it('CNT-012 [AUTOMATED] syllable segments and spelling are consistent; phonetic syllables are kept apart', () => {
    for (const w of VOCABULARY_MASTER) {
      expect(w.syllables.join(''), w.wordId).toBe(w.headword);
      expect(w.syllables).toEqual(WORDS.find((x) => x.id === w.wordId)!.syllables);
      expect(w.phoneticSyllables).toHaveLength(w.syllableCount);
      expect(w.britishIPA.replace(/[/.]/g, '')).toBe(w.phoneticSyllables.join(''));
    }
  });
  it('CNT-013 [AUTOMATED] stress positions are within bounds and match the IPA stress mark', () => {
    for (const w of VOCABULARY_MASTER) {
      expect(w.primaryStress).toBeLessThan(w.syllableCount);
      expect(WORDS.find((x) => x.id === w.wordId)!.stress).toBe(w.primaryStress);
      if (w.syllableCount > 1) expect(w.phoneticSyllables[w.primaryStress]!.startsWith('ˈ')).toBe(true);
      else expect(w.britishIPA).not.toContain('ˈ');
    }
    expect(masterRecord('W10').primaryStress).toBe(1); // e-NOUGH
  });
  it('CNT-014 [AUTOMATED] pronunciation verification status is recorded, and no unverified source is claimed', () => {
    for (const w of VOCABULARY_MASTER) {
      expect(w.verificationStatus).toBe('PENDING EXTERNAL VERIFICATION');
      expect(w.referenceSource).toMatch(/not reachable|no dictionary was consulted/i);
    }
  });
  it('CNT-015 [AUTOMATED] no unintended duplicate headwords', () => {
    expect(new Set(VOCABULARY_MASTER.map((w) => w.headword)).size).toBe(10);
  });
});

describe('STEP 02 · Example content (CNT-016 – CNT-020)', () => {
  for (const [n, level] of [['016', 'support'], ['017', 'core'], ['018', 'challenge']] as const)
    it(`CNT-${n} [COMBINED] ten ${level[0]!.toUpperCase() + level.slice(1)} examples are present (level fit: EXPERT REVIEW REQUIRED)`, () => {
      const ex = VOCABULARY_MASTER.map((w) => w[level].en);
      expect(ex).toHaveLength(10);
      expect(new Set(ex).size).toBe(10);
    });
  it('CNT-019 [COMBINED] all thirty examples have Thai translations (quality: MANUAL LANGUAGE REVIEW)', () => {
    let n = 0;
    for (const w of VOCABULARY_MASTER) for (const l of LEVELS) { expect(w[l].th, `${w.wordId} ${l}`).toMatch(THAI); n++; }
    expect(n).toBe(30);
  });
  it('CNT-020 [AUTOMATED] no required example is empty, and support/core/challenge are distinct for each word', () => {
    for (const w of VOCABULARY_MASTER) {
      for (const l of LEVELS) expect(w[l].en.trim().length, `${w.wordId} ${l}`).toBeGreaterThan(0);
      expect(new Set(LEVELS.map((l) => w[l].en)).size).toBe(3);
      for (const l of LEVELS) for (const re of FORBIDDEN) expect(w[l].en, `${w.wordId} ${l}`).not.toMatch(re);
    }
    for (const s of SUPPORTING_EXPRESSIONS) expect(s.en.length * s.th.length).toBeGreaterThan(0);
  });
});

describe('STEP 02 · Sentence patterns (CNT-021 – CNT-028)', () => {
  it('CNT-021 [AUTOMATED] all twelve existing pattern IDs are preserved', () => {
    expect(MAP01_CONTENT.patterns.map((p) => p.id)).toEqual(PATTERN_IDS);
  });
  it('CNT-022 [AUTOMATED] the six core patterns and their build tasks still match', () => {
    expect(MAP01_CONTENT.patterns.filter((p) => p.coreVisible).map((p) => p.id)).toEqual(PATTERN_IDS.slice(0, 6));
    expect(BUILD_TASKS.map((t) => t.patternId).sort()).toEqual(PATTERN_IDS.slice(0, 6));
  });
  it('CNT-023 [AUTOMATED] sentence placeholders are valid (at most one ___, never inside a word)', () => {
    for (const p of MAP01_CONTENT.patterns) {
      expect((p.frame.match(/___/g) ?? []).length, p.id).toBeLessThanOrEqual(1);
      expect(p.frame).not.toMatch(/\w___|___\w/);
    }
    for (const t of TURNS) expect((t.frame.match(/___/g) ?? []).length, t.id).toBeLessThanOrEqual(1);
  });
  it('CNT-024 [COMBINED] singular/plural substitution: P03/P09 are filled only with singular or uncountable items', () => {
    // P03 "How much is ___?" and P09 "Sorry, ___ is sold out." need a singular subject. The only countable item
    // (sandwich) has its own plural line; noodles never fills "is".
    for (const f of [...FOODS, ...DRINKS]) {
      const line = soldOutLine(f);
      expect(line, f.id).toMatch(/^Sorry, the [\w ]+ (is|are) sold out\.$/i);
      if (/s$/.test(line.replace(/ (is|are) sold out\.$/, '').split(' ').pop()!)) expect(line, f.id).toMatch(/ are sold out\.$/);
    }
    const p03 = BUILD_TASKS.find((t) => t.patternId === 'P03')!;
    expect(p03.model).toBe('How much is the noodle soup?');
  });
  it('CNT-025 [AUTOMATED] required articles are preserved in models and examples', () => {
    expect(masterRecord('W01').core.en).toContain('the menu');
    expect(masterRecord('W04').core.en).toContain('a bottle of water');
    expect(masterRecord('W08').core.en).toContain('the price of the noodle soup');
    expect(TURNS.find((t) => t.id === 'T04')!.example).toBe('Sorry, the rice is sold out.');
    expect(BUILD_TASKS.find((t) => t.id === 'B03')!.model).toContain('the noodle soup');
  });
  it('CNT-026 [AUTOMATED] countability-sensitive generated phrases (no "a rice", no "Can I have bottled water?")', () => {
    const lines = new Set<string>();
    for (const p of allPersonalSentences()) p.lines.forEach((l) => lines.add(l));
    for (const { steps } of allTalkCards()) for (const st of steps) { lines.add(st.you); if (st.partner) lines.add(st.partner); }
    const bad = [...lines].flatMap((l) => FORBIDDEN.filter((re) => re.test(l)).map((re) => `${l}  ⟵ ${re}`));
    expect(bad).toEqual([]);
    expect(lines.size).toBeGreaterThan(50);
  });
  it('CNT-027 [AUTOMATED] questions end with "?" and statements do not', () => {
    const qStart = /^(Can|Do|Is|Are|What|What’s|How|Could|Would)\b/;
    const texts = [
      ...VOCABULARY_MASTER.flatMap((w) => LEVELS.map((l) => w[l].en)),
      ...BUILD_TASKS.map((t) => t.model),
      ...MAP01_CONTENT.patterns.map((p) => p.frame).filter((f) => !f.includes('/')),
      ...TURNS.map((t) => t.example),
    ];
    for (const s of texts) {
      const last = s.split(/(?<=[.?!])\s+/).pop()!;
      if (qStart.test(last)) expect(s, s).toMatch(/\?$/);
      expect(s, s).toMatch(/[.?!]$/);
    }
  });
  it('CNT-028 [AUTOMATED] contractions use the typographic apostrophe (’) everywhere in learner text', () => {
    const texts = [
      ...WORDS.flatMap((w) => [w.example, w.clue]),
      ...VOCABULARY_MASTER.flatMap((w) => LEVELS.map((l) => w[l].en)),
      ...CLOZES.map((c) => c.text),
      ...BUILD_TASKS.flatMap((t) => [t.model, t.situation, ...(t.kind === 'order' ? t.tokens.map((x) => x.text) : [])]),
      ...TURNS.flatMap((t) => [t.frame, t.example, t.goal, ...(t.heardOptions ?? [])]),
      ...CAN_DO.map((c) => c.en),
    ];
    for (const s of texts) expect(s, s).not.toMatch(/'/);
  });
});

describe('STEP 02 · Retrieval (CNT-029 – CNT-036)', () => {
  const sets = ['a', 'b', 'c', 'learner-x', 'learner-y'].map((s) => createRetrieveSet(s));
  it('CNT-029 [AUTOMATED] all ten target words are represented in every set and in the clozes', () => {
    for (const s of sets) expect(new Set(s.items.map((i) => i.wordId)).size).toBe(10);
    expect(CLOZES.map((c) => c.wordId).sort()).toEqual([...WORD_IDS]);
  });
  it('CNT-030 [AUTOMATED] the fifteen-item activity remains intact (10 primary + 5 revisits)', () => {
    for (const s of sets) {
      expect(s.items).toHaveLength(SET_SIZE);
      expect(SET_SIZE).toBe(15);
      expect(s.items.filter((i) => i.revisit)).toHaveLength(5);
    }
  });
  it('CNT-031 [AUTOMATED] every multiple-choice item offers its intended correct answer, and only that is marked right', () => {
    for (const s of sets)
      for (const it of s.items.filter((i) => i.type !== 'typed-recall')) {
        expect(it.options).toContain(it.wordId);
        for (const o of it.options) expect(isCorrect(it, o)).toBe(o === it.wordId);
      }
  });
  it('CNT-032 [AUTOMATED] distractor IDs do not duplicate the answer or each other', () => {
    for (const c of CLOZES) expect(new Set(c.options).size).toBe(4);
    for (const s of sets) for (const it of s.items.filter((i) => i.type !== 'typed-recall')) expect(new Set(it.options).size).toBe(it.options.length);
  });
  it('CNT-033 [COMBINED] cloze answers complete the sentence; known second answers are removed (naturalness: MANUAL LANGUAGE REVIEW)', () => {
    for (const c of CLOZES) {
      const filled = c.text.replace('___', WORDS.find((w) => w.id === c.wordId)!.en);
      expect(filled, c.wordId).not.toContain('___');
      // The stem must not give the answer away.
      expect(c.text.toLowerCase(), c.wordId).not.toContain(WORDS.find((w) => w.id === c.wordId)!.en.replace(/s$/, ''));
    }
    // STEP 02 decisions: distractors that also completed the sentence correctly are gone.
    const opts = (id: string) => CLOZES.find((c) => c.wordId === id)!.options;
    expect(opts('W03')).not.toContain('W09'); // "Do you have any change?"
    expect(opts('W04')).not.toContain('W09'); // "Can I have some change?"
    expect(opts('W05')).not.toContain('W04'); // "no water for me"
    expect(opts('W07')).not.toContain('W09'); // "ready to change"
    expect(opts('W08')).not.toContain('W07'); // "The order of the noodle soup"
  });
  it('CNT-034 [AUTOMATED] no empty answer options', () => {
    for (const c of CLOZES) for (const o of c.options) expect(WORDS.find((w) => w.id === o)!.en.length).toBeGreaterThan(0);
    for (const t of BUILD_TASKS) if (t.kind === 'missing') for (const o of t.options) expect(o.trim().length).toBeGreaterThan(0);
  });
  it('CNT-035 [AUTOMATED] typed recall keeps the approved variants (case, spaces, final full stop, W03 “noodle”) and nothing more', () => {
    const typed = (wordId: (typeof WORD_IDS)[number]): RetrievalItem => ({ id: 'X', wordId, type: 'typed-recall', options: [], revisit: false });
    expect(isCorrect(typed('W03'), 'noodles')).toBe(true);
    expect(isCorrect(typed('W03'), '  Noodles. ')).toBe(true);
    expect(isCorrect(typed('W01'), 'MENU')).toBe(true);
    // Owner decision (2026-12-19): the singular "noodle" is also accepted for W03, and only for W03.
    expect(isCorrect(typed('W03'), 'noodle')).toBe(true);
    expect(isCorrect(typed('W03'), ' Noodle. ')).toBe(true);
    expect(isCorrect(typed('W01'), 'noodle')).toBe(false);
    expect(isCorrect(typed('W01'), 'menus')).toBe(false);
    expect(isCorrect(typed('W03'), 'noodel')).toBe(false);
    expect(VOCABULARY_MASTER.filter((w) => w.typedRecallVariants.length).map((w) => [w.wordId, w.typedRecallVariants])).toEqual([['W03', ['noodle']]]);
  });
  it('CNT-036 [AUTOMATED] monetary examples are internally consistent', () => {
    expect(CLOZES.find((c) => c.wordId === 'W09')!.text).toBe('Your lunch costs 30 baht. You pay with 50 baht. Here’s your ___: 20 baht.');
    // Neutral turn examples: total 15, pay 100, change 85 (100 − 15 = 85).
    const n = (id: string) => Number(TURNS.find((t) => t.id === id)!.example.match(/(\d+) baht/)![1]);
    expect(n('T11') - n('T10')).toBe(n('T12'));
    expect(masterRecord('W09').challenge.en).toContain('20 baht');
  });
});

describe('STEP 02 · Sentence Builder (CNT-037 – CNT-042)', () => {
  it('CNT-037 [AUTOMATED] all six existing tasks are available, with the same kinds', () => {
    expect(BUILD_TASKS.map((t) => [t.id, t.kind])).toEqual([['B01', 'order'], ['B02', 'missing'], ['B03', 'order'], ['B04', 'missing'], ['B05', 'order'], ['B06', 'frame']]);
  });
  it('CNT-038 [AUTOMATED] every intended token order is constructible from the tiles', () => {
    for (const t of BUILD_TASKS) if (t.kind === 'order') for (const seq of t.accepted) {
      const ids = new Set(t.tokens.map((x) => x.id));
      expect(seq.every((id) => ids.has(id)), t.id).toBe(true);
      expect(new Set(seq).size).toBe(seq.length);
    }
  });
  it('CNT-039 [COMBINED] every accepted sequence is an approved sentence (approval list: MANUAL LANGUAGE REVIEW)', () => {
    const APPROVED: Record<string, string[]> = {
      B01: ['I’d like chicken and rice please', 'I’d like rice and chicken please'],
      B03: ['How much is the noodle soup'],
      B05: ['Do you have any noodles', 'Do you have noodles'],
    };
    for (const t of BUILD_TASKS) if (t.kind === 'order') {
      const sentences = t.accepted.map((seq) => seq.map((id) => t.tokens.find((x) => x.id === id)!.text).join(' '));
      expect(sentences, t.id).toEqual(APPROVED[t.id]);
      for (const seq of t.accepted) expect(B.diagnose(t, seq.join('-'))).toBeNull();
    }
    expect(BUILD_TASKS.find((t) => t.id === 'B05')!.model).toBe('Do you have any noodles?');
    expect(BUILD_TASKS.find((t) => t.id === 'B02')!.model).toBe('Can I have some water, please?');
  });
  it('CNT-040 [AUTOMATED] distractor tiles and wrong orders are rejected', () => {
    const b05 = BUILD_TASKS.find((t) => t.id === 'B05')!;
    expect(B.diagnose(b05, 't1-t2-t3-t6-t4')).toBeNull();
    expect(B.diagnose(b05, 't5-t2-t3-t4')).toBe('extra-word'); // "does you have noodles"
    expect(B.diagnose(b05, 't1-t2-t3-t4-t6')).toBe('wrong-order'); // "…noodles any"
    expect(B.diagnose(b05, 't1-t2-t3')).toBe('missing-words');
    const b03 = BUILD_TASKS.find((t) => t.id === 'B03')!;
    expect(B.diagnose(b03, 't1-t2-t6-t4-t5')).toBe('extra-word'); // "How much are the noodle soup"
  });
  it('CNT-041 [AUTOMATED] missing-word tasks have exactly one valid answer key', () => {
    for (const t of BUILD_TASKS) if (t.kind === 'missing') {
      expect(t.options.filter((o) => o === t.answer)).toHaveLength(1);
      expect(t.frame.replace('___', t.answer)).toBe(t.model);
      for (const o of t.options) expect(B.diagnose(t, o)).toBe(o === t.answer ? null : 'wrong-choice');
    }
  });
  it('CNT-042 [AUTOMATED] pattern-selection tasks match their function', () => {
    const b06 = BUILD_TASKS.find((t) => t.id === 'B06')!;
    expect(b06.kind === 'frame' && b06.options).toContain('P06');
    expect(patternFrame(b06.patternId)).toBe('Is it spicy?');
    expect(MAP01_CONTENT.patterns.find((p) => p.id === 'P06')!.function).toBe('check a food detail');
    expect(b06.goal).toBe('detail-question');
  });
});

describe('STEP 02 · Personalisation and interaction (CNT-043 – CNT-050)', () => {
  it('CNT-043 [COMBINED] all 24 meal × drink × spice × budget combinations give the reviewed sentences', () => {
    const all = allPersonalSentences();
    expect(all).toHaveLength(24);
    const distinct = new Set(all.map((a) => a.lines.join(' | ')));
    expect([...distinct].sort()).toEqual([
      'I’d like chicken and rice, please. | Can I have a bottle of water, please?',
      'I’d like chicken and rice, please. | Can I have some orange juice, please?',
      'I’d like spicy curry with rice, please. | Can I have a bottle of water, please?',
      'I’d like spicy curry with rice, please. | Can I have some orange juice, please?',
    ]);
    // Prices and budgets are unchanged: the over-budget rule still works on these choices.
    for (const { choices } of all) expect(checkChoices(choices).every((e) => e === 'BACKUP_IS_SPICY' || e === 'OVER_BUDGET')).toBe(true);
  });
  it('CNT-044 [COMBINED] customer language: polite, approved frames (appropriacy: MANUAL LANGUAGE REVIEW)', () => {
    const c = TURNS.filter((t) => t.speaker === 'customer');
    expect(c.map((t) => t.id)).toEqual(['T01', 'T03', 'T06', 'T08', 'T09', 'T11', 'T13']);
    expect(TURNS.find((t) => t.id === 'T08')!.example).toBe('Can I have some milk, please?');
    expect(TURNS.find((t) => t.id === 'T13')!.heardOptions![0]).toBe(TURNS.find((t) => t.id === 'T13')!.frame);
  });
  it('CNT-045 [COMBINED] vendor language: approved frames (appropriacy: MANUAL LANGUAGE REVIEW)', () => {
    const v = TURNS.filter((t) => t.speaker === 'vendor');
    expect(v.map((t) => t.id)).toEqual(['T02', 'T04', 'T05', 'T07', 'T10', 'T12']);
    expect(v.map((t) => t.frame)).toEqual(['What would you like?', 'Sorry, ___ is sold out.', 'Would you like ___ instead?', 'Yes, it is. / No, it isn’t.', 'It’s ___ baht.', 'Here is your change. ___ baht.']);
  });
  it('CNT-046 [AUTOMATED] T01–T13 turn IDs remain intact and in order', () => {
    expect(TURN_ORDER).toEqual(['T01', 'T02', 'T03', 'T04', 'T05', 'T06', 'T07', 'T08', 'T09', 'T10', 'T11', 'T12', 'T13']);
  });
  it('CNT-047 [AUTOMATED] listener options report what the speaker said (no switched perspective)', () => {
    for (const t of TURNS.filter((x) => x.confirm === 'function' && x.id !== 'T01')) {
      expect(t.heardOptions![0], t.id).toBe(t.frame);
      expect(t.heardOptions!.join(' '), t.id).not.toMatch(/What would I like/);
    }
    expect(TURNS.find((t) => t.id === 'T01')!.heardOptions![0]).toBe('A greeting');
  });
  it('CNT-048 [AUTOMATED] early hints (L0–L2) and the L3 example never expose private card data', () => {
    for (const t of TURNS) {
      const hints = [t.goal, t.goalTh, ...t.keywords, t.frame, t.example].join(' ').toLowerCase();
      // Menu names, every real price (5, 10, 20, 25), total (25/30/35), budget (40/50/60) or change of this mission.
      expect(hints, t.id).not.toMatch(/noodle soup|chicken and rice|curry|bottled water|orange juice|\b(5|10|20|25|30|35|40|45|50|55|60) baht/);
    }
  });
  it('CNT-049 [AUTOMATED] neutral example values never equal a real total, budget or change of the mission', () => {
    const totals = new Set<number>();
    for (const m of MEAL_IDS) for (const d of DRINK_IDS) { const v = total(m, d); if (v !== null) totals.add(v); }
    const budgets = new Set<number>([...BUDGETS, DEFAULT_CUSTOMER_CARD.budget]);
    const changes = new Set<number>();
    for (const b of budgets) for (const v of totals) if (b >= v) changes.add(b - v);
    const n = (id: string) => Number(TURNS.find((t) => t.id === id)!.example.match(/(\d+) baht/)![1]);
    expect(totals.has(n('T10'))).toBe(false);
    expect(budgets.has(n('T11'))).toBe(false);
    expect(changes.has(n('T12'))).toBe(false);
  });
  it('CNT-050 [AUTOMATED] all ten mission communication functions remain available', () => {
    expect([...new Set(TURNS.map((t) => t.fn))].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(M.MAX_HINT).toBe(3);
  });
});

describe('STEP 02 · Transfer and reflection (CNT-051 – CNT-057)', () => {
  it('CNT-051 [AUTOMATED] all six partner types remain available', () => {
    expect(PARTNERS.map((p) => p.id)).toEqual([...PARTNER_TYPES]);
    expect(PARTNER_TYPES).toHaveLength(6);
  });
  it('CNT-052 [COMBINED] all six place phrases are listed (fit of "menu" at home: STEP 04 decision)', () => {
    expect(PLACES.map((p) => p.phrase)).toEqual(['the school canteen', 'the night market', 'a café', 'a food court', 'home', 'a convenience store']);
  });
  it('CNT-053 [COMBINED] all eight food phrases build grammatical lines', () => {
    expect(FOODS).toHaveLength(8);
    for (const f of FOODS) {
      const steps = T.talkCard({ place: 'cafe', food: f.id, drink: 'milk', budget: 80, soldOut: f.id === 'fried-rice' ? 'chicken-rice' : 'fried-rice' });
      expect(steps.find((s) => s.fn === 'order-food')!.you).toBe(`I’d like ${f.phrase}, please.`);
    }
  });
  it('CNT-054 [COMBINED] all six drink phrases use a quantity phrase in requests', () => {
    expect(DRINKS.map((d) => T.talkCard({ place: 'cafe', food: 'fried-rice', drink: d.id, budget: 80, soldOut: NOTHING_SOLD_OUT }).find((s) => s.fn === 'order-drink')!.you)).toEqual([
      'Can I have a bottle of water, please?',
      'Can I have some orange juice, please?',
      'Can I have some milk, please?',
      'Can I have some iced tea, please?',
      'Can I have some Thai tea, please?',
      'Can I have some soy milk, please?',
    ]);
  });
  it('CNT-055 [AUTOMATED] every generated sold-out sentence has subject–verb agreement', () => {
    const cards = allTalkCards();
    expect(cards.length).toBeGreaterThan(1000);
    const bad: string[] = [];
    for (const { d, steps } of cards) {
      const ask = steps.find((s) => s.fn === 'ask-first');
      if (d.soldOut === NOTHING_SOLD_OUT) { if (ask) bad.push(`unexpected ask-first ${JSON.stringify(d)}`); continue; }
      if (!/^Sorry, the (sandwiches are|[\w ]+ is) sold out\.$/i.test(ask?.partner ?? '')) bad.push(ask?.partner ?? `missing ${d.soldOut}`);
    }
    expect(bad).toEqual([]);
    expect(soldOutLine(FOODS.find((f) => f.id === 'sandwich')!)).toBe('Sorry, the sandwiches are sold out.');
    expect(soldOutLine(FOODS.find((f) => f.id === 'noodle-soup')!)).toBe('Sorry, the noodle soup is sold out.');
  });
  it('CNT-056 [AUTOMATED] all six Can-do statements are present; cd0 is the owner wording and the briefing shows it', () => {
    expect(CAN_DO.map((c) => c.id)).toEqual(['cd0', 'cd1', 'cd2', 'cd3', 'cd4', 'cd5']);
    expect(CAN_DO[0]!.en).toBe('I can order food and drinks, ask and answer questions about prices, and respond to my partner in a familiar situation.');
    expect(MAP01.canDo).toBe(CAN_DO[0]!.en);
  });
  it('CNT-057 [COMBINED] each Can-do has a Thai version (correspondence of meaning: MANUAL LANGUAGE REVIEW)', () => {
    for (const c of CAN_DO) {
      expect(c.th, c.id).toMatch(THAI);
      expect(c.th.startsWith('ฉัน'), c.id).toBe(true);
      expect(c.en.startsWith('I can '), c.id).toBe(true);
    }
    expect(CAN_DO[0]!.th).toContain('สั่ง'); // "order"
  });
});

describe('STEP 02 · Data and regression (CNT-058 – CNT-060)', () => {
  it('CNT-058 [AUTOMATED] historical vocabulary IDs and the answer keys (word IDs) are unchanged', () => {
    for (const c of CLOZES) expect(WORD_IDS as readonly string[]).toContain(c.wordId);
    expect(CLOZES.map((c) => c.wordId)).toEqual([...WORD_IDS]);
    expect(BUILD_TASKS.map((t) => [t.id, t.patternId, t.goal, t.wordIds])).toEqual([
      ['B01', 'P01', 'request', ['W05', 'W02']], ['B02', 'P02', 'request', ['W04']], ['B03', 'P03', 'price-question', []],
      ['B04', 'P04', 'total-question', []], ['B05', 'P05', 'availability-question', ['W03']], ['B06', 'P06', 'detail-question', ['W06']],
    ]);
    // B05: old token ids keep their words, so a c0.3 answer "t1-t2-t3-t4" still means "Do you have noodles" and is accepted.
    const b05 = BUILD_TASKS.find((t) => t.id === 'B05')!;
    expect(b05.kind === 'order' && b05.tokens.slice(0, 5).map((x) => x.text)).toEqual(['Do', 'you', 'have', 'noodles', 'does']);
    expect(B.diagnose(b05, 't1-t2-t3-t4')).toBeNull();
  });
  it('CNT-059 [AUTOMATED] the STEP 01 suites run in the same run (see test log); this file imports none of their fixtures', () => {
    // The STEP 01 regression suites (dataIntegrity, step011, step012, step01closure) are separate files in tests/unit and
    // are part of `npm test`. This check only keeps the link visible: STEP 02 did not change report limits.
    expect(CONTENT_VERSION).toBe('map01-c0.4');
  });
  it('CNT-060 [AUTOMATED] the content-version bump does not relabel old evidence (covered with a real store in step02version)', () => {
    expect(MAP01_CONTENT.contentVersion).toBe(CONTENT_VERSION);
  });
});
