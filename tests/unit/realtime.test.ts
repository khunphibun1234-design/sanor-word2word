import { describe, expect, it } from 'vitest';
import * as M from '../../src/learning/mission/mission';
import { turn } from '../../src/missions/map01-canteen/interaction';
import { RealtimePairAdapter, joinLink, parseJoinHash } from '../../src/pair/realtime/adapter';
import { MemoryRoomRepo, MemoryTransport } from '../../src/pair/realtime/memory';
import { IDLE_CLOSE_MS, JOIN_WINDOW_MS, type HostChoices, type PairAction, type PairView } from '../../src/pair/realtime/protocol';
import { handle } from '../../src/pair/realtime/server';

const CHOICES: HostChoices = { backupMealId: 'chicken-rice', drinkId: 'orange-juice', spice: 'no-spicy', budget: 60 };

function world() {
  let now = new Date('2026-12-15T09:00:00.000Z');
  const clock = () => now;
  const repo = new MemoryRoomRepo();
  const device = (uid: string) => new MemoryTransport(repo, uid, clock);
  return {
    repo,
    host: device('11111111-1111-4111-8111-111111111111'),
    guest: device('22222222-2222-4222-8222-222222222222'),
    other: device('33333333-3333-4333-8333-333333333333'),
    tick: (ms: number) => {
      now = new Date(now.getTime() + ms);
    },
  };
}

async function paired() {
  const w = world();
  const made = await w.host.call({ op: 'create', choices: CHOICES });
  if (!made.ok) throw new Error(made.error);
  const joined = await w.guest.call({ op: 'join', code: made.code!.toLowerCase() });
  if (!joined.ok) throw new Error(joined.error);
  return { ...w, roomId: made.view.roomId, code: made.code!, token: made.token! };
}

type W = Awaited<ReturnType<typeof paired>>;
const room = (w: W) => w.repo.rooms.get(w.roomId)!;
const dev = (w: W, p: M.Player) => (p === 'p1' ? w.host : w.guest);

/** Play one action as a given player, with the room's current version. */
async function act(w: W, p: M.Player, action: PairAction) {
  return dev(w, p).call({ op: 'act', roomId: w.roomId, version: room(w).version, action });
}

/** Play the current round to the end, speaking and confirming correctly. */
async function playRound(w: W) {
  await act(w, 'p1', { type: 'ready' });
  await act(w, 'p2', { type: 'ready' });
  for (let guard = 0; guard < 30; guard++) {
    const m = room(w).mission;
    const t = M.openTurn(m);
    if (!t) return;
    const r = M.currentRound(m);
    const def = turn(t.turnId);
    const speaker = M.playerFor(r, def.speaker);
    const listener = M.other(speaker);
    expect((await act(w, speaker, { type: 'spoken' })).ok).toBe(true);
    const res = await act(w, listener, { type: 'confirm', value: M.expectedValue(M.currentRound(room(w).mission), def) });
    expect(res.ok).toBe(true);
  }
}

describe('real-time pairing: rooms and joining (spec §8.3–8.4)', () => {
  it('creates a private room; only hashes of the code and token are stored', async () => {
    const w = world();
    const res = await w.host.call({ op: 'create', choices: CHOICES });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(res.token).toMatch(/^[0-9a-f]{32}$/);
    expect(res.view).toMatchObject({ me: 'p1', status: 'open', version: 0 });
    const stored = JSON.stringify([...w.repo.rooms.values()]);
    expect(stored).not.toContain(res.code);
    expect(stored).not.toContain(res.token);
    // The host's card never carries the card name or food note: they are not sent.
    expect(res.view.mission.rounds[0]!.card).toMatchObject({ source: 'personal', cardName: null, foodNote: null, budget: 60 });
  });

  it('refuses a card the mission cannot satisfy, and any extra field (no free text reaches the server)', async () => {
    const w = world();
    expect(await w.host.call({ op: 'create', choices: { ...CHOICES, backupMealId: 'curry-rice', spice: 'no-spicy' } })).toMatchObject({ ok: false, error: 'BAD_REQUEST' });
    expect(await handle({ op: 'create', choices: { ...CHOICES, cardName: 'Ploy' } }, { uid: w.host.uid, now: new Date() }, { repo: w.repo })).toMatchObject({ ok: false, error: 'BAD_REQUEST' });
    expect(await handle('{"op":"create"}', { uid: w.host.uid, now: new Date() }, { repo: w.repo })).toMatchObject({ ok: false, error: 'BAD_REQUEST' });
  });

  it('invalid joins: wrong code, own room, a third device; 5 wrong codes lock this device for 30 s', async () => {
    const w = world();
    const made = await w.host.call({ op: 'create', choices: CHOICES });
    if (!made.ok) throw new Error();
    expect(await w.host.call({ op: 'join', code: made.code! })).toMatchObject({ ok: false, error: 'OWN_ROOM' });
    expect(await w.guest.call({ op: 'join', code: 'O0I1L!' })).toMatchObject({ ok: false, error: 'CODE_MISMATCH' }); // malformed: not counted
    const wrong = made.code === 'AAAAAA' ? 'BBBBBB' : 'AAAAAA';
    for (let i = 1; i <= 4; i++) expect(await w.guest.call({ op: 'join', code: wrong })).toMatchObject({ ok: false, error: 'CODE_MISMATCH' });
    expect(await w.guest.call({ op: 'join', code: wrong })).toMatchObject({ ok: false, error: 'LOCKED' });
    expect(await w.guest.call({ op: 'join', code: made.code! })).toMatchObject({ ok: false, error: 'LOCKED' }); // even the right code while locked
    w.tick(31_000);
    expect((await w.guest.call({ op: 'join', code: made.code! })).ok).toBe(true);
    expect(await w.other.call({ op: 'join', code: made.code! })).toMatchObject({ ok: false, error: 'ALREADY_PAIRED' });
    // No public room list: there is no request that lists rooms.
    expect(await handle({ op: 'list' }, { uid: w.other.uid, now: new Date() }, { repo: w.repo })).toMatchObject({ ok: false, error: 'BAD_REQUEST' });
  });

  it('QR join link: short-lived token; a wrong token counts as a failed join', async () => {
    const w = world();
    const made = await w.host.call({ op: 'create', choices: CHOICES });
    if (!made.ok) throw new Error();
    const link = joinLink('https://example.test/app/#teacher', made.view.roomId, made.token!);
    expect(link).toBe(`https://example.test/app/#join=${made.view.roomId}.${made.token}`);
    const parsed = parseJoinHash(new URL(link).hash)!;
    expect(await w.other.call({ op: 'join-link', roomId: parsed.roomId, token: 'f'.repeat(32) })).toMatchObject({ ok: false, error: 'CODE_MISMATCH' });
    w.tick(JOIN_WINDOW_MS + 1000);
    expect(await w.guest.call({ op: 'join-link', ...parsed })).toMatchObject({ ok: false, error: 'EXPIRED' });
    expect(room({ ...w, roomId: made.view.roomId } as W).status).toBe('closed');
  });

  it('a QR join within the time limit pairs the two devices', async () => {
    const w = world();
    const made = await w.host.call({ op: 'create', choices: CHOICES });
    if (!made.ok) throw new Error();
    w.tick(JOIN_WINDOW_MS - 1000);
    const res = await w.guest.call({ op: 'join-link', roomId: made.view.roomId, token: made.token! });
    expect(res).toMatchObject({ ok: true, view: { me: 'p2', status: 'paired' } });
  });

  it('limits how many rooms one device can make in an hour', async () => {
    const w = world();
    for (let i = 0; i < 10; i++) expect((await w.host.call({ op: 'create', choices: CHOICES })).ok).toBe(true);
    expect(await w.host.call({ op: 'create', choices: CHOICES })).toMatchObject({ ok: false, error: 'RATE_LIMITED' });
  });
});

describe('real-time pairing: synchronised mission with private roles', () => {
  it('both devices stay in sync through two rounds; each receives only its own Customer card', async () => {
    const w = await paired();
    const seen: Record<M.Player, PairView[]> = { p1: [], p2: [] };
    w.host.watch(w.roomId, (v) => seen.p1.push(v), () => undefined);
    w.guest.watch(w.roomId, (v) => seen.p2.push(v), () => undefined);

    await playRound(w);
    expect(room(w).mission.rounds[0]!.result?.ok).toBe(true);
    expect((await act(w, 'p2', { type: 'swap' })).ok).toBe(true);
    await playRound(w);

    const final = room(w);
    expect(final.mission.completedAt).not.toBeNull();
    expect(final).toMatchObject({ status: 'closed', closedReason: 'completed' });
    // Synchronised: the last view each device received has the same version and board.
    const last = (p: M.Player) => seen[p].at(-1)!;
    expect(last('p1').version).toBe(final.version);
    expect(last('p2').version).toBe(final.version);
    expect(last('p1').mission.rounds.map((r) => r.selection)).toEqual(last('p2').mission.rounds.map((r) => r.selection));
    expect(last('p1').mission.rolesDone).toEqual({ p1: { customer: true, vendor: true }, p2: { customer: true, vendor: true } });

    // Role privacy (spec §8.3): every view a device ever received hides the other Customer's card.
    for (const p of ['p1', 'p2'] as const) {
      const all = [...seen[p], ...dev(w, p).received.filter((v) => v.me === p)];
      expect(all.length).toBeGreaterThan(20);
      for (const v of all) {
        for (const r of v.mission.rounds) {
          if (r.customer === p) expect(r.card.source).not.toBe('hidden');
          else expect(r.card).toMatchObject({ source: 'hidden', budget: 0, backupMealId: null });
        }
      }
    }
    // The host's personal facts (plan B, budget 60, orange juice) never reach the guest as card data.
    const guestRaw = JSON.stringify(seen.p2.map((v) => v.mission.rounds.map((r) => r.card)));
    expect(guestRaw).not.toContain('"budget":60');
    expect(guestRaw).not.toContain('chicken-rice');
  });

  it('turn order is enforced on the server: only the speaker speaks, only the listener confirms', async () => {
    const w = await paired();
    expect(await act(w, 'p1', { type: 'spoken' })).toMatchObject({ ok: false, error: 'NOT_NOW' }); // still reading cards
    await act(w, 'p1', { type: 'ready' });
    expect(room(w).ready).toEqual({ p1: true, p2: false });
    await act(w, 'p2', { type: 'ready' });
    // T01: the Customer greets (round 1: p1 is the Customer, p2 the Vendor).
    expect(M.playerFor(M.currentRound(room(w).mission), turn(M.openTurn(room(w).mission)!.turnId).speaker)).toBe('p1');
    expect(await act(w, 'p2', { type: 'spoken' })).toMatchObject({ ok: false, error: 'NOT_YOUR_TURN' });
    expect(await act(w, 'p2', { type: 'hint' })).toMatchObject({ ok: false, error: 'NOT_YOUR_TURN' });
    expect((await act(w, 'p1', { type: 'hint' })).ok).toBe(true);
    expect((await act(w, 'p1', { type: 'spoken' })).ok).toBe(true);
    expect(await act(w, 'p1', { type: 'confirm', value: 'A greeting' })).toMatchObject({ ok: false, error: 'NOT_YOUR_TURN' });
    expect(await act(w, 'p2', { type: 'confirm', value: '999 baht' })).toMatchObject({ ok: false, error: 'BAD_VALUE' });
    expect((await act(w, 'p2', { type: 'confirm', value: 'A greeting' })).ok).toBe(true);
  });

  it('never trusts client numbers: extra fields are refused and the result is computed from the menu', async () => {
    const w = await paired();
    const res = await handle({ op: 'act', roomId: w.roomId, version: room(w).version, action: { type: 'confirm', value: '40', total: 40 } }, { uid: w.host.uid, now: new Date() }, { repo: w.repo });
    expect(res).toMatchObject({ ok: false, error: 'BAD_REQUEST' });
    await playRound(w);
    const r = room(w).mission.rounds[0]!;
    // Chicken and rice 25 + orange juice 10 = 35; paid 60; change 25 (locked menu, spec §4.3).
    expect(r.result).toMatchObject({ ok: true, total: 35, change: 25 });
  });

  it('a stale or repeated tap is refused and the current view is sent back', async () => {
    const w = await paired();
    const v = room(w).version;
    expect((await w.host.call({ op: 'act', roomId: w.roomId, version: v, action: { type: 'ready' } })).ok).toBe(true);
    const again = await w.host.call({ op: 'act', roomId: w.roomId, version: v, action: { type: 'ready' } });
    expect(again).toMatchObject({ ok: false, error: 'STALE', view: { version: v + 1 } });
    expect(await w.other.call({ op: 'act', roomId: w.roomId, version: v + 1, action: { type: 'ready' } })).toMatchObject({ ok: false, error: 'NOT_MEMBER' });
    expect(await w.other.call({ op: 'resume', roomId: w.roomId })).toMatchObject({ ok: false, error: 'NOT_MEMBER' });
  });
});

describe('real-time pairing: expiry, reconnection and connection loss', () => {
  it('an unjoined code expires after 10 minutes', async () => {
    const w = world();
    const made = await w.host.call({ op: 'create', choices: CHOICES });
    if (!made.ok) throw new Error();
    w.tick(JOIN_WINDOW_MS + 1);
    expect(await w.guest.call({ op: 'join', code: made.code! })).toMatchObject({ ok: false, error: 'EXPIRED' });
    expect(await w.host.call({ op: 'resume', roomId: made.view.roomId })).toMatchObject({ ok: true, view: { status: 'closed', closedReason: 'join-timeout' } });
  });

  it('a paired room closes after 15 idle minutes, and always after 2 hours', async () => {
    const w = await paired();
    w.tick(IDLE_CLOSE_MS - 1000);
    expect((await act(w, 'p1', { type: 'ready' })).ok).toBe(true); // still open: activity keeps it alive
    w.tick(IDLE_CLOSE_MS + 1000);
    const res = await act(w, 'p2', { type: 'ready' });
    expect(res).toMatchObject({ ok: false, error: 'CLOSED', view: { status: 'closed', closedReason: 'idle' } });

    const w2 = await paired();
    for (let i = 0; i < 8; i++) {
      w2.tick(14 * 60 * 1000);
      await act(w2, 'p1', { type: 'ready' }); // keeps it active (ready is idempotent before both are ready)
    }
    expect(room(w2).status).toBe('paired');
    w2.tick(10 * 60 * 1000); // past 2 hours in total
    expect(await w2.guest.call({ op: 'resume', roomId: w2.roomId })).toMatchObject({ ok: true, view: { status: 'closed', closedReason: 'expired' } });
  });

  it('connection loss: the offline device misses pushes, then resumes with the latest state', async () => {
    const w = await paired();
    const statuses: string[] = [];
    const got: PairView[] = [];
    w.guest.watch(w.roomId, (v) => got.push(v), (s) => statuses.push(s));
    await act(w, 'p1', { type: 'ready' });
    w.guest.setOnline(false);
    const before = got.length;
    await act(w, 'p2', { type: 'ready' }).catch(() => undefined); // fails: offline
    expect(room(w).ready.p2).toBe(false);
    // The partner keeps going? It cannot: it is not their turn yet; the room waits within the reconnection window.
    w.tick(5 * 60 * 1000);
    expect(got.length).toBe(before);
    w.guest.setOnline(true);
    expect(statuses).toEqual(['live', 'lost', 'live']);
    const resumed = await w.guest.call({ op: 'resume', roomId: w.roomId });
    expect(resumed).toMatchObject({ ok: true, view: { me: 'p2', status: 'paired', version: room(w).version, ready: { p1: true, p2: false } } });
    expect((await act(w, 'p2', { type: 'ready' })).ok).toBe(true);
    // Re-entering the code on the same device also reconnects (no new seat).
    expect(await w.guest.call({ op: 'join', code: w.code })).toMatchObject({ ok: true, view: { me: 'p2' } });
  });

  it('the adapter reports OFFLINE instead of throwing, and leaving closes the room for both', async () => {
    const w = await paired();
    const host = new RealtimePairAdapter(async () => w.host);
    const guest = new RealtimePairAdapter(async () => w.guest);
    expect(host.available()).toBe(true);
    expect(new RealtimePairAdapter(null).available()).toBe(false);
    w.guest.setOnline(false);
    expect(await guest.resume(w.roomId)).toEqual({ ok: false, error: 'OFFLINE' });
    w.guest.setOnline(true);
    const pushed: PairView[] = [];
    const stop = guest.watch(w.roomId, (v) => pushed.push(v), () => undefined);
    await new Promise((r) => setTimeout(r, 0));
    expect((await host.leave(w.roomId)).ok).toBe(true);
    expect(pushed.at(-1)).toMatchObject({ status: 'closed', closedReason: 'left' });
    expect(await host.act(w.roomId, room(w).version, { type: 'ready' })).toMatchObject({ ok: false, error: 'CLOSED' });
    stop();
  });
});
