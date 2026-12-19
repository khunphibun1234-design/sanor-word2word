/**
 * Stage 5 Personalise (spec §3.4). The learner's choices become their private
 * Customer mission card for round 1. The locked problem stays: the first choice
 * is always noodle soup, which is sold out (spec §4.4). The learner chooses
 * what they would like instead, their drink, spice preference and budget.
 *
 * Free text (card name, food note) is validated here and only ever rendered
 * as React text (escaped). It never goes into evidence payloads.
 */
import { menuItem, type DrinkId, type MealId } from '../mission/transaction';
import { itemOption, requestPhrase } from '../../missions/map01-canteen/transfer';

export const BUDGETS = [40, 50, 60] as const;
export type Budget = (typeof BUDGETS)[number];
export const SPICE = ['no-spicy', 'spicy-ok'] as const;
export type Spice = (typeof SPICE)[number];
/** The locked first choice (spec §4.5) and the meals a learner may pick as their plan B. */
export const FIRST_CHOICE: MealId = 'noodle-soup';
export type BackupMealId = Exclude<MealId, 'noodle-soup'>;
export const BACKUP_MEALS: readonly BackupMealId[] = ['chicken-rice', 'curry-rice'];

export interface PersonalChoices {
  cardName: string | null;
  backupMealId: BackupMealId;
  drinkId: DrinkId;
  spice: Spice;
  budget: Budget;
  foodNote: string | null;
}

export const DEFAULT_CHOICES: PersonalChoices = { cardName: null, backupMealId: 'chicken-rice', drinkId: 'bottled-water', spice: 'no-spicy', budget: 50, foodNote: null };

/** Letters (any script), spaces, hyphen and apostrophes. */
const NAME_RE = /^[\p{L}\p{M}][\p{L}\p{M} '’-]{0,19}$/u;
const NOTE_RE = /^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} ,.'’-]{0,39}$/u;
/** Reflection comment (Phase 07): a little longer, and ? and ! are allowed. */
const COMMENT_RE = /^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} ,.?!'’-]{0,119}$/u;
const TEXT_RULES = { name: { max: 20, re: NAME_RE }, note: { max: 40, re: NOTE_RE }, comment: { max: 120, re: COMMENT_RE } } as const;

export type TextError = 'TOO_LONG' | 'BAD_CHARACTERS';
export function cleanText(raw: string, kind: keyof typeof TEXT_RULES): { ok: true; value: string | null } | { ok: false; error: TextError } {
  const v = raw.replace(/[\u0000-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim();
  if (!v) return { ok: true, value: null };
  const rule = TEXT_RULES[kind];
  if ([...v].length > rule.max) return { ok: false, error: 'TOO_LONG' };
  if (!rule.re.test(v)) return { ok: false, error: 'BAD_CHARACTERS' };
  return { ok: true, value: v };
}

export type ChoiceError = 'BACKUP_IS_SPICY' | 'UNKNOWN_ITEM' | 'OVER_BUDGET';
/** A plan the mission can actually satisfy: plan B available, matches the spice choice, meal + drink within budget. */
export function checkChoices(c: PersonalChoices): ChoiceError[] {
  const errors: ChoiceError[] = [];
  const meal = menuItem(c.backupMealId);
  const drink = menuItem(c.drinkId);
  if (!meal || !drink || !BACKUP_MEALS.includes(c.backupMealId)) return ['UNKNOWN_ITEM'];
  if (c.spice === 'no-spicy' && meal.spicy) errors.push('BACKUP_IS_SPICY');
  if (meal.priceBaht + drink.priceBaht > c.budget) errors.push('OVER_BUDGET');
  return errors;
}

/** The Customer's private mission card (spec §4.5). No prices and no stock status. */
export interface CustomerCard {
  /** 'hidden': a placeholder for the partner's private card on a two-device view (Phase 09); it holds no real facts. */
  source: 'personal' | 'default' | 'hidden';
  cardName: string | null;
  budget: number;
  noSpicy: boolean;
  firstChoiceMealId: MealId;
  backupMealId: MealId | null;
  drinkId: DrinkId;
  foodNote: string | null;
}

export function cardFromChoices(c: PersonalChoices): CustomerCard {
  return { source: 'personal', cardName: c.cardName, budget: c.budget, noSpicy: c.spice === 'no-spicy', firstChoiceMealId: FIRST_CHOICE, backupMealId: c.backupMealId, drinkId: c.drinkId, foodNote: c.foodNote };
}

/** Spec §4.5 default Customer card, used for the partner's Customer round. Drink: bottled water (spec §4.4 default purchase). */
export const DEFAULT_CUSTOMER_CARD: CustomerCard = { source: 'default', cardName: null, budget: 50, noSpicy: true, firstChoiceMealId: FIRST_CHOICE, backupMealId: null, drinkId: 'bottled-water', foodNote: null };

/** Two personalised sentences for the card (spec §11 "personalised sentence"), built from the locked patterns. */
export function personalSentences(c: PersonalChoices): string[] {
  const meal = menuItem(c.backupMealId)!.name.toLowerCase();
  // STEP 02: "Can I have bottled water?" → "Can I have a bottle of water, please?" (W04 is uncountable; same polite
  // form as P01). The quantity phrase comes from the Transfer drink list, so the two stages model the same English.
  const drinkOpt = itemOption(c.drinkId);
  const drink = drinkOpt ? requestPhrase(drinkOpt) : menuItem(c.drinkId)!.name.toLowerCase();
  return [`I’d like ${meal}, please.`, `Can I have ${drink}, please?`];
}

/** Stands in for a card this device must not see (spec §8.3 role privacy). Never rendered: a device only renders its own role's card. */
export const HIDDEN_CARD: CustomerCard = { source: 'hidden', cardName: null, budget: 0, noSpicy: false, firstChoiceMealId: FIRST_CHOICE, backupMealId: null, drinkId: 'bottled-water', foodNote: null };
