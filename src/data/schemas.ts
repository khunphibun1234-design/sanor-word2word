/**
 * Runtime schemas for stored state (spec §13). Phase 02 defines the entities
 * the shell needs (LearnerProfile, LearningSession, cycle, rewards, settings).
 * Later phases add the remaining §13 entities to this file and bump
 * SCHEMA_VERSION with a migration in storage/persist.ts.
 */
import { z } from 'zod';
import { STAGES } from '../learning/cycle/wordLinkLife';
import { WORD_IDS } from '../missions/map01-canteen/content';

/** v2 (Phase 04): adds `encounter` and `vocabulary`. */
export const SCHEMA_VERSION = 2;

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
});
export type VocabularyProgressRecord = z.infer<typeof vocabularyProgressSchema>;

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
});
export type AppState = z.infer<typeof appStateSchema>;
