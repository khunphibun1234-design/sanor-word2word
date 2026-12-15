/**
 * Motivation rewards (spec §11). XP is never used as learning evidence and is
 * never reduced for using accessibility support (audio, transcripts, list mode).
 */
export const XP = {
  /** First answered prediction at a new clue. */
  encounterClue: 5,
  encounterComplete: 10,
  noticeComplete: 30,
  /** Retrieve item / Build sentence: full XP when right first time without a hint. */
  practiceFull: 10,
  /** Right after a hint, retry or model: reduced XP (Gate 01 default 50%). Accessibility support never reduces XP. */
  practiceReduced: 5,
  retrieveComplete: 20,
  buildComplete: 20,
  /** Personal mission card with personalised sentences. */
  missionCard: 10,
  personaliseComplete: 20,
  /** Each speaking turn the listener confirmed; a turn closed by showing the answer still earns a little. */
  speakingTurn: 3,
  speakingTurnRevealed: 1,
  interactComplete: 30,
  /** Transfer challenge evidence (the classroom activity earns the same). */
  transferEvidence: 30,
  reflection: 20,
} as const;
