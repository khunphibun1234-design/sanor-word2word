/**
 * Server-side rules for two-device pairing (spec §8.3–8.4). Pure TypeScript
 * over a `RoomRepo`, so the same code runs in the Supabase Edge Function
 * (Postgres repo) and in unit tests (memory repo).
 *
 * The server owns the mission state and runs the same mission reducer as the
 * local mode (`learning/mission/mission.ts`): it decides whose turn it is,
 * checks every confirmation against the cards and the locked menu, and
 * validates the final transaction from data. It never trusts a total, change
 * or result sent by a device; devices only send actions.
 */
import * as M from '../../learning/mission/mission';
import { cardFromChoices, checkChoices, DEFAULT_CUSTOMER_CARD, HIDDEN_CARD, type CustomerCard } from '../../learning/personalise/personalise';
import { turn } from '../../missions/map01-canteen/interaction';
import { hex, isWellFormedCode, JOIN_LOCK_MS, MAX_JOIN_FAILURES, normaliseCode, randomCode, ROOM_TTL_MS } from '../pairRoom';
import {
  IDLE_CLOSE_MS,
  JOIN_FAILURE_WINDOW_MS,
  JOIN_WINDOW_MS,
  MAX_ROOMS_PER_HOUR,
  requestSchema,
  type ClosedReason,
  type PairAction,
  type PairError,
  type PairResponse,
  type PairView,
  type RoomStatus,
} from './protocol';

export interface RoomRecord {
  id: string;
  codeHash: string;
  tokenHash: string;
  hostUid: string;
  guestUid: string | null;
  status: RoomStatus;
  closedReason: ClosedReason | null;
  mission: M.MissionState;
  ready: Record<M.Player, boolean>;
  version: number;
  createdAt: string;
  expiresAt: string;
  /** Code and QR token stop working after this. */
  joinUntil: string;
  lastActivityAt: string;
}

export interface ViewRow {
  roomId: string;
  player: M.Player;
  ownerUid: string;
  view: PairView;
}

export interface RoomRepo {
  /** 'CODE_TAKEN' when another room that is not closed uses the same code. */
  insert(room: RoomRecord): Promise<'ok' | 'CODE_TAKEN'>;
  get(id: string): Promise<RoomRecord | null>;
  findJoinableByCodeHash(codeHash: string): Promise<RoomRecord | null>;
  /** Compare-and-set on `version`: false if someone else changed the room first. */
  update(room: RoomRecord, expectedVersion: number): Promise<boolean>;
  writeViews(rows: ViewRow[]): Promise<void>;
  recordJoinFailure(uid: string, at: string): Promise<void>;
  joinFailures(uid: string, since: string): Promise<string[]>;
  roomsCreatedSince(uid: string, since: string): Promise<number>;
}

export interface Ctx {
  uid: string;
  now: Date;
}
export interface Deps {
  repo: RoomRepo;
  rand?: (n: number) => Uint8Array;
}

const browserRandom = (n: number) => crypto.getRandomValues(new Uint8Array(n));
export async function sha256Hex(text: string): Promise<string> {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))));
}
const iso = (d: Date) => d.toISOString();
const later = (d: Date, ms: number) => new Date(d.getTime() + ms).toISOString();
const fail = (error: PairError, view?: PairView): PairResponse => (view ? { ok: false, error, view } : { ok: false, error });

// ---------- views ----------

const playerOf = (room: RoomRecord, uid: string): M.Player | null => (room.hostUid === uid ? 'p1' : room.guestUid === uid ? 'p2' : null);

/** A round's Customer card is sent only to that round's Customer. */
export function redact(m: M.MissionState, me: M.Player): M.MissionState {
  return { ...m, rounds: m.rounds.map((r) => (r.customer === me ? r : { ...r, card: HIDDEN_CARD })) };
}

export function viewFor(room: RoomRecord, me: M.Player): PairView {
  return { roomId: room.id, me, status: room.status, closedReason: room.closedReason, version: room.version, expiresAt: room.expiresAt, ready: room.ready, mission: redact(room.mission, me) };
}

function rows(room: RoomRecord): ViewRow[] {
  const out: ViewRow[] = [{ roomId: room.id, player: 'p1', ownerUid: room.hostUid, view: viewFor(room, 'p1') }];
  if (room.guestUid) out.push({ roomId: room.id, player: 'p2', ownerUid: room.guestUid, view: viewFor(room, 'p2') });
  return out;
}

// ---------- lifecycle ----------

/** Expiry is checked on every request (and by a scheduled job in the database). */
export function expiryReason(room: RoomRecord, now: Date): ClosedReason | null {
  if (room.status === 'closed') return null;
  const t = now.getTime();
  if (t > Date.parse(room.expiresAt)) return 'expired';
  if (room.status === 'open' && t > Date.parse(room.joinUntil)) return 'join-timeout';
  if (room.status === 'paired' && t - Date.parse(room.lastActivityAt) > IDLE_CLOSE_MS) return 'idle';
  return null;
}

async function save(repo: RoomRepo, before: RoomRecord, after: RoomRecord): Promise<boolean> {
  const ok = await repo.update(after, before.version);
  if (ok) await repo.writeViews(rows(after));
  return ok;
}

/** Load a room, closing it first if it has expired. */
async function load(repo: RoomRepo, id: string, now: Date): Promise<RoomRecord | null> {
  const room = await repo.get(id);
  if (!room) return null;
  const reason = expiryReason(room, now);
  if (!reason) return room;
  const closed: RoomRecord = { ...room, status: 'closed', closedReason: reason, version: room.version + 1 };
  return (await save(repo, room, closed)) ? closed : await repo.get(id);
}

async function createRoom(choices: Parameters<typeof cardFromChoices>[0], ctx: Ctx, deps: Deps): Promise<PairResponse> {
  const { repo } = deps;
  const rand = deps.rand ?? browserRandom;
  if (checkChoices(choices).length) return fail('BAD_REQUEST');
  if ((await repo.roomsCreatedSince(ctx.uid, later(ctx.now, -60 * 60 * 1000))) >= MAX_ROOMS_PER_HOUR) return fail('RATE_LIMITED');
  const card: CustomerCard = cardFromChoices(choices);
  for (let i = 0; i < 5; i++) {
    const code = randomCode(rand);
    const token = hex(rand(16));
    const room: RoomRecord = {
      id: crypto.randomUUID(),
      codeHash: await sha256Hex(code),
      tokenHash: await sha256Hex(token),
      hostUid: ctx.uid,
      guestUid: null,
      status: 'open',
      closedReason: null,
      mission: M.createMission(card),
      ready: { p1: false, p2: false },
      version: 0,
      createdAt: iso(ctx.now),
      expiresAt: later(ctx.now, ROOM_TTL_MS),
      joinUntil: later(ctx.now, JOIN_WINDOW_MS),
      lastActivityAt: iso(ctx.now),
    };
    if ((await repo.insert(room)) === 'CODE_TAKEN') continue;
    await repo.writeViews(rows(room));
    // The code and token go to the host once (to show and to put in the QR code); only their hashes are stored.
    return { ok: true, view: viewFor(room, 'p1'), code, token };
  }
  return fail('SERVER');
}

/** Per-device lock after 5 wrong codes in 10 minutes, for 30 s (as in local mode). */
async function lockedOut(repo: RoomRepo, ctx: Ctx): Promise<boolean> {
  const fails = await repo.joinFailures(ctx.uid, later(ctx.now, -JOIN_FAILURE_WINDOW_MS));
  if (fails.length < MAX_JOIN_FAILURES) return false;
  const last = Math.max(...fails.map((f) => Date.parse(f)));
  return ctx.now.getTime() - last < JOIN_LOCK_MS;
}

async function joinFailed(repo: RoomRepo, ctx: Ctx): Promise<PairResponse> {
  await repo.recordJoinFailure(ctx.uid, iso(ctx.now));
  return fail((await lockedOut(repo, ctx)) ? 'LOCKED' : 'CODE_MISMATCH');
}

async function join(room: RoomRecord | null, ctx: Ctx, repo: RoomRepo): Promise<PairResponse> {
  if (!room) return joinFailed(repo, ctx);
  const me = playerOf(room, ctx.uid);
  if (me === 'p1') return fail('OWN_ROOM');
  if (me === 'p2') return room.status === 'closed' ? fail('CLOSED', viewFor(room, 'p2')) : { ok: true, view: viewFor(room, 'p2') }; // rejoining: reconnection
  if (room.status === 'closed') return fail(room.closedReason === 'expired' || room.closedReason === 'join-timeout' ? 'EXPIRED' : 'CLOSED');
  if (room.status === 'paired' || room.guestUid) return fail('ALREADY_PAIRED');
  const after: RoomRecord = { ...room, guestUid: ctx.uid, status: 'paired', lastActivityAt: iso(ctx.now), version: room.version + 1 };
  if (!(await save(repo, room, after))) return fail('ALREADY_PAIRED');
  return { ok: true, view: viewFor(after, 'p2') };
}

// ---------- actions ----------

type Step = { ok: true; room: RoomRecord } | { ok: false; error: PairError };

function applyAction(room: RoomRecord, me: M.Player, action: PairAction, now: Date): Step {
  const at = iso(now);
  const m = room.mission;
  const r = M.currentRound(m);
  const open = M.openTurn(m);
  const speaker = open ? M.playerFor(r, turn(open.turnId).speaker) : null;
  const put = (mission: M.MissionState, extra: Partial<RoomRecord> = {}): Step => ({ ok: true, room: { ...room, mission, ...extra } });
  const mErr = (e: M.MissionError): Step => ({ ok: false, error: e === 'BAD_VALUE' ? 'BAD_VALUE' : 'NOT_NOW' });

  switch (action.type) {
    case 'ready': {
      // Two devices: both read their own card at the same time; the turns start when both are ready.
      if (r.briefing === 'done') return { ok: false, error: 'NOT_NOW' };
      const ready = { ...room.ready, [me]: true } as RoomRecord['ready'];
      if (!(ready.p1 && ready.p2)) return put(m, { ready });
      let next = m;
      while (M.currentRound(next).briefing !== 'done') {
        const s = M.briefingNext(next);
        if (!s.ok) return mErr(s.error);
        next = s.state;
      }
      return put(next, { ready: { p1: false, p2: false } });
    }
    case 'hint': {
      if (!open) return { ok: false, error: 'NOT_NOW' };
      if (speaker !== me) return { ok: false, error: 'NOT_YOUR_TURN' };
      const s = M.requestHint(m);
      return s.ok ? put(s.state.mission) : mErr(s.error);
    }
    case 'spoken': {
      if (!open) return { ok: false, error: 'NOT_NOW' };
      if (speaker !== me) return { ok: false, error: 'NOT_YOUR_TURN' };
      const s = M.markSpoken(m, at);
      return s.ok ? put(s.state) : mErr(s.error);
    }
    case 'confirm': {
      if (!open) return { ok: false, error: 'NOT_NOW' };
      if (speaker === me) return { ok: false, error: 'NOT_YOUR_TURN' };
      const s = M.confirm(m, action.value, at);
      return s.ok ? put(s.state.mission) : mErr(s.error);
    }
    case 'reveal': {
      const s = M.reveal(m, at);
      return s.ok ? put(s.state.mission) : mErr(s.error);
    }
    case 'swap': {
      // Round 2: the partner is the Customer with the spec §4.5 default card (Gate 06).
      const s = M.swapRoles(m, DEFAULT_CUSTOMER_CARD);
      return s.ok ? put(s.state, { ready: { p1: false, p2: false } }) : mErr(s.error);
    }
  }
}

async function act(roomId: string, version: number, action: PairAction, ctx: Ctx, repo: RoomRepo): Promise<PairResponse> {
  const room = await load(repo, roomId, ctx.now);
  const me = room && playerOf(room, ctx.uid);
  if (!room || !me) return fail('NOT_MEMBER');
  if (room.status === 'closed') return fail('CLOSED', viewFor(room, me));
  if (room.status !== 'paired') return fail('NOT_NOW', viewFor(room, me));
  // A double tap, or a tap on an old screen: send the current view back instead.
  if (version !== room.version) return fail('STALE', viewFor(room, me));
  const step = applyAction(room, me, action, ctx.now);
  if (!step.ok) return fail(step.error, viewFor(room, me));
  let after: RoomRecord = { ...step.room, lastActivityAt: iso(ctx.now), version: room.version + 1 };
  if (after.mission.completedAt) after = { ...after, status: 'closed', closedReason: 'completed' };
  if (!(await save(repo, room, after))) {
    const now = await repo.get(roomId);
    return fail('STALE', now ? viewFor(now, me) : undefined);
  }
  return { ok: true, view: viewFor(after, me) };
}

async function resume(roomId: string, ctx: Ctx, repo: RoomRepo): Promise<PairResponse> {
  const room = await load(repo, roomId, ctx.now);
  const me = room && playerOf(room, ctx.uid);
  if (!room || !me) return fail('NOT_MEMBER');
  return { ok: true, view: viewFor(room, me) };
}

async function leave(roomId: string, ctx: Ctx, repo: RoomRepo): Promise<PairResponse> {
  const room = await load(repo, roomId, ctx.now);
  const me = room && playerOf(room, ctx.uid);
  if (!room || !me) return fail('NOT_MEMBER');
  if (room.status === 'closed') return { ok: true, view: viewFor(room, me) };
  const after: RoomRecord = { ...room, status: 'closed', closedReason: 'left', version: room.version + 1 };
  if (!(await save(repo, room, after))) return fail('STALE');
  return { ok: true, view: viewFor(after, me) };
}

/** Entry point: validate the request, then run it for the signed-in (anonymous) device `ctx.uid`. */
export async function handle(body: unknown, ctx: Ctx, deps: Deps): Promise<PairResponse> {
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return fail('BAD_REQUEST');
  const req = parsed.data;
  const { repo } = deps;
  switch (req.op) {
    case 'create':
      return createRoom({ ...req.choices, cardName: null, foodNote: null }, ctx, deps);
    case 'join': {
      if (await lockedOut(repo, ctx)) return fail('LOCKED');
      if (!isWellFormedCode(req.code)) return fail('CODE_MISMATCH');
      const found = await repo.findJoinableByCodeHash(await sha256Hex(normaliseCode(req.code)));
      const room = found && (await load(repo, found.id, ctx.now));
      if (found && room?.status === 'closed' && playerOf(room, ctx.uid) !== 'p2') return fail('EXPIRED');
      return join(room, ctx, repo);
    }
    case 'join-link': {
      if (await lockedOut(repo, ctx)) return fail('LOCKED');
      const found = await repo.get(req.roomId);
      if (!found || found.tokenHash !== (await sha256Hex(req.token))) return joinFailed(repo, ctx);
      const room = await load(repo, found.id, ctx.now);
      if (room && room.status !== 'closed' && playerOf(room, ctx.uid) === null && ctx.now.getTime() > Date.parse(room.joinUntil)) return fail('EXPIRED');
      return join(room, ctx, repo);
    }
    case 'act':
      return act(req.roomId, req.version, req.action, ctx, repo);
    case 'resume':
      return resume(req.roomId, ctx, repo);
    case 'leave':
      return leave(req.roomId, ctx, repo);
  }
}
