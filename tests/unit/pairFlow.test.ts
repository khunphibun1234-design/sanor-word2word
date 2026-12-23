/**
 * Two devices through the store (Phase 09): two app stores, each with its own
 * storage and its own simulated device, share one in-memory backend that runs
 * the real server rules. Checks synchronisation, role privacy, evidence on
 * each device, reconnection and the one-device fallback.
 */
import { describe, expect, it } from 'vitest';
import { RealtimePairAdapter } from '../../src/pair/realtime/adapter';
import { MemoryRoomRepo, MemoryTransport } from '../../src/pair/realtime/memory';
import * as M from '../../src/learning/mission/mission';
import { turn } from '../../src/missions/map01-canteen/interaction';
import { loadState } from '../../src/storage/persist';
import { createAppStore } from '../../src/app/store';
import { atPersonalise, events, named, type App, type MemoryStore } from './flowHelpers';

const flush = async () => {
  for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0));
};

function device(repo: MemoryRoomRepo, uid: string) {
  const transport = new MemoryTransport(repo, uid);
  const ctx = atPersonalise(undefined, new RealtimePairAdapter(async () => transport));
  const s = ctx.app.getState();
  s.setChoice('cardName', `Name-${uid.slice(0, 1)}`);
  s.setChoice('foodNote', `Note-${uid.slice(0, 1)}`);
  s.setChoice('drinkId', 'orange-juice');
  expect(s.generateMissionCard()).toBe(true);
  s.confirmMissionCard();
  return { ...ctx, transport };
}

async function paired() {
  const repo = new MemoryRoomRepo();
  const host = device(repo, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
  const guest = device(repo, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
  expect(await host.app.getState().createRemoteRoom()).toBeNull();
  const secret = host.app.getState().pairSecret!;
  expect(secret.code).toMatch(/^[A-Z2-9]{6}$/);
  expect(secret.link).toMatch(/#join=[0-9a-f-]{36}\.[0-9a-f]{32}$/);
  expect(await guest.app.getState().joinRemoteByCode(secret.code.toLowerCase())).toBeNull();
  await flush();
  return { repo, host, guest, secret };
}

const view = (a: App) => a.getState().data.pair;

/**
 * What a listener who understood would tap. The test takes it from the
 * Customer's device, the only one holding the real card (the Vendor's copy is
 * hidden, as it should be).
 */
function heard(a: App, b: App, turnId: string) {
  const round = M.currentRound(view(a).mission!);
  const customerApp = view(a).link!.me === round.customer ? a : b;
  return M.expectedValue(M.currentRound(view(customerApp).mission!), turn(turnId));
}

/** Whoever this device is in the open turn, do its part (speak, or confirm what was heard). */
async function playRoundTwoDevices(a: App, b: App) {
  a.getState().briefingNext();
  await flush();
  b.getState().briefingNext();
  await flush();
  for (let guard = 0; guard < 40; guard++) {
    const m = view(a).mission!;
    const t = M.openTurn(m);
    if (!t) break;
    const round = M.currentRound(m);
    const speaker = M.playerFor(round, t.speaker);
    const [sp, li] = view(a).link!.me === speaker ? [a, b] : [b, a];
    sp.getState().missionSpoken();
    await flush();
    li.getState().missionConfirm(heard(a, b, t.turnId));
    await flush();
  }
}

describe('Two devices through the store', () => {
  it('pairs by code; each device stores only its own role view and no code, token or partner text', async () => {
    const { host, guest, secret } = await paired();
    expect(view(host.app).link).toMatchObject({ me: 'p1', status: 'paired' });
    expect(view(guest.app).link).toMatchObject({ me: 'p2', status: 'paired' });
    expect(host.app.getState().pairSecret).toBeNull(); // hidden once paired
    // Round 1: the host is the Customer and sees the personal card; the guest's copy is hidden.
    expect(M.currentRound(view(host.app).mission!).card.source).toBe('personal');
    expect(M.currentRound(view(guest.app).mission!).card.source).toBe('hidden');
    // The card name and food note never left the host device.
    const guestStored = JSON.stringify([...(guest.storage as MemoryStore).map.values()]);
    expect(guestStored).not.toMatch(/Name-a|Note-a/);
    for (const st of [host.storage, guest.storage]) {
      const all = JSON.stringify([...(st as MemoryStore).map.values()]);
      expect(all).not.toContain(secret.code);
      expect(all).not.toContain(secret.link.split('.').pop()!);
    }
    expect(named(host.storage, 'pair_room_created').map((e) => e.payload)).toEqual([{ mode: 'realtime' }]);
    expect(named(host.storage, 'role_assigned').map((e) => e.payload)).toEqual([{ round: 1, player: 'p1', role: 'customer' }]);
    expect(named(guest.storage, 'role_assigned').map((e) => e.payload)).toEqual([{ round: 1, player: 'p2', role: 'vendor' }]);
  });

  it('a full mission on two devices completes Interact on both, with each learner’s own evidence', async () => {
    const { host, guest } = await paired();
    // Waiting for the partner to be ready is visible on both devices.
    host.app.getState().briefingNext();
    await flush();
    expect(view(guest.app).link!.ready).toEqual({ p1: true, p2: false });
    expect(M.currentRound(view(guest.app).mission!).briefing).not.toBe('done');
    guest.app.getState().briefingNext();
    await flush();
    expect(M.currentRound(view(host.app).mission!).briefing).toBe('done');
    // Only the speaker's device may speak: the guest (Vendor) cannot mark T01 as spoken.
    guest.app.getState().missionSpoken();
    await flush();
    expect(guest.app.getState().pairError).toBe('NOT_YOUR_TURN');
    // Finish round 1 (briefing already done), swap, round 2.
    for (let guard = 0; guard < 40 && M.openTurn(view(host.app).mission!); guard++) {
      const m = view(host.app).mission!;
      const t = M.openTurn(m)!;
      const speaker = M.playerFor(M.currentRound(m), t.speaker);
      const [sp, li] = speaker === 'p1' ? [host.app, guest.app] : [guest.app, host.app];
      sp.getState().missionSpoken();
      await flush();
      li.getState().missionConfirm(heard(host.app, guest.app, t.turnId));
      await flush();
    }
    // Personal card: chicken and rice + orange juice = 35 baht, change 15, computed by the server.
    expect(M.currentRound(view(guest.app).mission!).result).toEqual({ ok: true, total: 35, change: 15, failures: [] });
    guest.app.getState().swapRoles();
    await flush();
    expect(M.currentRound(view(host.app).mission!).customer).toBe('p2');
    await playRoundTwoDevices(host.app, guest.app);
    for (const d of [host, guest]) {
      const data = d.app.getState().data;
      expect(data.pair.mission!.completedAt).not.toBeNull();
      expect(data.pair.link).toMatchObject({ status: 'closed', closedReason: 'completed' });
      expect(data.cycle.completed.interact).toBeDefined();
      expect(named(d.storage, 'interact_completed')).toHaveLength(1);
      expect(named(d.storage, 'pair_room_closed').map((e) => e.payload)).toEqual([{ mode: 'realtime', reason: 'completed' }]);
      expect(named(d.storage, 'mission_result_submitted')).toHaveLength(2);
    }
    // Responses are stored only on the device that answered.
    const hostResp = host.app.getState().data.responses.filter((r) => r.activityId.startsWith('M'));
    const guestResp = guest.app.getState().data.responses.filter((r) => r.activityId.startsWith('M'));
    expect(hostResp.length).toBeGreaterThan(0);
    expect(guestResp.length).toBeGreaterThan(0);
    expect(new Set([...hostResp, ...guestResp].map((r) => r.activityId)).size).toBe(hostResp.length + guestResp.length);
    // No partner text in either device's evidence.
    expect(JSON.stringify(events(guest.storage))).not.toMatch(/Name-|Note-/);
    expect(JSON.stringify(events(host.storage))).not.toMatch(/Name-|Note-/);
  });

  it('a wrong code is refused with a reason; a QR link joins; the host cannot join its own room', async () => {
    const repo = new MemoryRoomRepo();
    const host = device(repo, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
    const guest = device(repo, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
    await host.app.getState().createRemoteRoom();
    const { code, link } = host.app.getState().pairSecret!;
    expect(await guest.app.getState().joinRemoteByCode(code === 'ZZZZZZ' ? 'YYYYYY' : 'ZZZZZZ')).toBe('CODE_MISMATCH');
    expect(view(guest.app).link).toBeNull();
    guest.app.getState().handleHash('#' + link.split('#')[1]);
    expect(guest.app.getState().pendingJoin).not.toBeNull();
    expect(await guest.app.getState().joinRemoteByLink()).toBeNull();
    await flush();
    expect(view(guest.app).link).toMatchObject({ me: 'p2', status: 'paired' });
    expect(guest.app.getState().pendingJoin).toBeNull();
  });

  it('connection loss: actions report OFFLINE, and the device catches up after reconnecting', async () => {
    const { host, guest } = await paired();
    guest.transport.setOnline(false);
    await flush();
    expect(guest.app.getState().pairLinkStatus).toBe('lost');
    guest.app.getState().briefingNext();
    await flush();
    expect(guest.app.getState().pairError).toBe('OFFLINE');
    host.app.getState().briefingNext(); // happens while the guest is offline
    await flush();
    expect(view(guest.app).link!.ready.p1).toBe(false); // missed it
    guest.transport.setOnline(true);
    await flush();
    expect(guest.app.getState().pairLinkStatus).toBe('live');
    expect(view(guest.app).link!.ready.p1).toBe(true); // caught up by resume
  });

  it('a reload keeps the link and resumes the same room as the same player', async () => {
    const { host, guest } = await paired();
    host.app.getState().briefingNext();
    await flush();
    // Reload: a new store on the same storage and the same anonymous device.
    const loaded = loadState(guest.storage);
    expect(loaded.kind).toBe('loaded');
    const reloaded = createAppStore(guest.storage, undefined, new RealtimePairAdapter(async () => guest.transport));
    reloaded.getState().start('');
    expect(reloaded.getState().data.pair.link).toMatchObject({ me: 'p2' });
    await reloaded.getState().resumeRemote();
    expect(reloaded.getState().data.pair.link!.ready.p1).toBe(true);
    reloaded.getState().briefingNext();
    await flush();
    expect(M.currentRound(view(host.app).mission!).briefing).toBe('done');
  });

  it('leaving closes the room for both; then each can play on one device', async () => {
    const { host, guest } = await paired();
    await guest.app.getState().leaveRemote();
    await flush();
    expect(view(host.app).link).toMatchObject({ status: 'closed', closedReason: 'left' });
    host.app.getState().playOnOneDevice();
    // Schema v9: the room closed before any turn, so there is no attempt evidence to keep in the history.
    // Schema v10 (STEP 01.2): nothing removed by the retention cap (exact zeros).
    expect(view(host.app)).toEqual({ room: null, mission: null, link: null, history: [], historyCoverage: 'complete', historyRetired: { attempts: 0, completed: 0, abandoned: 0, learnerHints: 0, partnerHints: 0, roles: { customer: false, vendor: false } } });
    await host.app.getState().createPairRoom();
    expect(view(host.app).room!.mode).toBe('local');
  });

  it('without a configured backend, two-device play is not offered', () => {
    expect(new RealtimePairAdapter(null).available()).toBe(false);
  });
});
