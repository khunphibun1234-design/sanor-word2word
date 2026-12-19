import type { WordId } from '../../missions/map01-canteen/content';
import { itemOption, optionWords } from '../../missions/map01-canteen/transfer';

/**
 * Target words in the sentence frame of a turn (spec §10.3 "used in paired
 * interaction"). Only words that are in the line the SPEAKER says: the item
 * asked for or offered, "spicy" in the spice question (T06), "change" when
 * giving change (T12). The answer to the spice question (T07, "Yes, it is. /
 * No, it isn't.") does not contain "spicy", so it credits nothing (STEP 01).
 * This is an association with a confirmed turn, not checked speech.
 */
export function turnWords(turnId: string, value: string): WordId[] {
  switch (turnId) {
    case 'T03':
    case 'T05':
    case 'T08':
      return optionWords(itemOption(value));
    case 'T06':
      return ['W06'];
    case 'T12':
      return ['W09'];
    default:
      return [];
  }
}
