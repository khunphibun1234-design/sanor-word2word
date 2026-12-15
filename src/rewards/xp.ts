/**
 * Motivation rewards (spec §11). XP is never used as learning evidence and is
 * never reduced for using accessibility support (audio, transcripts, list mode).
 */
export const XP = {
  /** First answered prediction at a new clue. */
  encounterClue: 5,
  encounterComplete: 10,
  noticeComplete: 30,
} as const;
