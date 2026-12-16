/**
 * In-memory backend for two-device pairing: the same server rules with a
 * memory repo, and one transport per simulated device. Used by unit tests to
 * check synchronisation, role privacy, invalid joins, expiry, reconnection
 * and connection loss without a network.
 */
import type { PairTransport, LinkStatus } from './adapter';
import type { PairRequest, PairResponse, PairView } from './protocol';
import { handle, type RoomRecord, type RoomRepo, type ViewRow } from './server';

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

export class MemoryRoomRepo implements RoomRepo {
  rooms = new Map<string, RoomRecord>();
  views = new Map<string, ViewRow>();
  failures: { uid: string; at: string }[] = [];
  private listeners = new Set<(row: ViewRow) => void>();

  async insert(room: RoomRecord) {
    for (const r of this.rooms.values()) if (r.status !== 'closed' && r.codeHash === room.codeHash) return 'CODE_TAKEN' as const;
    this.rooms.set(room.id, clone(room));
    return 'ok' as const;
  }
  async get(id: string) {
    const r = this.rooms.get(id);
    return r ? clone(r) : null;
  }
  async findJoinableByCodeHash(codeHash: string) {
    for (const r of this.rooms.values()) if (r.status !== 'closed' && r.codeHash === codeHash) return clone(r);
    return null;
  }
  async update(room: RoomRecord, expectedVersion: number) {
    const cur = this.rooms.get(room.id);
    if (!cur || cur.version !== expectedVersion) return false;
    this.rooms.set(room.id, clone(room));
    return true;
  }
  async writeViews(rows: ViewRow[]) {
    for (const row of rows) {
      this.views.set(`${row.roomId}:${row.player}`, clone(row));
      for (const l of this.listeners) l(clone(row));
    }
  }
  async recordJoinFailure(uid: string, at: string) {
    this.failures.push({ uid, at });
  }
  async joinFailures(uid: string, since: string) {
    return this.failures.filter((f) => f.uid === uid && f.at >= since).map((f) => f.at);
  }
  async roomsCreatedSince(uid: string, since: string) {
    return [...this.rooms.values()].filter((r) => r.hostUid === uid && r.createdAt >= since).length;
  }
  onWrite(l: (row: ViewRow) => void) {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
}

/** One simulated device: its own anonymous uid, a clock, and an on/off switch for its connection. */
export class MemoryTransport implements PairTransport {
  online = true;
  /** Every view this device received (to check role privacy). */
  received: PairView[] = [];
  private statusFns = new Set<(s: LinkStatus) => void>();
  constructor(
    private readonly repo: MemoryRoomRepo,
    readonly uid: string,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async call(req: PairRequest): Promise<PairResponse> {
    if (!this.online) throw new Error('offline');
    // Round-trip through JSON, as over the network.
    const res = await handle(clone(req), { uid: this.uid, now: this.clock() }, { repo: this.repo });
    const out = clone(res);
    if (out.view) this.received.push(out.view);
    return out;
  }

  watch(roomId: string, onView: (v: PairView) => void, onStatus: (s: LinkStatus) => void) {
    onStatus(this.online ? 'live' : 'lost');
    this.statusFns.add(onStatus);
    // Row-level security, simulated: a device gets only rows it owns.
    const off = this.repo.onWrite((row) => {
      if (row.roomId !== roomId || row.ownerUid !== this.uid || !this.online) return;
      this.received.push(row.view);
      onView(row.view);
    });
    return () => {
      off();
      this.statusFns.delete(onStatus);
    };
  }

  setOnline(on: boolean) {
    this.online = on;
    for (const f of this.statusFns) f(on ? 'live' : 'lost');
  }
}
