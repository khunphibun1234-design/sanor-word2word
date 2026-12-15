/**
 * Lunch transaction rules (spec §4.4, §4.7). Every total and change shown in
 * the app comes from these functions and the locked menu data; no component
 * hard-codes "30" or "20".
 */
import { MAP01_CONTENT, type MenuItem } from '../../missions/map01-canteen/content';

export type MealId = 'chicken-rice' | 'curry-rice' | 'noodle-soup';
export type DrinkId = 'bottled-water' | 'orange-juice';
export const MEAL_IDS: readonly MealId[] = ['chicken-rice', 'curry-rice', 'noodle-soup'];
export const DRINK_IDS: readonly DrinkId[] = ['bottled-water', 'orange-juice'];

export const MENU: readonly MenuItem[] = MAP01_CONTENT.menu;
export const menuItem = (id: string): MenuItem | undefined => MENU.find((m) => m.id === id);
export const isMealId = (id: string): id is MealId => (MEAL_IDS as readonly string[]).includes(id);
export const isDrinkId = (id: string): id is DrinkId => (DRINK_IDS as readonly string[]).includes(id);

/** Stock during the mission: an item is available unless the locked data marks it sold out. */
export const isAvailable = (id: string): boolean => {
  const m = menuItem(id);
  return !!m && !m.soldOutDuringMission;
};
export const availableMeals = (): MealId[] => MEAL_IDS.filter(isAvailable);

export function total(mealId: string, drinkId: string): number | null {
  const meal = menuItem(mealId);
  const drink = menuItem(drinkId);
  if (!meal || meal.kind !== 'meal' || !drink || drink.kind !== 'drink') return null;
  return meal.priceBaht + drink.priceBaht;
}

export function change(payment: number, amount: number): number | null {
  if (!Number.isInteger(payment) || !Number.isInteger(amount) || payment < amount) return null;
  return payment - amount;
}

export interface CustomerNeeds {
  budget: number;
  noSpicy: boolean;
}
export interface Transaction {
  mealId: string | null;
  drinkId: string | null;
  payment: number | null;
  changeGiven: number | null;
}

export const TRANSACTION_FAILURES = ['NO_MEAL', 'MEAL_UNKNOWN', 'MEAL_SOLD_OUT', 'MEAL_SPICY', 'NO_DRINK', 'DRINK_UNKNOWN', 'OVER_BUDGET', 'PAYMENT_MISSING', 'PAYMENT_SHORT', 'CHANGE_WRONG'] as const;
export type TransactionFailure = (typeof TRANSACTION_FAILURES)[number];

/** Validate the final purchase from data (spec §4.7). Returns every rule that fails. */
export function validateTransaction(needs: CustomerNeeds, t: Transaction): { ok: boolean; total: number | null; change: number | null; failures: TransactionFailure[] } {
  const failures: TransactionFailure[] = [];
  const meal = t.mealId ? menuItem(t.mealId) : undefined;
  const drink = t.drinkId ? menuItem(t.drinkId) : undefined;
  if (!t.mealId) failures.push('NO_MEAL');
  else if (!meal || meal.kind !== 'meal') failures.push('MEAL_UNKNOWN');
  else {
    if (meal.soldOutDuringMission) failures.push('MEAL_SOLD_OUT');
    if (needs.noSpicy && meal.spicy) failures.push('MEAL_SPICY');
  }
  if (!t.drinkId) failures.push('NO_DRINK');
  else if (!drink || drink.kind !== 'drink') failures.push('DRINK_UNKNOWN');
  const sum = meal?.kind === 'meal' && drink?.kind === 'drink' ? meal.priceBaht + drink.priceBaht : null;
  if (sum !== null && sum > needs.budget) failures.push('OVER_BUDGET');
  let ch: number | null = null;
  if (t.payment === null) failures.push('PAYMENT_MISSING');
  else if (sum !== null) {
    ch = change(t.payment, sum);
    if (ch === null) failures.push('PAYMENT_SHORT');
    else if (t.changeGiven !== ch) failures.push('CHANGE_WRONG');
  }
  return { ok: failures.length === 0, total: sum, change: ch, failures };
}
