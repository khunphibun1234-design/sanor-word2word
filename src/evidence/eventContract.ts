/**
 * Event and evidence contract (spec §14). Every meaningful learning event has
 * the same envelope; `eventName` is a closed list taken from spec §3.4 (plus
 * the stage names that later phases use), so a typo cannot create a new kind
 * of evidence.
 *
 * Privacy (spec §14, §17): payload values are short codes, ids, numbers and
 * booleans only. No display names, no free text, no audio, no room tokens.
 * `payloadSchema` enforces this shape for every event.
 */
import { z } from 'zod';
import { STAGES } from '../learning/cycle/wordLinkLife';

export const EVIDENCE_EVENT_NAMES = [
  // Stage 1 Encounter
  'encounter_started',
  'scene_clue_viewed',
  'prior_word_prediction',
  'encounter_completed',
  // Stage 2 Notice
  'word_card_opened',
  'word_audio_played',
  'word_example_viewed',
  'notice_completed',
  // Stage 3 Retrieve (Phase 05)
  'retrieval_item_started',
  'retrieval_answered',
  'retrieval_feedback_viewed',
  'retrieval_retried',
  'retrieve_completed',
  // Stage 4 Build (Phase 05)
  'sentence_task_started',
  'token_selected',
  'sentence_submitted',
  'sentence_feedback_viewed',
  'build_completed',
  // Stage 5 Personalise (Phase 06)
  'profile_choice_changed',
  'mission_card_generated',
  'personalise_completed',
  // Stage 6 Interact (Phase 06)
  'pair_room_created',
  'pair_joined',
  'role_assigned',
  'speaking_turn_marked',
  'hint_requested',
  'role_completed',
  'roles_swapped',
  'mission_result_submitted',
  'interact_completed',
  // Two-device pairing (Phase 09): why a server room closed (a code only).
  'pair_room_closed',
  // Stage 7 Transfer (Phase 07)
  'transfer_partner_selected',
  'transfer_details_changed',
  'transfer_evidence_added',
  'can_do_reflected',
  'review_scheduled',
  'map_completed',
  // Speaking evidence and report (Phase 08). Not in spec §3.4, which names no events for them.
  'recording_consent_changed',
  'speaking_evidence_added',
  'speaking_evidence_deleted',
  'learning_report_exported',
  // STEP 01.1: a Lunch Mission attempt (one room) was kept in the history before a new one started.
  'mission_attempt_archived',
] as const;
export type EvidenceEventName = (typeof EVIDENCE_EVENT_NAMES)[number];

/** Short machine values only: ids/codes (max 64 chars, no spaces), numbers, booleans, null. */
const payloadValue = z.union([
  z.string().max(64).regex(/^[A-Za-z0-9_.:\-]*$/, 'payload strings must be ids or codes, not free text'),
  z.number().finite(),
  z.boolean(),
  z.null(),
]);
export const payloadSchema = z.record(z.string().regex(/^[a-zA-Z][a-zA-Z0-9]*$/), payloadValue);
export type EventPayload = z.infer<typeof payloadSchema>;

export const evidenceEventSchema = z
  .object({
    eventId: z.uuid(),
    eventName: z.enum(EVIDENCE_EVENT_NAMES),
    timestamp: z.iso.datetime(),
    sessionId: z.uuid(),
    learnerId: z.uuid().optional(),
    anonymousSessionId: z.uuid().optional(),
    mapId: z.literal('map01-canteen'),
    stage: z.enum(STAGES),
    appVersion: z.string(),
    contentVersion: z.string(),
    payload: payloadSchema,
  })
  .refine((e) => e.learnerId !== undefined || e.anonymousSessionId !== undefined, { message: 'learnerId or anonymousSessionId is required' });
export type EvidenceEvent = z.infer<typeof evidenceEventSchema>;
