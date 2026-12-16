/**
 * Two-device pairing protocol (spec §8.3–8.4, PROMPT 09). Shared by the app
 * and the server (Supabase Edge Function), so both validate the same shapes.
 *
 * What travels: ids, menu ids, numbers and true/false. Never a name, the card
 * name, the food note, free text, audio, the raw room token (except once, to
 * the host, for the QR code) or anything about the learner's identity.
 */
import { z } from 'zod';
import type { MissionState, Player } from '../../learning/mission/mission';

/** A joined room closes after this long without any action (reconnection window). */
export const IDLE_CLOSE_MS = 15 * 60 * 1000;
/** An unjoined room (code and QR) can be joined for this long. */
export const JOIN_WINDOW_MS = 10 * 60 * 1000;
/** Join failures counted per device in this window; 5 failures lock for 30 s (as in local mode). */
export const JOIN_FAILURE_WINDOW_MS = 10 * 60 * 1000;
/** New rooms per device per hour. */
export const MAX_ROOMS_PER_HOUR = 10;
/** Requests larger than this are refused before parsing. */
export const MAX_REQUEST_BYTES = 2048;

const id = z.string().uuid();
/** The host's choices, without the card name and food note (they never leave the device). */
export const hostChoicesSchema = z
  .object({
    backupMealId: z.enum(['chicken-rice', 'curry-rice']),
    drinkId: z.enum(['bottled-water', 'orange-juice']),
    spice: z.enum(['no-spicy', 'spicy-ok']),
    budget: z.union([z.literal(40), z.literal(50), z.literal(60)]),
  })
  .strict();
export type HostChoices = z.infer<typeof hostChoicesSchema>;

export const actionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('ready') }).strict(),
  z.object({ type: z.literal('hint') }).strict(),
  z.object({ type: z.literal('spoken') }).strict(),
  z.object({ type: z.literal('confirm'), value: z.string().regex(/^[A-Za-z0-9 .,'’?!-]{1,60}$/) }).strict(),
  z.object({ type: z.literal('reveal') }).strict(),
  z.object({ type: z.literal('swap') }).strict(),
]);
export type PairAction = z.infer<typeof actionSchema>;

export const requestSchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('create'), choices: hostChoicesSchema }).strict(),
  z.object({ op: z.literal('join'), code: z.string().max(16) }).strict(),
  z.object({ op: z.literal('join-link'), roomId: id, token: z.string().regex(/^[0-9a-f]{32}$/) }).strict(),
  z.object({ op: z.literal('act'), roomId: id, version: z.number().int().nonnegative(), action: actionSchema }).strict(),
  z.object({ op: z.literal('resume'), roomId: id }).strict(),
  z.object({ op: z.literal('leave'), roomId: id }).strict(),
]);
export type PairRequest = z.infer<typeof requestSchema>;

export type RoomStatus = 'open' | 'paired' | 'closed';
export type ClosedReason = 'expired' | 'join-timeout' | 'idle' | 'left' | 'completed';

/**
 * One device's view of the room. The partner's private Customer card is
 * replaced by HIDDEN_CARD, so a device never receives facts its role must not
 * see (spec §8.3 "each device receives only its authorised private role payload").
 */
export interface PairView {
  roomId: string;
  me: Player;
  status: RoomStatus;
  closedReason: ClosedReason | null;
  version: number;
  expiresAt: string;
  ready: Record<Player, boolean>;
  mission: MissionState;
}

export type PairError =
  | 'BAD_REQUEST'
  | 'UNAUTHORISED'
  | 'RATE_LIMITED'
  | 'CODE_MISMATCH'
  | 'LOCKED'
  | 'EXPIRED'
  | 'CLOSED'
  | 'ALREADY_PAIRED'
  | 'OWN_ROOM'
  | 'NOT_MEMBER'
  | 'NOT_YOUR_TURN'
  | 'NOT_NOW'
  | 'STALE'
  | 'BAD_VALUE'
  | 'SERVER'
  /** Client side only: the request did not reach the server. */
  | 'OFFLINE';

export type PairResponse =
  | { ok: true; view: PairView; code?: string; token?: string }
  | { ok: false; error: PairError; view?: PairView };
