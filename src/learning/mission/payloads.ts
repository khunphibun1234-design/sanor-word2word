/**
 * Private role payloads (spec §4.5, §4.6, §8.3 "each device receives only its
 * authorised private role payload"). These are the only objects a role card
 * renders. Tests check that the Customer payload has no prices or stock, and
 * the Vendor payload has no preference, first choice or budget.
 */
import { MENU } from './transaction';
import type { CustomerCard } from '../personalise/personalise';
import { menuItem } from './transaction';

export interface CustomerPayload {
  role: 'customer';
  cardName: string | null;
  budget: number;
  wants: 'one meal and one drink';
  noSpicy: boolean;
  firstChoice: string;
  planB: string | null;
  drink: string;
  foodNote: string | null;
  /** Task list from spec §4.5. */
  steps: string[];
}

export interface VendorPayload {
  role: 'vendor';
  menu: { id: string; name: string; kind: 'meal' | 'drink'; priceBaht: number; spicy: boolean; soldOut: boolean }[];
  /** How to work out the total and change; never the customer's numbers. */
  howTo: string[];
}

export function customerPayload(card: CustomerCard): CustomerPayload {
  const name = (id: string) => menuItem(id)!.name;
  return {
    role: 'customer',
    cardName: card.cardName,
    budget: card.budget,
    wants: 'one meal and one drink',
    noSpicy: card.noSpicy,
    firstChoice: name(card.firstChoiceMealId),
    planB: card.backupMealId ? name(card.backupMealId) : null,
    drink: name(card.drinkId),
    foodNote: card.foodNote,
    steps: ['Greet the vendor.', 'Ask for your first choice.', 'If it is sold out, choose another meal.', 'Check that it is not too spicy for you.', 'Order your drink.', 'Ask how much it is.', `Pay with ${card.budget} baht.`, 'Check your change.'],
  };
}

export function vendorPayload(): VendorPayload {
  return {
    role: 'vendor',
    menu: MENU.map((m) => ({ id: m.id, name: m.name, kind: m.kind, priceBaht: m.priceBaht, spicy: m.spicy, soldOut: m.soldOutDuringMission })),
    howTo: ['Total = meal price + drink price.', 'Change = money from the customer − total.'],
  };
}
