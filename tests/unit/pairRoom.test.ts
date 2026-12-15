import { describe, expect, it } from 'vitest';
import { CODE_ALPHABET, JOIN_LOCK_MS, LocalPassAndPlayAdapter, MAX_JOIN_FAILURES, RealtimePairAdapter, isWellFormedCode, normaliseCode, type PairRoomService } from '../../src/pair/pairRoom';
import { pairRoomSchema } from '../../src/data/schemas';

const host = '6f1c2a54-3b0e-4f5e-9c8a-1d2e3f4a5b6c';
const guest = '0b9f6a3e-1c2d-4e5f-8a9b-0c1d2e3f4a5b';
const now = new Date('2026-12-15T06:00:00.000Z');

describe('PairRoomService: local pass-and-play adapter (spec §8.1, §8.2, §8.4)', () => {
  const svc: PairRoomService = new LocalPassAndPlayAdapter();

  it('creates a private 6-character code without 0/O/1/I/L and stores only a token hash', async () => {
    const room = await svc.createRoom(host, now);
    expect(pairRoomSchema.safeParse(room).success).toBe(true);
    expect(room.visibleCode).toMatch(/^[A-Z2-9]{6}$/);
    expect(room.visibleCode).not.toMatch(/[01OIL]/);
    expect(room.internalTokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(room).toMatchObject({ mode: 'local', status: 'open', hostParticipantId: host, guestParticipantId: null });
    expect(Date.parse(room.expiresAt) - now.getTime()).toBe(2 * 60 * 60 * 1000);
    expect(CODE_ALPHABET).not.toMatch(/[01OIL]/);
  });

  it('codes differ between rooms', async () => {
    const codes = new Set<string>();
    for (let i = 0; i < 20; i++) codes.add((await svc.createRoom(host, now)).visibleCode);
    expect(codes.size).toBeGreaterThan(15);
  });

  it('joins only with the right code (case and spaces ignored)', async () => {
    const room = await svc.createRoom(host, now);
    const bad = svc.joinRoom(room, 'ZZZZZZ' === room.visibleCode ? 'YYYYYY' : 'ZZZZZZ', guest, now);
    expect(bad).toMatchObject({ ok: false, error: 'CODE_MISMATCH' });
    const typed = room.visibleCode.toLowerCase().replace(/(...)/, '$1 ');
    const good = svc.joinRoom(bad.room, typed, guest, now);
    expect(good).toMatchObject({ ok: true, room: { status: 'paired', guestParticipantId: guest } });
    if (!good.ok) return;
    expect(svc.joinRoom(good.room, room.visibleCode, guest, now)).toMatchObject({ ok: false, error: 'ALREADY_PAIRED' });
  });

  it('locks joining for 30 s after five wrong codes', async () => {
    let room = await svc.createRoom(host, now);
    const wrong = room.visibleCode === 'ZZZZZZ' ? 'YYYYYY' : 'ZZZZZZ';
    let last;
    for (let i = 0; i < MAX_JOIN_FAILURES; i++) {
      last = svc.joinRoom(room, wrong, guest, now);
      room = last.room;
    }
    expect(last).toMatchObject({ ok: false, error: 'LOCKED' });
    expect(svc.joinRoom(room, room.visibleCode, guest, now)).toMatchObject({ ok: false, error: 'LOCKED' });
    expect(svc.joinRoom(room, room.visibleCode, guest, new Date(now.getTime() + JOIN_LOCK_MS + 1)).ok).toBe(true);
  });

  it('expired or closed rooms cannot be joined', async () => {
    const room = await svc.createRoom(host, now);
    expect(svc.joinRoom(room, room.visibleCode, guest, new Date(now.getTime() + 3 * 60 * 60 * 1000))).toMatchObject({ ok: false, error: 'EXPIRED' });
    expect(svc.joinRoom(svc.closeRoom(room), room.visibleCode, guest, now)).toMatchObject({ ok: false, error: 'CLOSED' });
  });

  it('code helpers', () => {
    expect(normaliseCode(' ab-c d2 ')).toBe('ABCD2');
    expect(isWellFormedCode('abc 234')).toBe(true);
    expect(isWellFormedCode('ABC10O')).toBe(false);
  });
});

describe('PairRoomService: real-time adapter is not configured', () => {
  it('refuses to create or join rooms', async () => {
    const svc = new RealtimePairAdapter();
    expect(svc.available()).toBe(false);
    await expect(svc.createRoom()).rejects.toThrow(/NOT_CONFIGURED/);
  });
});
