/**
 * Runtime schemas for stored state (spec §13). Phase 02 defines the entities
 * the shell needs (LearnerProfile, LearningSession, cycle, rewards, settings).
 * Later phases add the remaining §13 entities to this file and bump
 * SCHEMA_VERSION with a migration in storage/persist.ts.
 */
import { z } from 'zod';
import { STAGES } from '../learning/cycle/wordLinkLife';
import { REVIEW_STEPS } from '../learning/review/scheduler';
import { DETAIL_KEYS, TRANSFER_FUNCTIONS } from '../learning/transfer/transfer';
import { CAN_DO_LEVELS, PARTNER_TYPES, TRANSFER_BUDGETS } from '../missions/map01-canteen/transfer';
import { WORD_IDS } from '../missions/map01-canteen/content';
import { TRANSACTION_FAILURES } from '../learning/mission/transaction';
import { HISTORY_COVERAGES } from '../learning/mission/history';
import { CONSENT_STATUSES, EVIDENCE_MODES, MAX_EVIDENCE, PEER_CHECK_IDS, type PeerCheckId } from '../assessment/speakingEvidence';

/** v2 (Phase 04): adds `encounter` and `vocabulary`. v3 (Phase 05): adds `retrieve`, `build`, `responses` and mastery dimensions. v4 (Phase 06): adds `personalise` and `pair`. v5/v6: transfer, review, speaking. v7 (Phase 09): adds `pair.link` (two-device room). v8 (STEP 01): evidence audit, unaided first answers. v9 (STEP 01.1): mission attempt history. v10 (STEP 01.2): retention-aware history coverage and `pair.historyRetired`. */
export const SCHEMA_VERSION = 10;

const isoDate = z.iso.datetime();

/** Display names stay on this device. Strip control characters, cap length. */
export const displayNameSchema = z
  .string()
  .transform((s) => s.replace(/[\u0000-\u001F\u007F]/g, '').trim())
  .pipe(z.string().max(30));

export const learnerProfileSchema = z.object({
  learnerId: z.uuid(),
  displayName: displayNameSchema.optional(),
  classCode: z.string().max(20).optional(),
  studentNumber: z.string().max(10).optional(),
  languageLevel: z.enum(['A1', 'A2', 'unspecified']),
  createdAt: isoDate,
  updatedAt: isoDate,
});
export type LearnerProfile = z.infer<typeof learnerProfileSchema>;

export const stageIdSchema = z.enum(STAGES);

export const learningSessionSchema = z.object({
  sessionId: z.uuid(),
  learnerId: z.uuid(),
  mapId: z.literal('map01-canteen'),
  appVersion: z.string(),
  contentVersion: z.string(),
  startedAt: isoDate,
  completedAt: isoDate.optional(),
  deviceCategory: z.enum(['phone', 'tablet', 'desktop', 'unknown']),
  offlineMode: z.boolean(),
  currentStage: stageIdSchema,
});
export type LearningSession = z.infer<typeof learningSessionSchema>;

export const cycleStateSchema = z.object({
  current: stageIdSchema,
  completed: z.partialRecord(stageIdSchema, isoDate),
  mapCompleted: z.boolean(),
});

/** Rewards are motivation only, never assessment evidence (spec §11). */
export const rewardsSchema = z.object({
  xp: z.number().int().min(0),
  stars: z.number().int().min(0).max(3),
  badges: z.array(z.string()),
});
export type Rewards = z.infer<typeof rewardsSchema>;

export const settingsSchema = z.object({
  audioMuted: z.boolean(),
  /** 'system' follows prefers-reduced-motion. */
  reducedMotion: z.enum(['system', 'on', 'off']),
  highContrast: z.boolean(),
  textSize: z.enum(['normal', 'large']),
  tutorialSeen: z.boolean(),
});
export type Settings = z.infer<typeof settingsSchema>;

const wordIdSchema = z.enum(WORD_IDS);

/** Encounter clue explored: opened, then a meaning prediction (or "unsure"). */
export const clueRecordSchema = z.object({
  viewedAt: isoDate,
  prediction: z.union([wordIdSchema, z.literal('unsure')]).nullable(),
  predictedAt: isoDate.nullable(),
});
export const encounterStateSchema = z.object({ clues: z.partialRecord(wordIdSchema, clueRecordSchema) });

/** Spec §13 VocabularyProgress, plus Notice exposure fields (cardOpenedCount, exampleViewed, exposedAt). */
export const vocabularyProgressSchema = z.object({
  learnerId: z.uuid(),
  wordId: wordIdSchema,
  meaningViewed: z.boolean(),
  cardOpenedCount: z.number().int().min(0),
  audioPlayedCount: z.number().int().min(0),
  exampleViewed: z.boolean(),
  exposedAt: isoDate.nullable(),
  firstRetrievalCorrect: z.boolean().nullable(),
  firstRetrievalUnaided: z.boolean().nullable(),
  latestRetrievalCorrect: z.boolean().nullable(),
  retrievalAttempts: z.number().int().min(0),
  sentenceUseCount: z.number().int().min(0),
  interactionUseObserved: z.boolean(),
  transferUseObserved: z.boolean(),
  lastReviewedAt: isoDate.nullable(),
  nextReviewAt: isoDate.nullable(),
  /** Spec §10.3 dimensions, set only by an unaided first-attempt success of the matching item type. Never "mastered". */
  meaningRecognised: z.boolean(),
  audioRecognised: z.boolean(),
  formRetrieved: z.boolean(),
  /** Spec §10.3 "retained after delay": right on the first attempt in a review a day or more later (Phase 07). */
  retainedAfterDelay: z.boolean(),
});
export type VocabularyProgressRecord = z.infer<typeof vocabularyProgressSchema>;

const attemptSchema = z.object({
  value: z.string().max(40),
  correct: z.boolean(),
  hintLevel: z.number().int().min(0).max(3),
  afterModel: z.boolean(),
  responseTimeMs: z.number().int().min(0),
  at: isoDate,
});
const retrievalTypeSchema = z.enum(['meaning-to-word', 'typed-recall', 'word-to-meaning', 'word-to-object', 'audio-to-word', 'cloze']);
export const retrieveStateSchema = z.object({
  round: z.number().int().min(1),
  seed: z.number().int().min(0),
  items: z.array(z.object({ id: z.string(), wordId: wordIdSchema, type: retrievalTypeSchema, options: z.array(wordIdSchema), revisit: z.boolean() })),
  index: z.number().int().min(0),
  records: z.record(
    z.string(),
    z.object({ startedAt: isoDate.nullable(), hintLevel: z.number().int().min(0), attempts: z.array(attemptSchema), closed: z.boolean(), audioFallback: z.boolean() }),
  ),
  finishedAt: isoDate.nullable(),
});
export const buildStateSchema = z.object({
  queue: z.array(z.string()),
  index: z.number().int().min(0),
  records: z.record(
    z.string(),
    z.object({ taskId: z.string(), pass: z.number().int().min(1), startedAt: isoDate.nullable(), hintLevel: z.number().int().min(0), attempts: z.array(attemptSchema), closed: z.boolean() }),
  ),
  finishedAt: isoDate.nullable(),
  bankOrder: z.record(z.string(), z.array(z.string())),
});
/** Spec §13 ActivityResponse. responseValue is an option id, token ids or a normalised a–z word; never free personal text. */
export const activityResponseSchema = z.object({
  responseId: z.uuid(),
  sessionId: z.uuid(),
  activityId: z.string(),
  attemptNumber: z.number().int().min(1),
  responseValue: z.string().max(40),
  correct: z.boolean(),
  hintLevel: z.number().int().min(0),
  responseTimeMs: z.number().int().min(0),
  createdAt: isoDate,
});
export type ActivityResponse = z.infer<typeof activityResponseSchema>;
export const MAX_RESPONSES = 600;

const mealIdSchema = z.enum(['chicken-rice', 'curry-rice', 'noodle-soup']);
const drinkIdSchema = z.enum(['bottled-water', 'orange-juice']);
/** Free text a learner typed: kept on this device only, never in evidence. Re-checked on load. */
const cardTextSchema = z.string().max(40).regex(/^[\p{L}\p{M}\p{N} ,.'’-]*$/u).nullable();
export const personalChoicesSchema = z.object({
  cardName: cardTextSchema,
  backupMealId: z.enum(['chicken-rice', 'curry-rice']),
  drinkId: drinkIdSchema,
  spice: z.enum(['no-spicy', 'spicy-ok']),
  budget: z.union([z.literal(40), z.literal(50), z.literal(60)]),
  foodNote: cardTextSchema,
});
export const personaliseStateSchema = z.object({ choices: personalChoicesSchema.nullable(), cardGeneratedAt: isoDate.nullable() });

const customerCardSchema = z.object({
  source: z.enum(['personal', 'default', 'hidden']),
  cardName: cardTextSchema,
  budget: z.number().int().nonnegative(),
  noSpicy: z.boolean(),
  firstChoiceMealId: mealIdSchema,
  backupMealId: mealIdSchema.nullable(),
  drinkId: drinkIdSchema,
  foodNote: cardTextSchema,
});
const playerSchema = z.enum(['p1', 'p2']);
const turnRecordSchema = z.object({
  seq: z.number().int().min(1),
  turnId: z.string().regex(/^T\d{2}$/),
  speaker: z.enum(['customer', 'vendor']),
  hintLevel: z.number().int().min(0).max(3),
  spokenAt: isoDate.nullable(),
  attempts: z.array(z.object({ value: z.string().max(40), correct: z.boolean(), hintLevel: z.number().int().min(0).max(3), at: isoDate })),
  closed: z.boolean(),
  revealed: z.boolean(),
});
const roundSchema = z.object({
  round: z.union([z.literal(1), z.literal(2)]),
  customer: playerSchema,
  card: customerCardSchema,
  briefing: z.enum(['customer', 'vendor', 'done']),
  turns: z.array(turnRecordSchema),
  selection: z.object({ mealId: z.string().nullable(), drinkId: z.string().nullable(), heardTotal: z.number().nullable(), payment: z.number().nullable(), heardChange: z.number().nullable() }),
  result: z.object({ ok: z.boolean(), total: z.number().nullable(), change: z.number().nullable(), failures: z.array(z.enum(TRANSACTION_FAILURES)) }).nullable(),
  completedAt: isoDate.nullable(),
});
export const missionStateSchema = z.object({
  rounds: z.array(roundSchema).min(1).max(2),
  rolesDone: z.object({ p1: z.object({ customer: z.boolean(), vendor: z.boolean() }), p2: z.object({ customer: z.boolean(), vendor: z.boolean() }) }),
  completedAt: isoDate.nullable(),
});
/** Spec §13 PairRoom. No names, no raw token: only the token's hash. */
export const pairRoomSchema = z.object({
  roomId: z.uuid(),
  visibleCode: z.string().regex(/^[A-Z2-9]{6}$/),
  internalTokenHash: z.string().regex(/^[0-9a-f]{64}$/),
  mapId: z.literal('map01-canteen'),
  mode: z.enum(['local', 'realtime']),
  status: z.enum(['open', 'paired', 'closed']),
  hostParticipantId: z.uuid(),
  guestParticipantId: z.uuid().nullable(),
  createdAt: isoDate,
  expiresAt: isoDate,
  joinFailures: z.number().int().min(0),
  lockedUntil: isoDate.nullable(),
});
/**
 * Phase 09: this device's link to a server-owned two-device room. No code, no
 * join token and no partner data: only the room id, this device's player slot
 * and the last view version (the code and token stay in memory only).
 */
export const pairLinkSchema = z.object({
  roomId: z.uuid(),
  me: playerSchema,
  status: z.enum(['open', 'paired', 'closed']),
  closedReason: z.enum(['expired', 'join-timeout', 'idle', 'left', 'completed']).nullable(),
  version: z.number().int().min(0),
  expiresAt: isoDate,
  ready: z.object({ p1: z.boolean(), p2: z.boolean() }),
});
/**
 * STEP 01.1 (schema v9): summary of a FINISHED or LEFT Lunch Mission attempt (one room). Counts and codes
 * for the learner's own player only; the partner's hints are kept apart. No names, no free text.
 */
export const missionAttemptSummarySchema = z.object({
  attemptId: z.string().min(1).max(64),
  mode: z.enum(['local', 'realtime']),
  learnerPlayer: playerSchema,
  status: z.enum(['completed', 'abandoned']),
  startedAt: isoDate.nullable(),
  endedAt: isoDate.nullable(),
  roundsPlayed: z.number().int().min(1).max(2),
  roles: z.object({ customer: z.boolean(), vendor: z.boolean() }),
  learnerTurns: z.number().int().min(0).max(40),
  learnerTurnsUnderstood: z.number().int().min(0).max(40),
  learnerTurnsUnaided: z.number().int().min(0).max(40),
  learnerHints: z.number().int().min(0).max(200),
  partnerHints: z.number().int().min(0).max(200),
  wordsCredited: z.array(wordIdSchema).max(10),
});
export const pairStateSchema = z.object({
  room: pairRoomSchema.nullable(),
  mission: missionStateSchema.nullable(),
  link: pairLinkSchema.nullable(),
  /** Earlier mission attempts, oldest first (max 20; the first one is always kept). */
  history: z.array(missionAttemptSummarySchema).max(20),
  /**
   * 'complete' = every attempt since history began is stored in detail; 'truncated' = the retention cap removed some
   * summaries (their counts are in `historyRetired`); 'earlier-attempts-unknown' = learner updated from schema ≤ 8, an
   * attempt replaced before then cannot be recovered; 'truncated-and-earlier-attempts-unknown' = both.
   */
  historyCoverage: z.enum(HISTORY_COVERAGES),
  /** STEP 01.2: lifetime totals of attempts removed by the retention cap; null = unknown (see the v9 → v10 migration). */
  historyRetired: z
    .object({
      attempts: z.number().int().min(0),
      completed: z.number().int().min(0),
      abandoned: z.number().int().min(0),
      learnerHints: z.number().int().min(0),
      partnerHints: z.number().int().min(0),
      roles: z.object({ customer: z.boolean(), vendor: z.boolean() }),
    })
    .refine((r) => r.completed + r.abandoned === r.attempts, 'retired completed + abandoned must equal retired attempts')
    .nullable(),
});

/** Stage 7 Transfer (Phase 07). Choices are ids and numbers only. */
const transferFunctionSchema = z.enum(TRANSFER_FUNCTIONS);
export const transferStateSchema = z.object({
  partnerType: z.enum(PARTNER_TYPES).nullable(),
  details: z.object({ place: z.string().max(32), food: z.string().max(32), drink: z.string().max(32), budget: z.union(TRANSFER_BUDGETS.map((b) => z.literal(b))), soldOut: z.string().max(32) }),
  plannedAt: isoDate.nullable(),
  sentencesShown: z.boolean(),
  evidence: z
    .object({ mode: z.enum(['partner', 'classroom']), functionsDone: z.array(transferFunctionSchema), partnerConfirmed: z.boolean(), talkCardUsed: z.boolean(), addedAt: isoDate })
    .nullable(),
});
const canDoLevelSchema = z.enum(CAN_DO_LEVELS);
/** Spec §13 Reflection, stored apart from rewards and scores. The comment stays on this device. */
export const reflectionSchema = z.object({
  reflectionId: z.uuid(),
  learnerId: z.uuid(),
  sessionId: z.uuid(),
  canDoResponses: z.object({ cd0: canDoLevelSchema, cd1: canDoLevelSchema, cd2: canDoLevelSchema, cd3: canDoLevelSchema, cd4: canDoLevelSchema, cd5: canDoLevelSchema }),
  transferPartnerType: z.enum(PARTNER_TYPES),
  changedDetails: z.array(z.enum(DETAIL_KEYS)),
  learnerComment: z.string().max(120).regex(/^[\p{L}\p{M}\p{N} ,.?!'’-]*$/u).nullable(),
  submittedAt: isoDate,
});
const dayKeySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const reviewStepSchema = z.enum(REVIEW_STEPS);
export const reviewStateSchema = z.object({
  words: z.partialRecord(
    wordIdSchema,
    z.object({ wordId: wordIdSchema, step: reviewStepSchema.nullable(), dueOn: dayKeySchema.nullable(), lastReviewedAt: isoDate.nullable(), reviews: z.array(z.object({ step: reviewStepSchema, at: isoDate, correct: z.boolean().nullable() })) }),
  ),
  /** The review session in progress (same shape as a retrieval set), if any. */
  session: retrieveStateSchema.nullable(),
  sessionStep: z.object({ round: z.number().int().min(0) }),
});

/** Spec §13 SpeakingEvidence (Phase 08). Recordings are referenced as "local:<id>" (IndexedDB on this device); never a URL. */
export const speakingEvidenceSchema = z.object({
  evidenceId: z.uuid(),
  learnerId: z.uuid(),
  sessionId: z.uuid(),
  mode: z.enum(EVIDENCE_MODES),
  consentStatus: z.enum(CONSENT_STATUSES),
  localOrRemoteReference: z.string().regex(/^local:[0-9a-f-]{36}$/).nullable(),
  durationSeconds: z.number().int().min(0).max(60).nullable(),
  peerChecks: z.array(z.enum(PEER_CHECK_IDS as [PeerCheckId, ...PeerCheckId[]])),
  selfConfirmed: z.boolean(),
  submittedAt: isoDate,
  deletedAt: isoDate.nullable(),
});
export const speakingStateSchema = z.object({
  recordingConsent: z.enum(['not-asked', 'granted', 'refused']),
  consentAt: isoDate.nullable(),
  evidence: z.array(speakingEvidenceSchema).max(MAX_EVIDENCE),
  showNameToTeacher: z.boolean(),
});

export const appStateSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  appVersion: z.string(),
  contentVersion: z.string(),
  learner: learnerProfileSchema.nullable(),
  session: learningSessionSchema.nullable(),
  briefingAcknowledged: z.boolean(),
  cycle: cycleStateSchema,
  rewards: rewardsSchema,
  settings: settingsSchema,
  encounter: encounterStateSchema,
  vocabulary: z.partialRecord(wordIdSchema, vocabularyProgressSchema),
  retrieve: retrieveStateSchema.nullable(),
  build: buildStateSchema.nullable(),
  responses: z.array(activityResponseSchema).max(MAX_RESPONSES),
  personalise: personaliseStateSchema,
  pair: pairStateSchema,
  transfer: transferStateSchema,
  reflections: z.array(reflectionSchema).max(20),
  review: reviewStateSchema,
  speaking: speakingStateSchema,
  /**
   * STEP 01 (schema v8): present only on a state migrated from v7 or earlier. Says which evidence the
   * migration re-derived from stored records and which legacy values it could not verify. Absent on a
   * state created at v8 or later, where every value was recorded under the corrected rules.
   */
  evidenceAudit: z
    .object({
      migratedFromSchema: z.number().int().min(1),
      migratedAt: isoDate,
      firstUnaided: z.enum(['derived', 'partly-unknown', 'none']),
      interactionUse: z.enum(['recomputed', 'legacy-unverified', 'none']),
      transferUse: z.enum(['recomputed', 'legacy-unverified', 'none']),
    })
    .optional(),
});
export type AppState = z.infer<typeof appStateSchema>;
