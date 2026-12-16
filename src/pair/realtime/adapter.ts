/**
 * RealtimePairAdapter (spec §8.1, PROMPT 09): the app's side of two-device
 * pairing. It sends actions and receives this device's view; it never
 * computes a result itself. The transport (Supabase, or memory in tests) is
 * loaded only when two-device play is used, so one-device play needs no
 * network, account or library.
 */
import type { PairAction, PairRequest, PairResponse, PairView } from './protocol';
import type { HostChoices } from './protocol';

/** Where the Supabase client keeps this device's anonymous session (removed by "Erase all data"). */
export const PAIR_AUTH_KEY = 'sanor-word2world:pair-auth';

/** 'live': receiving updates; 'connecting': (re)connecting; 'lost': no connection right now. */
export type LinkStatus = 'connecting' | 'live' | 'lost';

export interface PairTransport {
  call(req: PairRequest): Promise<PairResponse>;
  /** Push updates of this device's own view (the server only ever sends a device its own row). */
  watch(roomId: string, onView: (v: PairView) => void, onStatus: (s: LinkStatus) => void): () => void;
}

export class RealtimePairAdapter {
  readonly mode = 'realtime' as const;
  private transport: Promise<PairTransport> | null = null;
  constructor(private readonly connect: (() => Promise<PairTransport>) | null) {}

  /** Configured for this build and the device is online. One-device play is always the fallback. */
  available(): boolean {
    if (!this.connect) return false;
    return typeof navigator === 'undefined' || navigator.onLine !== false;
  }

  private async t(): Promise<PairTransport> {
    if (!this.connect) throw new Error('NOT_CONFIGURED');
    this.transport ??= this.connect().catch((e: unknown) => {
      this.transport = null; // try again next time
      throw e;
    });
    return this.transport;
  }

  private async call(req: PairRequest): Promise<PairResponse> {
    try {
      return await (await this.t()).call(req);
    } catch {
      return { ok: false, error: 'OFFLINE' };
    }
  }

  create(choices: HostChoices) {
    return this.call({ op: 'create', choices });
  }
  joinByCode(code: string) {
    return this.call({ op: 'join', code });
  }
  joinByLink(roomId: string, token: string) {
    return this.call({ op: 'join-link', roomId, token });
  }
  act(roomId: string, version: number, action: PairAction) {
    return this.call({ op: 'act', roomId, version, action });
  }
  resume(roomId: string) {
    return this.call({ op: 'resume', roomId });
  }
  leave(roomId: string) {
    return this.call({ op: 'leave', roomId });
  }

  /** Returns a stop function. If the transport cannot load, reports 'lost'. */
  watch(roomId: string, onView: (v: PairView) => void, onStatus: (s: LinkStatus) => void): () => void {
    let stop: (() => void) | null = null;
    let stopped = false;
    onStatus('connecting');
    this.t().then(
      (t) => {
        if (!stopped) stop = t.watch(roomId, onView, onStatus);
      },
      () => onStatus('lost'),
    );
    return () => {
      stopped = true;
      stop?.();
    };
  }
}

/** Join links (QR code): `#join=<roomId>.<token>`. The token is short-lived and holds no personal data. */
export const JOIN_HASH = 'join=';
export function joinLink(base: string, roomId: string, token: string): string {
  return `${base.split('#')[0]}#${JOIN_HASH}${roomId}.${token}`;
}
export function parseJoinHash(hash: string): { roomId: string; token: string } | null {
  const m = /^#?join=([0-9a-f-]{36})\.([0-9a-f]{32})$/.exec(hash);
  return m ? { roomId: m[1]!, token: m[2]! } : null;
}
