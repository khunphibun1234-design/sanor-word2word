import type { WordId } from '../../missions/map01-canteen/content';
import { itemOption, optionWords } from '../../missions/map01-canteen/transfer';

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
