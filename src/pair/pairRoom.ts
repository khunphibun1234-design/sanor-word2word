/**
 * Pair Room service (spec §8.1–8.4). The app talks only to `PairRoomService`.
 * `LocalPassAndPlayAdapter` is the mandatory local mode: one device, no
 * account, no network, no secret. `RealtimePairAdapter` is a stub until a
 * backend is separately authorised (decision D7, Phase 09).
 *
 * The visible code is 6 characters without 0/O/1/I/L (Gate 01 default). A
 * 128-bit internal token is generated and only its SHA-256 hash is stored.
 * Neither the code nor the token contains personal data, and neither is ever
 * put in a URL or an evidence event.
 */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 6;
export const ROOM_TTL_MS = 2 * 60 * 60 * 1000;
export const MAX_JOIN_FAILURES = 5;
export const JOIN_LOCK_MS = 30_000;

export interface PairRoom {
  roomId: string;
  visibleCode: string;
  internalTokenHash: string;
  mapId: 'map01-canteen';
  mode: 'local' | 'realtime';
  status: 'open' | 'paired' | 'closed';
  hostParticipantId: string;
  guestParticipantId: string | null;
  createdAt: string;
  expiresAt: string;
  joinFailures: number;
  lockedUntil: string | null;
}

export type JoinError = 'EXPIRED' | 'CLOSED' | 'ALREADY_PAIRED' | 'CODE_MISMATCH' | 'LOCKED' | 'NOT_CONFIGURED';
export type JoinResult = { ok: true; room: PairRoom } | { ok: false; error: JoinError; room: PairRoom };

export interface PairRoomService {
  readonly mode: 'local' | 'realtime';
  /** Whether this mode can be used now (local: always). */
  available(): boolean;
  createRoom(hostParticipantId: string, now: Date): Promise<PairRoom>;
  joinRoom(room: PairRoom, code: string, guestParticipantId: string, now: Date): JoinResult;
  closeRoom(room: PairRoom): PairRoom;
}

function randomCode(rand: (n: number) => Uint8Array): string {
  // Rejection sampling keeps every character equally likely.
  const limit = 256 - (256 % CODE_ALPHABET.length);
  let out = '';
  while (out.length < CODE_LENGTH) {
    for (const b of rand(16)) {
      if (b < limit && out.length < CODE_LENGTH) out += CODE_ALPHABET[b % CODE_ALPHABET.length];
    }
  }
  return out;
}
const hex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
const browserRandom = (n: number) => crypto.getRandomValues(new Uint8Array(n));

/** Codes are typed by children: ignore case, spaces and dashes. */
export const normaliseCode = (code: string) => code.toUpperCase().replace(/[\s-]/g, '');
export const isWellFormedCode = (code: string) => new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`).test(normaliseCode(code));

export class LocalPassAndPlayAdapter implements PairRoomService {
  readonly mode = 'local' as const;
  constructor(private readonly rand: (n: number) => Uint8Array = browserRandom) {}
  available() {
    return true;
  }
  async createRoom(hostParticipantId: string, now: Date): Promise<PairRoom> {
    const token = this.rand(16);
    const digest = await crypto.subtle.digest('SHA-256', new Uint8Array(token));
    return {
      roomId: crypto.randomUUID(),
      visibleCode: randomCode(this.rand),
      internalTokenHash: hex(new Uint8Array(digest)),
      mapId: 'map01-canteen',
      mode: 'local',
      status: 'open',
      hostParticipantId,
      guestParticipantId: null,
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + ROOM_TTL_MS).toISOString(),
      joinFailures: 0,
      lockedUntil: null,
    };
  }
  joinRoom(room: PairRoom, code: string, guestParticipantId: string, now: Date): JoinResult {
    if (room.status === 'closed') return { ok: false, error: 'CLOSED', room };
    if (room.status === 'paired') return { ok: false, error: 'ALREADY_PAIRED', room };
    if (now.getTime() > Date.parse(room.expiresAt)) return { ok: false, error: 'EXPIRED', room };
    if (room.lockedUntil && now.getTime() < Date.parse(room.lockedUntil)) return { ok: false, error: 'LOCKED', room };
    if (normaliseCode(code) !== room.visibleCode) {
      const joinFailures = room.joinFailures + 1;
      const locked = joinFailures >= MAX_JOIN_FAILURES;
      return { ok: false, error: locked ? 'LOCKED' : 'CODE_MISMATCH', room: { ...room, joinFailures: locked ? 0 : joinFailures, lockedUntil: locked ? new Date(now.getTime() + JOIN_LOCK_MS).toISOString() : room.lockedUntil } };
    }
    return { ok: true, room: { ...room, status: 'paired', guestParticipantId, joinFailures: 0, lockedUntil: null } };
  }
  closeRoom(room: PairRoom): PairRoom {
    return { ...room, status: 'closed' };
  }
}

/** Two-device pairing needs a secure backend (spec §8.3–8.4). Not configured in this build. */
export class RealtimePairAdapter implements PairRoomService {
  readonly mode = 'realtime' as const;
  available() {
    return false;
  }
  createRoom(): Promise<PairRoom> {
    return Promise.reject(new Error('NOT_CONFIGURED: real-time pairing needs an authorised backend (Phase 09)'));
  }
  joinRoom(room: PairRoom): JoinResult {
    return { ok: false, error: 'NOT_CONFIGURED', room };
  }
  closeRoom(room: PairRoom): PairRoom {
    return { ...room, status: 'closed' };
  }
}
