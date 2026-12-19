/**
 * Map 01 provisional learner-support bands (owner decision 01, SWW-DEV-001A §3).
 *
 * FORMATIVE ONLY: used to suggest extra practice. Not a validated research criterion, not a CEFR level,
 * not a diagnosis, label or grade. A learner is never blocked, and never loses access, XP or stars,
 * because of a band or because they asked for help.
 *
 * To change the rule later, edit this file only: `minPercent` is the lowest share of the map's target
 * words answered right on the FIRST attempt WITHOUT help for each band (checked from the top);
 * `practicePercent` is the threshold below which more practice is suggested. The bands are percentages
 * so the same rule works for a map with a different number of words. Bump `ruleId` when changing them,
 * so reports can say which rule was used.
 */
import { WORD_IDS } from './content';
import type { SupportRule } from '../../learning/support/supportStatus';

export const MAP01_SUPPORT_RULE: SupportRule = {
  ruleId: 'map01-provisional-v1',
  totalWords: WORD_IDS.length, // 10 unique target words (never the 15 practice items)
  practicePercent: 80,
  bands: [
    { status: 'highly-independent', minPercent: 90 }, // 9–10 of 10
    { status: 'independent', minPercent: 80 }, // 8
    { status: 'developing', minPercent: 60 }, // 6–7
    { status: 'needs-support', minPercent: 40 }, // 4–5
    { status: 'needs-more-support', minPercent: 0 }, // 0–3
  ],
};
