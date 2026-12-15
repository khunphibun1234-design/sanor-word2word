/**
 * Paired mission lifecycle (spec §3.4 Stage 6, §4.7, §5; decision D3).
 * Pure TypeScript; the store records evidence around these transitions.
 *
 * round 1 (p1 = Customer with the personal card) → validated → swap →
 * round 2 (p2 = Customer with the spec §4.5 default card) → validated → complete.
 *
 * Per round: briefing (Customer card, then Vendor card, each revealed
 * privately) → turns. Each turn: the speaker may take hints L1–L3 (one step at
 * a time), says it aloud and marks it; the listener confirms what they heard.
 * A wrong confirmation sends the turn back to the speaker; after three wrong
 * confirmations the answer is revealed and the turn closes as "revealed".
 */
import { TURN_ORDER, turn, type Role, type Turn } from '../../missions/map01-canteen/interaction';
import type { WordId } from '../../missions/map01-canteen/content';
import { itemOption, optionWords } from '../../missions/map01-canteen/transfer';
import type { CustomerCard } from '../personalise/personalise';
import { DRINK_IDS, MEAL_IDS, isAvailable, menuItem, total, validateTransaction, type TransactionFailure } from './transaction';

export type Player = 'p1' | 'p2';
export const MAX_HINT = 3;
export const REVEAL_AFTER = 3;

export interface ListenAttempt {
  value: string;
  correct: boolean;
  hintLevel: number;
  at: string;
}
export interface TurnRecord {
  seq: number;
  turnId: string;
  speaker: Role;
  hintLevel: number;
  spokenAt: string | null;
  attempts: ListenAttempt[];
  closed: boolean;
  revealed: boolean;
}
export interface Selection {
  mealId: string | null;
  drinkId: string | null;
  heardTotal: number | null;
  payment: number | null;
  heardChange: number | null;
}
export interface RoundResult {
  ok: boolean;
  total: number | null;
  change: number | null;
  failures: TransactionFailure[];
}
export interface RoundState {
  round: 1 | 2;
  customer: Player;
  card: CustomerCard;
  /** Whose private card is next to be revealed; 'done' once both have seen theirs. */
  briefing: 'customer' | 'vendor' | 'done';
  turns: TurnRecord[];
  selection: Selection;
  result: RoundResult | null;
  completedAt: string | null;
}
export interface MissionState {
  rounds: RoundState[];
  rolesDone: Record<Player, { customer: boolean; vendor: boolean }>;
  completedAt: string | null;
}

export const other = (p: Player): Player => (p === 'p1' ? 'p2' : 'p1');
export const playerFor = (r: RoundState, role: Role): Player => (role === 'customer' ? r.customer : other(r.customer));

const newRound = (round: 1 | 2, customer: Player, card: CustomerCard): RoundState => ({
  round,
  customer,
  card,
  briefing: 'customer',
  turns: [],
  selection: { mealId: null, drinkId: null, heardTotal: null, payment: null, heardChange: null },
  result: null,
  completedAt: null,
});

export function createMission(card: CustomerCard): MissionState {
  return { rounds: [newRound(1, 'p1', card)], rolesDone: { p1: { customer: false, vendor: false }, p2: { customer: false, vendor: false } }, completedAt: null };
}

export const currentRound = (m: MissionState): RoundState => m.rounds[m.rounds.length - 1]!;
const putRound = (m: MissionState, r: RoundState): MissionState => ({ ...m, rounds: [...m.rounds.slice(0, -1), r] });
const pushTurn = (r: RoundState, turnId: string): RoundState => ({
  ...r,
  turns: [...r.turns, { seq: r.turns.length + 1, turnId, speaker: turn(turnId).speaker, hintLevel: 0, spokenAt: null, attempts: [], closed: false, revealed: false }],
});

export type MissionError = 'NOT_IN_BRIEFING' | 'IN_BRIEFING' | 'NO_OPEN_TURN' | 'NOT_SPOKEN' | 'ALREADY_SPOKEN' | 'HINT_MAX' | 'NOT_REVEALABLE' | 'ROUND_NOT_DONE' | 'ROUND_FAILED' | 'ALREADY_SWAPPED' | 'BAD_VALUE';
type R<T = MissionState> = { ok: true; state: T } | { ok: false; error: MissionError };

/** Customer card seen → Vendor card seen → first turn. */
export function briefingNext(m: MissionState): R {
  const r = currentRound(m);
  if (r.briefing === 'done') return { ok: false, error: 'NOT_IN_BRIEFING' };
  if (r.briefing === 'customer') return { ok: true, state: putRound(m, { ...r, briefing: 'vendor' }) };
  return { ok: true, state: putRound(m, pushTurn({ ...r, briefing: 'done' }, TURN_ORDER[0]!)) };
}

export const openTurn = (m: MissionState): TurnRecord | null => {
  const t = currentRound(m).turns.at(-1);
  return t && !t.closed ? t : null;
};
const putTurn = (m: MissionState, t: TurnRecord): MissionState => {
  const r = currentRound(m);
  return putRound(m, { ...r, turns: [...r.turns.slice(0, -1), t] });
};

/** Hints go up one level at a time (L0 → L1 → L2 → L3), never skipping. */
export function requestHint(m: MissionState): R<{ mission: MissionState; level: number }> {
  const t = openTurn(m);
  if (!t) return { ok: false, error: currentRound(m).briefing !== 'done' ? 'IN_BRIEFING' : 'NO_OPEN_TURN' };
  if (t.hintLevel >= MAX_HINT) return { ok: false, error: 'HINT_MAX' };
  const level = t.hintLevel + 1;
  return { ok: true, state: { mission: putTurn(m, { ...t, hintLevel: level }), level } };
}

export function markSpoken(m: MissionState, at: string): R {
  const t = openTurn(m);
  if (!t) return { ok: false, error: 'NO_OPEN_TURN' };
  if (t.spokenAt) return { ok: false, error: 'ALREADY_SPOKEN' };
  return { ok: true, state: putTurn(m, { ...t, spokenAt: at }) };
}

export interface ListenOption {
  value: string;
  label: string;
}

const name = (id: string) => menuItem(id)!.name;
const amounts = (correct: number, deltas: number[]) => [...new Set(deltas.map((d) => correct + d).filter((n) => n >= 0))].sort((a, b) => a - b);

/** The listener's choices for a turn. Nothing marks the right one. */
export function listenOptions(r: RoundState, t: Turn, seq: number): ListenOption[] {
  switch (t.confirm) {
    case 'function': {
      const opts = t.heardOptions!.map((o) => ({ value: o, label: o }));
      const k = seq % opts.length;
      return [...opts.slice(k), ...opts.slice(0, k)];
    }
    case 'first-choice':
    case 'alternative':
      return MEAL_IDS.map((id) => ({ value: id, label: name(id) }));
    case 'availability':
      return [
        { value: 'available', label: 'They have it' },
        { value: 'sold-out', label: 'It is sold out' },
      ];
    case 'spicy-answer':
      return [
        { value: 'spicy', label: 'Yes, it is spicy' },
        { value: 'not-spicy', label: 'No, it is not spicy' },
      ];
    case 'drink':
      return DRINK_IDS.map((id) => ({ value: id, label: name(id) }));
    case 'total': {
      const t0 = total(r.selection.mealId ?? '', r.selection.drinkId ?? '') ?? 0;
      return amounts(t0, [-5, 0, 5, 10]).map((n) => ({ value: String(n), label: `${n} baht` }));
    }
    case 'payment':
      return [20, 40, 50, 60, 100].map((n) => ({ value: String(n), label: `${n} baht` }));
    case 'change': {
      const c = r.card.budget - (r.selection.heardTotal ?? 0);
      return amounts(c, [-5, 0, 5, 10]).map((n) => ({ value: String(n), label: `${n} baht` }));
    }
  }
}

/** The right confirmation, from the cards and the locked menu. For `alternative` any available meal is right; this returns the Customer's plan B if it fits. */
export function expectedValue(r: RoundState, t: Turn): string {
  switch (t.confirm) {
    case 'function':
      return t.heardOptions![0]!;
    case 'first-choice':
      return r.card.firstChoiceMealId;
    case 'availability':
      return isAvailable(r.card.firstChoiceMealId) ? 'available' : 'sold-out';
    case 'alternative': {
      const fits = (id: string) => isAvailable(id) && !(r.card.noSpicy && menuItem(id)!.spicy);
      if (r.card.backupMealId && fits(r.card.backupMealId)) return r.card.backupMealId;
      return MEAL_IDS.find(fits) ?? MEAL_IDS.find(isAvailable)!;
    }
    case 'spicy-answer':
      return menuItem(r.selection.mealId ?? '')?.spicy ? 'spicy' : 'not-spicy';
    case 'drink':
      return r.card.drinkId;
    case 'total':
      return String(total(r.selection.mealId ?? '', r.selection.drinkId ?? ''));
    case 'payment':
      return String(r.card.budget);
    case 'change':
      return String(r.card.budget - (total(r.selection.mealId ?? '', r.selection.drinkId ?? '') ?? 0));
  }
}

function isRight(r: RoundState, t: Turn, value: string): boolean {
  if (t.confirm === 'alternative') return (MEAL_IDS as readonly string[]).includes(value) && isAvailable(value);
  return value === expectedValue(r, t);
}

function applySelection(r: RoundState, t: Turn, value: string): RoundState {
  const s = { ...r.selection };
  if (t.confirm === 'alternative') s.mealId = value;
  if (t.confirm === 'availability' && value === 'available') s.mealId = r.card.firstChoiceMealId;
  if (t.confirm === 'drink') s.drinkId = value;
  if (t.confirm === 'total') s.heardTotal = Number(value);
  if (t.confirm === 'payment') s.payment = Number(value);
  if (t.confirm === 'change') s.heardChange = Number(value);
  return { ...r, selection: s };
}

/** Which turn follows a closed turn (spec §4.7 order, with the two branches). */
function nextTurnId(r: RoundState, closed: Turn): string | null {
  if (closed.id === 'T04' && r.selection.mealId) return 'T06'; // first choice available: no alternative needed
  if (closed.id === 'T07') {
    const meal = menuItem(r.selection.mealId ?? '');
    if (meal?.spicy && r.card.noSpicy) return 'T05'; // too spicy for this customer: choose again
  }
  const i = TURN_ORDER.indexOf(closed.id);
  return TURN_ORDER[i + 1] ?? null;
}

function closeTurn(m: MissionState, t: TurnRecord, value: string, revealed: boolean, at: string): MissionState {
  const def = turn(t.turnId);
  let r = currentRound(m);
  r = { ...r, turns: [...r.turns.slice(0, -1), { ...t, closed: true, revealed }] };
  r = applySelection(r, def, value);
  const next = nextTurnId(r, def);
  // Too spicy for this customer: the meal is put back and chosen again (T05).
  if (next === 'T05') r = { ...r, selection: { ...r.selection, mealId: null } };
  if (next) return putRound(m, pushTurn(r, next));
  // End of round: validate the transaction from data.
  const v = validateTransaction({ budget: r.card.budget, noSpicy: r.card.noSpicy }, { mealId: r.selection.mealId, drinkId: r.selection.drinkId, payment: r.selection.payment, changeGiven: r.selection.heardChange });
  r = { ...r, result: v, completedAt: at };
  let out = putRound(m, r);
  if (v.ok) {
    const c = r.customer;
    const vnd = other(c);
    out = { ...out, rolesDone: { ...out.rolesDone, [c]: { ...out.rolesDone[c], customer: true }, [vnd]: { ...out.rolesDone[vnd], vendor: true } } as MissionState['rolesDone'] };
    if (bothRolesDone(out)) out = { ...out, completedAt: at };
  }
  return out;
}

export function confirm(m: MissionState, value: string, at: string): R<{ mission: MissionState; correct: boolean; record: TurnRecord }> {
  const t = openTurn(m);
  if (!t) return { ok: false, error: 'NO_OPEN_TURN' };
  if (!t.spokenAt) return { ok: false, error: 'NOT_SPOKEN' };
  const r = currentRound(m);
  const def = turn(t.turnId);
  if (!listenOptions(r, def, t.seq).some((o) => o.value === value)) return { ok: false, error: 'BAD_VALUE' };
  const correct = isRight(r, def, value);
  const record: TurnRecord = { ...t, attempts: [...t.attempts, { value, correct, hintLevel: t.hintLevel, at }], spokenAt: correct ? t.spokenAt : null };
  if (correct) return { ok: true, state: { mission: closeTurn(m, record, value, false, at), correct, record } };
  return { ok: true, state: { mission: putTurn(m, record), correct, record } };
}

export const wrongCount = (t: TurnRecord) => t.attempts.filter((a) => !a.correct).length;
export const canReveal = (t: TurnRecord) => !t.closed && wrongCount(t) >= REVEAL_AFTER;

/** After three wrong confirmations: show the answer on the board and close the turn as revealed (feedback ladder step 5). */
export function reveal(m: MissionState, at: string): R<{ mission: MissionState; value: string }> {
  const t = openTurn(m);
  if (!t || !canReveal(t)) return { ok: false, error: 'NOT_REVEALABLE' };
  const value = expectedValue(currentRound(m), turn(t.turnId));
  return { ok: true, state: { mission: closeTurn(m, t, value, true, at), value } };
}

export const bothRolesDone = (m: MissionState) => (['p1', 'p2'] as const).every((p) => m.rolesDone[p].customer && m.rolesDone[p].vendor);

/** Swap roles after a valid round 1. Round 2: the partner is the Customer with the spec §4.5 default card. */
export function swapRoles(m: MissionState, card: CustomerCard): R {
  const r = currentRound(m);
  if (m.rounds.length !== 1) return { ok: false, error: 'ALREADY_SWAPPED' };
  if (!r.result) return { ok: false, error: 'ROUND_NOT_DONE' };
  if (!r.result.ok) return { ok: false, error: 'ROUND_FAILED' };
  return { ok: true, state: { ...m, rounds: [...m.rounds, newRound(2, other(r.customer), card)] } };
}

/** Turn-taking evidence: how often each player initiated (spoke) in a round. */
export function initiations(r: RoundState): Record<Role, number> {
  const out: Record<Role, number> = { customer: 0, vendor: 0 };
  for (const t of r.turns) if (t.closed) out[t.speaker]++;
  return out;
}

/**
 * Target words a correctly confirmed turn used (spec §10.3 "used in paired
 * interaction"). Only words that are really in the sentence: the item asked
 * for or offered, "spicy" in the spice check, "change" when giving change.
 */
export function turnWords(turnId: string, value: string): WordId[] {
  switch (turnId) {
    case 'T03':
    case 'T05':
    case 'T08':
      return optionWords(itemOption(value));
    case 'T06':
    case 'T07':
      return ['W06'];
    case 'T12':
      return ['W09'];
    default:
      return [];
  }
}
