/**
 * Who owns a piece of Lunch Mission evidence (SWW-DEV-001 STEP 01).
 *
 * - A ROLE (Customer, Vendor) changes every round; it is never a learner identity.
 * - A PLAYER (p1, p2) stays the same person for the whole mission.
 * - The LEARNER is the person whose record lives on this device.
 *
 * One device (pass-and-play): the registered learner creates the room and is
 *   Player 1; Player 2 is a guest partner (classmate, family member, friend)
 *   with no learner record and no name. Two registered learners cannot share
 *   one device in this version.
 * Two devices: each device's learner is the player the server gave it
 *   (`pair.link.me`), which may be p1 or p2.
 *
 * Evidence of the other player's turns is pair-level evidence: it stays in the
 * mission state and in events (with `speaker`), and is never added to this
 * learner's word dimensions, responses, hint count or role results.
 */
import type { Player } from '../learning/mission/mission';

/** On one device the registered learner is always Player 1. */
export const LOCAL_LEARNER: Player = 'p1';

export type PairMode = 'local' | 'realtime';

interface PairLike {
  mission: unknown | null;
  link: { me: Player } | null;
}

/** The player this device's learner is in the current mission, or null if no mission has started. */
export function learnerPlayerOf(pair: PairLike): Player | null {
  if (pair.link) return pair.link.me;
  return pair.mission ? LOCAL_LEARNER : null;
}

export function pairModeOf(pair: PairLike): PairMode | null {
  if (pair.link) return 'realtime';
  return pair.mission ? 'local' : null;
}
