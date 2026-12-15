/**
 * Runtime schemas for stored state (spec §13). Phase 02 defines the entities
 * the shell needs (LearnerProfile, LearningSession, cycle, rewards, settings).
 * Later phases add the remaining §13 entities to this file and bump
 * SCHEMA_VERSION with a migration in storage/persist.ts.
 */
import { z } from 'zod';
import { STAGES } from '../learning/cycle/wordLinkLife';
import { WORD_IDS } from '../missions/map01-canteen/content';

/** v2 (Phase 04): adds `encounter` and `vocabulary`. v3 (Phase 05): adds `retrieve`, `build`, `responses` and mastery dimensions. */
export const SCHEMA_VERSION = 3;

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
});
export type AppState = z.infer<typeof appStateSchema>;
