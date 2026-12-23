/**
 * Stage 7 Transfer (spec §3.4 Stage 7, §11, §13 Reflection). Pure TypeScript.
 *
 * 1. The learner chooses a trusted-partner type, or the classroom activity.
 * 2. They plan a new situation: place, food, drink, budget, what is sold out.
 *    At least TWO details must differ from the Map 01 Lunch Mission
 *    (the partner counts when it is not a classmate).
 * 3. A talk card turns the plan into steps (sentences only on request).
 * 4. After talking, they tick what they did; the partner confirms.
 * 5. Can-do reflection, stored separately from XP and from any score.
 */
import type { WordId } from '../../missions/map01-canteen/content';
import {
  CAN_DO_IDS,
  CAN_DO_LEVELS,
  DRINKS,
  FOODS,
  MAP01_DRINKS,
  MAP01_FOODS,
  MAP01_PARTNER_TYPES,
  MAP01_PLACE,
  MAP01_SOLD_OUT,
  NOTHING_SOLD_OUT,
  PLACES,
  TRANSFER_BUDGETS,
  askPhrase,
  itemOption,
  requestPhrase,
  soldOutLine,
  optionWords,
  type CanDoId,
  type CanDoLevel,
  type PartnerType,
  type TransferBudget,
} from '../../missions/map01-canteen/transfer';

export const MIN_CHANGES = 2;
export const DETAIL_KEYS = ['partner', 'place', 'food', 'drink', 'price', 'available'] as const;
export type DetailKey = (typeof DETAIL_KEYS)[number];

export interface TransferDetails {
  place: string;
  food: string;
  drink: string;
  budget: TransferBudget;
  soldOut: string;
}
/** A neutral starting plan: the Map 01 situation (no changes yet). */
export const START_DETAILS: TransferDetails = { place: MAP01_PLACE, food: 'chicken-rice', drink: 'bottled-water', budget: 50, soldOut: MAP01_SOLD_OUT };

/** The budgets the learner already used in Map 01 (the §4.5 card and their own card). */
export const map01Budgets = (personalBudget: number | null) => new Set([50, ...(personalBudget ? [personalBudget] : [])]);

export function changedDetails(partnerType: PartnerType | null, d: TransferDetails, personalBudget: number | null): DetailKey[] {
  const out: DetailKey[] = [];
  if (partnerType && !MAP01_PARTNER_TYPES.includes(partnerType)) out.push('partner');
  if (d.place !== MAP01_PLACE) out.push('place');
  if (!MAP01_FOODS.includes(d.food)) out.push('food');
  if (!MAP01_DRINKS.includes(d.drink)) out.push('drink');
  if (!map01Budgets(personalBudget).has(d.budget)) out.push('price');
  if (d.soldOut !== MAP01_SOLD_OUT) out.push('available');
  return out;
}

export type PlanError = 'UNKNOWN_DETAIL' | 'SOLD_OUT_IS_YOUR_ORDER' | 'NEED_TWO_CHANGES' | 'NO_PARTNER';
export function checkPlan(partnerType: PartnerType | null, d: TransferDetails, personalBudget: number | null): PlanError[] {
  if (!partnerType) return ['NO_PARTNER'];
  const known =
    PLACES.some((p) => p.id === d.place) &&
    FOODS.some((f) => f.id === d.food) &&
    DRINKS.some((x) => x.id === d.drink) &&
    (TRANSFER_BUDGETS as readonly number[]).includes(d.budget) &&
    (d.soldOut === NOTHING_SOLD_OUT || !!itemOption(d.soldOut));
  if (!known) return ['UNKNOWN_DETAIL'];
  const errors: PlanError[] = [];
  if (d.soldOut === d.food || d.soldOut === d.drink) errors.push('SOLD_OUT_IS_YOUR_ORDER');
  if (changedDetails(partnerType, d, personalBudget).length < MIN_CHANGES) errors.push('NEED_TWO_CHANGES');
  return errors;
}

/** The talk-card steps, in order. `ask-first` appears only when something is sold out. */
export const TRANSFER_FUNCTIONS = ['greet', 'ask-first', 'order-food', 'ask-detail', 'order-drink', 'ask-price', 'pay-thank'] as const;
export type TransferFunction = (typeof TRANSFER_FUNCTIONS)[number];
export const REQUIRED_FUNCTIONS: TransferFunction[] = ['order-food', 'ask-price'];
export const MIN_FUNCTIONS = 4;

export interface TalkStep {
  fn: TransferFunction;
  goal: string;
  goalTh: string;
  /** Your line, with your details in it. Shown only when the learner asks. */
  you: string;
  /** What the partner may say back (for the partner to read). */
  partner: string | null;
  /** Target words in the learner's OWN line (`you`) only. Words that appear only in `partner` are not listed (STEP 01). */
  words: WordId[];
}

/**
 * STEP 02: lines are grammar-aware ("Do you have any sandwiches?", "Sorry, the noodle soup is sold out.",
 * "Can I have a bottle of water, please?"). Steps, required functions and evidence rules are unchanged.
 */
export function talkCard(d: TransferDetails): TalkStep[] {
  const food = itemOption(d.food)!;
  const drink = itemOption(d.drink)!;
  const soldOut = d.soldOut === NOTHING_SOLD_OUT ? null : itemOption(d.soldOut)!;
  const steps: TalkStep[] = [{ fn: 'greet', goal: 'Greet your partner and ask to see the menu.', goalTh: 'ทักทายและขอดูรายการอาหาร', you: 'Hello! Can I see the menu, please?', partner: 'Hello! Here you are.', words: ['W01'] }];
  if (soldOut)
    steps.push({ fn: 'ask-first', goal: `Ask for ${soldOut.phrase}. Your partner says it is sold out.`, goalTh: 'ถามหาของที่หมด แล้วคู่ของคุณบอกว่าหมด', you: `Do you have ${askPhrase(soldOut)}?`, partner: soldOutLine(soldOut), words: optionWords(soldOut) });
  steps.push(
    { fn: 'order-food', goal: `Order ${food.phrase}.`, goalTh: 'สั่งอาหารของคุณ', you: `I’d like ${food.phrase}, please.`, partner: 'OK.', words: optionWords(food) },
    { fn: 'ask-detail', goal: 'Ask if it is spicy.', goalTh: 'ถามว่าเผ็ดไหม', you: 'Is it spicy?', partner: food.spicy ? 'Yes, it is.' : 'No, it isn’t.', words: ['W06'] },
    { fn: 'order-drink', goal: `Order ${drink.phrase}.`, goalTh: 'สั่งเครื่องดื่ม', you: `Can I have ${requestPhrase(drink)}, please?`, partner: 'Sure.', words: optionWords(drink) },
    { fn: 'ask-price', goal: `Ask how much it is, and if ${d.budget} baht is enough.`, goalTh: 'ถามราคา และถามว่าเงินพอไหม', you: `How much is it? Is ${d.budget} baht enough?`, partner: 'It’s ___ baht.', words: ['W10'] },
    { fn: 'pay-thank', goal: 'Pay, get your change, and say thank you.', goalTh: 'จ่ายเงิน รับเงินทอน และขอบคุณ', you: `Here you are. ${d.budget} baht. … Thank you. Goodbye!`, partner: 'Here’s your change.', words: [] },
  );
  return steps;
}

export interface TransferEvidence {
  mode: 'partner' | 'classroom';
  functionsDone: TransferFunction[];
  partnerConfirmed: boolean;
  talkCardUsed: boolean;
  addedAt: string;
}
export type EvidenceError = 'NOT_PLANNED' | 'NEEDS_REQUIRED' | 'TOO_FEW' | 'NOT_CONFIRMED' | 'UNKNOWN_FUNCTION';
export function checkEvidence(steps: readonly TalkStep[], e: { functionsDone: readonly TransferFunction[]; partnerConfirmed: boolean }): EvidenceError[] {
  const offered = new Set(steps.map((s) => s.fn));
  if (e.functionsDone.some((f) => !offered.has(f))) return ['UNKNOWN_FUNCTION'];
  const errors: EvidenceError[] = [];
  if (!REQUIRED_FUNCTIONS.every((f) => e.functionsDone.includes(f))) errors.push('NEEDS_REQUIRED');
  if (new Set(e.functionsDone).size < MIN_FUNCTIONS) errors.push('TOO_FEW');
  if (!e.partnerConfirmed) errors.push('NOT_CONFIRMED');
  return errors;
}
/** Target words the learner used in the steps they did (VocabularyProgress.transferUseObserved). */
export function wordsUsed(steps: readonly TalkStep[], done: readonly TransferFunction[]): WordId[] {
  const s = new Set<WordId>();
  for (const step of steps) if (done.includes(step.fn)) step.words.forEach((w) => s.add(w));
  return [...s].sort();
}

/** Spec §13 Reflection. Kept apart from rewards and from any score. */
export interface Reflection {
  reflectionId: string;
  learnerId: string;
  sessionId: string;
  canDoResponses: Record<CanDoId, CanDoLevel>;
  transferPartnerType: PartnerType;
  changedDetails: DetailKey[];
  learnerComment: string | null;
  submittedAt: string;
}
export type ReflectionError = 'INCOMPLETE' | 'BAD_LEVEL';
export function checkReflection(r: Partial<Record<CanDoId, CanDoLevel>>): ReflectionError[] {
  if (CAN_DO_IDS.some((id) => r[id] === undefined)) return ['INCOMPLETE'];
  if (CAN_DO_IDS.some((id) => !CAN_DO_LEVELS.includes(r[id]!))) return ['BAD_LEVEL'];
  return [];
}

export interface TransferState {
  partnerType: PartnerType | null;
  details: TransferDetails;
  plannedAt: string | null;
  sentencesShown: boolean;
  evidence: TransferEvidence | null;
}
export const emptyTransfer = (): TransferState => ({ partnerType: null, details: START_DETAILS, plannedAt: null, sentencesShown: false, evidence: null });
