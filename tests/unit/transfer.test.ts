import { describe, expect, it } from 'vitest';
import * as T from '../../src/learning/transfer/transfer';
import { CAN_DO, FOODS, DRINKS, PARTNERS, PARTNER_TYPES } from '../../src/missions/map01-canteen/transfer';

const plan = (p: Partial<T.TransferDetails>): T.TransferDetails => ({ ...T.START_DETAILS, ...p });

describe('Transfer content (spec §2.2, §3.2)', () => {
  it('five trusted-partner types plus a classroom alternative, with the neutral label', () => {
    expect(PARTNER_TYPES).toHaveLength(6);
    expect(PARTNERS.map((p) => p.label)).toEqual(['Classmate', 'Parent/Guardian', 'Trusted Friend/Partner', 'M.1 Junior Buddy', 'M.3–6 Senior Buddy', 'Classroom activity']);
    for (const p of PARTNERS) expect(p.th.length).toBeGreaterThan(0);
  });
  it('the target Can-do statement and the five supporting statements, word for word', () => {
    // STEP 02 (§20): owner-proposed cd0 wording.
    expect(CAN_DO[0]!.en).toBe('I can order food and drinks, ask and answer questions about prices, and respond to my partner in a familiar situation.');
    expect(CAN_DO.map((c) => c.id)).toEqual(['cd0', 'cd1', 'cd2', 'cd3', 'cd4', 'cd5']);
  });
  it('words linked to food and drink really appear in their names', () => {
    const EN: Record<string, string> = { W02: 'rice', W03: 'noodle', W04: 'water', W05: 'chicken', W06: 'spicy' };
    for (const o of [...FOODS, ...DRINKS]) for (const w of o.words) expect(o.phrase.toLowerCase()).toContain(EN[w]);
  });
});

describe('changed details (spec §3.4 Stage 7: at least two)', () => {
  it('the Map 01 situation has no changes', () => {
    expect(T.changedDetails('classmate', T.START_DETAILS, 40)).toEqual([]);
    // Any Map 01 meal, drink or budget is not a change.
    expect(T.changedDetails('classmate', plan({ food: 'curry-rice', drink: 'orange-juice', budget: 40 }), 40)).toEqual([]);
  });
  it('one change is rejected; two are accepted', () => {
    expect(T.checkPlan('classmate', plan({ place: 'cafe' }), null)).toEqual(['NEED_TWO_CHANGES']);
    expect(T.checkPlan('classmate', plan({ place: 'cafe', food: 'fried-rice' }), null)).toEqual([]);
  });
  it('each detail counts: partner, place, food, drink, price, available item', () => {
    const d = plan({ place: 'night-market', food: 'sandwich', drink: 'milk', budget: 100, soldOut: 'fried-rice' });
    expect(T.changedDetails('parent-guardian', d, 40)).toEqual(['partner', 'place', 'food', 'drink', 'price', 'available']);
  });
  it('a non-classmate partner counts as one change; the classroom activity does not, so it needs two other changes (no penalty, same rule)', () => {
    expect(T.checkPlan('senior-buddy', plan({ drink: 'thai-tea' }), null)).toEqual([]);
    expect(T.checkPlan('classroom', plan({ drink: 'thai-tea' }), null)).toEqual(['NEED_TWO_CHANGES']);
    expect(T.checkPlan('classroom', plan({ drink: 'thai-tea', soldOut: 'nothing' }), null)).toEqual([]);
  });
  it('the learner’s own Map 01 budget is not a price change', () => {
    expect(T.changedDetails('classmate', plan({ budget: 60 }), 60)).toEqual([]);
    expect(T.changedDetails('classmate', plan({ budget: 60 }), 40)).toEqual(['price']);
  });
  it('no partner, unknown values, and ordering the sold-out item are refused', () => {
    expect(T.checkPlan(null, plan({ place: 'cafe', food: 'pizza' }), null)).toEqual(['NO_PARTNER']);
    expect(T.checkPlan('classmate', plan({ place: 'moon', food: 'fried-rice' }), null)).toEqual(['UNKNOWN_DETAIL']);
    expect(T.checkPlan('classmate', plan({ budget: 55 as never, place: 'cafe' }), null)).toEqual(['UNKNOWN_DETAIL']);
    expect(T.checkPlan('classmate', plan({ place: 'cafe', food: 'fried-rice', soldOut: 'fried-rice' }), null)).toContain('SOLD_OUT_IS_YOUR_ORDER');
  });
});

describe('talk card and evidence', () => {
  it('the card uses the new details; a sold-out step only when something is sold out', () => {
    const steps = T.talkCard(plan({ food: 'fried-rice', drink: 'iced-tea', budget: 100, soldOut: 'sandwich' }));
    expect(steps.map((s) => s.fn)).toEqual(['greet', 'ask-first', 'order-food', 'ask-detail', 'order-drink', 'ask-price', 'pay-thank']);
    // STEP 02: plural question for a countable item (was 'Do you have a sandwich?').
    expect(steps.find((s) => s.fn === 'ask-first')!.you).toBe('Do you have any sandwiches?');
    // Phase 10 audit: "Sorry, a sandwich is sold out." is not natural English.
    expect(steps.find((s) => s.fn === 'ask-first')!.partner).toBe('Sorry, the sandwiches are sold out.');
    expect(T.talkCard(plan({ food: 'fried-rice', soldOut: 'noodle-soup' })).find((s) => s.fn === 'ask-first')!.partner).toBe('Sorry, the noodle soup is sold out.'); // STEP 02: definite article
    // Every sold-out line avoids an indefinite article before "is sold out".
    for (const f of FOODS) {
      const ask = T.talkCard(plan({ food: f.id === 'fried-rice' ? 'chicken-rice' : 'fried-rice', soldOut: f.id })).find((s) => s.fn === 'ask-first');
      if (ask) expect(ask.partner, f.id).not.toMatch(/\ban? \w+ is sold out/);
    }
    expect(steps.find((s) => s.fn === 'order-food')!.you).toBe('I’d like fried rice, please.');
    expect(steps.find((s) => s.fn === 'ask-price')!.you).toBe('How much is it? Is 100 baht enough?');
    expect(T.talkCard(plan({ soldOut: 'nothing' })).map((s) => s.fn)).not.toContain('ask-first');
  });
  it('evidence needs ordering food, asking the price, at least four steps and the partner’s confirmation', () => {
    const steps = T.talkCard(plan({ food: 'fried-rice' }));
    expect(T.checkEvidence(steps, { functionsDone: ['greet', 'order-food', 'ask-price', 'pay-thank'], partnerConfirmed: true })).toEqual([]);
    expect(T.checkEvidence(steps, { functionsDone: ['greet', 'order-food', 'ask-price'], partnerConfirmed: true })).toEqual(['TOO_FEW']);
    expect(T.checkEvidence(steps, { functionsDone: ['greet', 'order-food', 'ask-detail', 'pay-thank'], partnerConfirmed: true })).toEqual(['NEEDS_REQUIRED']);
    expect(T.checkEvidence(steps, { functionsDone: ['greet', 'order-food', 'ask-price', 'pay-thank'], partnerConfirmed: false })).toEqual(['NOT_CONFIRMED']);
    expect(T.checkEvidence(T.talkCard(plan({ soldOut: 'nothing' })), { functionsDone: ['ask-first', 'order-food', 'ask-price', 'pay-thank'], partnerConfirmed: true })).toEqual(['UNKNOWN_FUNCTION']);
  });
  it('words used come only from the steps done', () => {
    const steps = T.talkCard(plan({ food: 'fried-chicken', drink: 'bottled-water', soldOut: 'nothing' }));
    expect(T.wordsUsed(steps, ['order-food', 'ask-price'])).toEqual(['W05', 'W10']);
    // STEP 01 (D6): pay-thank credits nothing: "change" is in the partner's line only.
    expect(T.wordsUsed(steps, ['greet', 'order-drink', 'pay-thank'])).toEqual(['W01', 'W04']);
  });
});

describe('Can-do reflection', () => {
  it('every statement needs one of three levels', () => {
    const all = { cd0: 'can', cd1: 'with-help', cd2: 'not-yet', cd3: 'can', cd4: 'can', cd5: 'with-help' } as const;
    expect(T.checkReflection(all)).toEqual([]);
    const { cd5: _omit, ...five } = all;
    expect(T.checkReflection(five)).toEqual(['INCOMPLETE']);
    expect(T.checkReflection({ ...all, cd2: 'great' as never })).toEqual(['BAD_LEVEL']);
  });
});
