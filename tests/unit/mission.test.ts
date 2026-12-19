import { describe, expect, it } from 'vitest';
import { availableMeals, change, isAvailable, total, validateTransaction } from '../../src/learning/mission/transaction';
import * as M from '../../src/learning/mission/mission';
import { customerPayload, vendorPayload } from '../../src/learning/mission/payloads';
import { DEFAULT_CUSTOMER_CARD, cardFromChoices, DEFAULT_CHOICES } from '../../src/learning/personalise/personalise';
import { TURNS, turn } from '../../src/missions/map01-canteen/interaction';

const T = '2026-12-15T05:00:00.000Z';
function ok<S>(r: { ok: true; state: S } | { ok: false; error: string }): S {
  if (!r.ok) throw new Error(r.error);
  return r.state;
}
/** Speak and confirm the right answer until the round ends. Optionally choose a specific alternative meal. */
function playRound(m: M.MissionState, opts: { alternative?: string } = {}) {
  m = ok(M.briefingNext(m));
  m = ok(M.briefingNext(m));
  let guard = 0;
  while (M.openTurn(m) && guard++ < 40) {
    const t = M.openTurn(m)!;
    m = ok(M.markSpoken(m, T));
    const def = turn(t.turnId);
    let value = M.expectedValue(M.currentRound(m), def);
    if (def.confirm === 'alternative' && opts.alternative) {
      value = opts.alternative;
      delete opts.alternative; // only the first time
    }
    m = ok(M.confirm(m, value, T)).mission;
  }
  return m;
}

describe('Transaction rules (spec §4.4, §4.7)', () => {
  it('calculates totals and change from the locked menu', () => {
    expect(total('chicken-rice', 'bottled-water')).toBe(30);
    expect(change(50, 30)).toBe(20);
    expect(total('curry-rice', 'orange-juice')).toBe(30);
    expect(total('chicken-rice', 'orange-juice')).toBe(35);
    expect(total('bottled-water', 'chicken-rice')).toBeNull(); // meal and drink swapped
    expect(change(20, 30)).toBeNull();
  });

  it('noodle soup is sold out; chicken and rice and curry are available', () => {
    expect(isAvailable('noodle-soup')).toBe(false);
    expect(availableMeals()).toEqual(['chicken-rice', 'curry-rice']);
  });

  it('the default purchase is valid: chicken and rice + water, pay 50, change 20', () => {
    expect(validateTransaction({ budget: 50, noSpicy: true }, { mealId: 'chicken-rice', drinkId: 'bottled-water', payment: 50, changeGiven: 20 })).toEqual({ ok: true, total: 30, change: 20, failures: [] });
  });

  it.each([
    ['sold-out meal', { mealId: 'noodle-soup', drinkId: 'bottled-water', payment: 50, changeGiven: 25 }, 'MEAL_SOLD_OUT'],
    ['spicy meal for a no-spicy customer', { mealId: 'curry-rice', drinkId: 'bottled-water', payment: 50, changeGiven: 25 }, 'MEAL_SPICY'],
    ['no drink', { mealId: 'chicken-rice', drinkId: null, payment: 50, changeGiven: 25 }, 'NO_DRINK'],
    ['wrong change', { mealId: 'chicken-rice', drinkId: 'bottled-water', payment: 50, changeGiven: 25 }, 'CHANGE_WRONG'],
    ['payment too small', { mealId: 'chicken-rice', drinkId: 'bottled-water', payment: 20, changeGiven: 0 }, 'PAYMENT_SHORT'],
  ])('rejects %s', (_label, t, failure) => {
    const v = validateTransaction({ budget: 50, noSpicy: true }, t);
    expect(v.ok).toBe(false);
    expect(v.failures).toContain(failure);
  });

  it('rejects a purchase over budget', () => {
    expect(validateTransaction({ budget: 30, noSpicy: true }, { mealId: 'chicken-rice', drinkId: 'orange-juice', payment: 30, changeGiven: 0 }).failures).toContain('OVER_BUDGET');
  });
});

describe('Private role payloads (spec §4.5, §4.6)', () => {
  it('Customer sees no prices and no stock status', () => {
    const p = customerPayload(DEFAULT_CUSTOMER_CARD);
    expect(Object.keys(p).sort()).toEqual(['budget', 'cardName', 'drink', 'firstChoice', 'foodNote', 'noSpicy', 'planB', 'role', 'steps', 'wants']);
    const text = JSON.stringify(p);
    // The task list may say "if it is sold out" (spec §4.5), but no item's stock or price is given.
    expect(text).not.toMatch(/price|stock|soldOut/i);
    expect(text).not.toMatch(/\b(25|20|5|10) baht/);
    expect(p).toMatchObject({ budget: 50, noSpicy: true, firstChoice: 'Noodle soup', drink: 'Bottled water' });
  });

  it('Vendor sees the menu, prices, stock and spice, but no customer preference, first choice or budget', () => {
    const p = vendorPayload();
    expect(p.menu.find((m) => m.id === 'noodle-soup')).toMatchObject({ soldOut: true, priceBaht: 20 });
    expect(p.menu.find((m) => m.id === 'curry-rice')).toMatchObject({ spicy: true });
    expect(Object.keys(p).sort()).toEqual(['howTo', 'menu', 'role']);
    expect(JSON.stringify(p)).not.toMatch(/budget|firstChoice|noSpicy|50 baht/);
  });
});

describe('Turn protocol', () => {
  it('covers all ten functions of spec §4.7; both roles initiate at least three times', () => {
    expect(new Set(TURNS.map((t) => t.fn)).size).toBe(10);
    expect(TURNS.filter((t) => t.speaker === 'customer').length).toBeGreaterThanOrEqual(3);
    expect(TURNS.filter((t) => t.speaker === 'vendor').length).toBeGreaterThanOrEqual(3);
  });

  it('hints never contain private facts (menu items, prices of this mission, budget)', () => {
    for (const t of TURNS) {
      const hints = [...t.keywords, t.frame, t.example, t.goal].join(' ').toLowerCase();
      expect(hints).not.toMatch(/noodle soup|chicken and rice|curry|bottled water|orange juice|\b(20|25|30|50) baht/);
    }
  });
});

describe('Mission lifecycle', () => {
  it('cannot use hints or confirm during the private briefing; Customer card is revealed before the Vendor card', () => {
    let m = M.createMission(DEFAULT_CUSTOMER_CARD);
    expect(M.currentRound(m).briefing).toBe('customer');
    expect(M.requestHint(m)).toEqual({ ok: false, error: 'IN_BRIEFING' });
    m = ok(M.briefingNext(m));
    expect(M.currentRound(m).briefing).toBe('vendor');
    m = ok(M.briefingNext(m));
    expect(M.openTurn(m)?.turnId).toBe('T01');
    expect(M.briefingNext(m)).toEqual({ ok: false, error: 'NOT_IN_BRIEFING' });
  });

  it('hint ladder goes L1 → L2 → L3 one step at a time and stops at L3', () => {
    let m = ok(M.briefingNext(ok(M.briefingNext(M.createMission(DEFAULT_CUSTOMER_CARD)))));
    const levels: number[] = [];
    for (let i = 0; i < 4; i++) {
      const r = M.requestHint(m);
      if (r.ok) {
        levels.push(r.state.level);
        m = r.state.mission;
      } else expect(r.error).toBe('HINT_MAX');
    }
    expect(levels).toEqual([1, 2, 3]);
  });

  it('the listener must wait for the speaker; a wrong confirmation sends the turn back to the speaker', () => {
    let m = ok(M.briefingNext(ok(M.briefingNext(M.createMission(DEFAULT_CUSTOMER_CARD)))));
    expect(M.confirm(m, 'A greeting', T)).toEqual({ ok: false, error: 'NOT_SPOKEN' });
    m = ok(M.markSpoken(m, T));
    const r = ok(M.confirm(m, 'A price', T));
    expect(r.correct).toBe(false);
    expect(M.openTurn(r.mission)).toMatchObject({ turnId: 'T01', spokenAt: null });
    expect(M.confirm(r.mission, 'A greeting', T)).toEqual({ ok: false, error: 'NOT_SPOKEN' });
  });

  it('after three wrong confirmations the answer can be revealed; the turn closes as revealed', () => {
    let m = ok(M.briefingNext(ok(M.briefingNext(M.createMission(DEFAULT_CUSTOMER_CARD)))));
    m = ok(M.markSpoken(m, T));
    m = ok(M.confirm(m, 'A greeting', T)).mission; // T01 done
    for (let i = 0; i < 3; i++) {
      expect(M.reveal(m, T)).toEqual({ ok: false, error: 'NOT_REVEALABLE' });
      m = ok(M.markSpoken(m, T));
      m = ok(M.confirm(m, 'Is it spicy?', T)).mission;
    }
    const r = ok(M.reveal(m, T));
    // STEP 02 (map01-c0.4): T02 option now quotes what the vendor actually said (was 'What would I like?').
    expect(r.value).toBe('What would you like?');
    expect(M.currentRound(r.mission).turns[1]).toMatchObject({ turnId: 'T02', closed: true, revealed: true });
    expect(M.openTurn(r.mission)?.turnId).toBe('T03');
  });

  it('round 1: sold-out noodles → chicken and rice (not spicy) + water → total 30, pay 50, change 20', () => {
    const m = playRound(M.createMission(DEFAULT_CUSTOMER_CARD));
    const r = M.currentRound(m);
    expect(r.result).toEqual({ ok: true, total: 30, change: 20, failures: [] });
    expect(r.selection).toEqual({ mealId: 'chicken-rice', drinkId: 'bottled-water', heardTotal: 30, payment: 50, heardChange: 20 });
    expect(r.turns.map((t) => t.turnId)).toEqual(['T01', 'T02', 'T03', 'T04', 'T05', 'T06', 'T07', 'T08', 'T09', 'T10', 'T11', 'T12', 'T13']);
    const init = M.initiations(r);
    expect(init.customer).toBeGreaterThanOrEqual(3);
    expect(init.vendor).toBeGreaterThanOrEqual(3);
  });

  it('choosing the spicy curry when the card says "no spicy" sends the customer back to choose again', () => {
    const m = playRound(M.createMission(DEFAULT_CUSTOMER_CARD), { alternative: 'curry-rice' });
    const r = M.currentRound(m);
    expect(r.turns.map((t) => t.turnId).slice(4, 9)).toEqual(['T05', 'T06', 'T07', 'T05', 'T06']);
    expect(r.result?.ok).toBe(true);
    expect(r.selection.mealId).toBe('chicken-rice');
  });

  it('the sold-out meal cannot be chosen as the alternative', () => {
    let m = M.createMission(DEFAULT_CUSTOMER_CARD);
    m = ok(M.briefingNext(ok(M.briefingNext(m))));
    while (M.openTurn(m)!.turnId !== 'T05') {
      const def = turn(M.openTurn(m)!.turnId);
      m = ok(M.markSpoken(m, T));
      m = ok(M.confirm(m, M.expectedValue(M.currentRound(m), def), T)).mission;
    }
    m = ok(M.markSpoken(m, T));
    expect(ok(M.confirm(m, 'noodle-soup', T)).correct).toBe(false);
  });

  it('a personal card with a different budget and drink gives different numbers, still from data', () => {
    const card = cardFromChoices({ ...DEFAULT_CHOICES, backupMealId: 'curry-rice', spice: 'spicy-ok', drinkId: 'orange-juice', budget: 40 });
    const r = M.currentRound(playRound(M.createMission(card)));
    expect(r.result).toEqual({ ok: true, total: 30, change: 10, failures: [] });
    expect(r.selection.mealId).toBe('curry-rice');
  });

  it('both roles are required: one valid round completes one role each, not the mission', () => {
    let m = playRound(M.createMission(DEFAULT_CUSTOMER_CARD));
    expect(m.rolesDone).toEqual({ p1: { customer: true, vendor: false }, p2: { customer: false, vendor: true } });
    expect(m.completedAt).toBeNull();
    expect(M.bothRolesDone(m)).toBe(false);
    m = ok(M.swapRoles(m, DEFAULT_CUSTOMER_CARD));
    expect(M.currentRound(m)).toMatchObject({ round: 2, customer: 'p2', briefing: 'customer' });
    // Swapping keeps round 1 exactly as it was.
    expect(m.rounds[0]!.result?.ok).toBe(true);
    expect(M.swapRoles(m, DEFAULT_CUSTOMER_CARD)).toEqual({ ok: false, error: 'ALREADY_SWAPPED' });
    m = playRound(m);
    expect(M.bothRolesDone(m)).toBe(true);
    expect(m.completedAt).toBe(T);
  });

  it('cannot swap before round 1 is finished', () => {
    expect(M.swapRoles(M.createMission(DEFAULT_CUSTOMER_CARD), DEFAULT_CUSTOMER_CARD)).toEqual({ ok: false, error: 'ROUND_NOT_DONE' });
  });

  it('listener options never mark the right one, and number options are computed from data', () => {
    const m = playRound(M.createMission(DEFAULT_CUSTOMER_CARD));
    const r = M.currentRound(m);
    const totals = M.listenOptions(r, turn('T10'), 10).map((o) => o.value);
    expect(totals).toContain('30');
    expect(totals.length).toBeGreaterThanOrEqual(3);
    const changes = M.listenOptions(r, turn('T12'), 12).map((o) => o.value);
    expect(changes).toContain('20');
    for (const o of M.listenOptions(r, turn('T01'), 1)) expect(Object.keys(o).sort()).toEqual(['label', 'value']);
  });
});
