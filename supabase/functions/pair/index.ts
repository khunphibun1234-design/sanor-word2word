/**
 * Supabase Edge Function `pair` (Phase 09). A thin wrapper: it checks the
 * device's (anonymous) sign-in, then runs the shared server rules in
 * `src/pair/realtime/server.ts` against Postgres. Built into one file by
 * `npm run build:edge`; the service-role key comes from the function's own
 * environment and never appears in the app or the repository.
 * Request bodies are never logged.
 */
import { createClient } from 'npm:@supabase/supabase-js@2';
import { handle, type RoomRecord, type RoomRepo, type ViewRow } from '../../../src/pair/realtime/server';
import { MAX_REQUEST_BYTES, type PairResponse } from '../../../src/pair/realtime/protocol';

declare const Deno: { env: { get(k: string): string | undefined }; serve(h: (req: Request) => Promise<Response> | Response): void };

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });

type Row = {
  id: string; code_hash: string; token_hash: string; host_uid: string; guest_uid: string | null; status: RoomRecord['status'];
  closed_reason: RoomRecord['closedReason']; mission: RoomRecord['mission']; ready: RoomRecord['ready']; version: number;
  created_at: string; expires_at: string; join_until: string; last_activity_at: string;
};
const toRow = (r: RoomRecord): Row => ({
  id: r.id, code_hash: r.codeHash, token_hash: r.tokenHash, host_uid: r.hostUid, guest_uid: r.guestUid, status: r.status, closed_reason: r.closedReason,
  mission: r.mission, ready: r.ready, version: r.version, created_at: r.createdAt, expires_at: r.expiresAt, join_until: r.joinUntil, last_activity_at: r.lastActivityAt,
});
const iso = (s: string) => new Date(s).toISOString();
const fromRow = (r: Row): RoomRecord => ({
  id: r.id, codeHash: r.code_hash, tokenHash: r.token_hash, hostUid: r.host_uid, guestUid: r.guest_uid, status: r.status, closedReason: r.closed_reason,
  mission: r.mission, ready: r.ready, version: r.version, createdAt: iso(r.created_at), expiresAt: iso(r.expires_at), joinUntil: iso(r.join_until), lastActivityAt: iso(r.last_activity_at),
});
const must = <T>(res: { data: T; error: { message: string } | null }): T => {
  if (res.error) throw new Error('db');
  return res.data;
};

const repo: RoomRepo = {
  async insert(room) {
    const { error } = await db.from('pair_rooms').insert(toRow(room));
    if (error) {
      if ((error as { code?: string }).code === '23505') return 'CODE_TAKEN';
      throw new Error('db');
    }
    return 'ok';
  },
  async get(id) {
    const row = must(await db.from('pair_rooms').select('*').eq('id', id).maybeSingle()) as Row | null;
    return row ? fromRow(row) : null;
  },
  async findJoinableByCodeHash(codeHash) {
    const row = must(await db.from('pair_rooms').select('*').eq('code_hash', codeHash).neq('status', 'closed').limit(1).maybeSingle()) as Row | null;
    return row ? fromRow(row) : null;
  },
  async update(room, expectedVersion) {
    const { id, ...rest } = toRow(room);
    const rows = must(await db.from('pair_rooms').update(rest).eq('id', id).eq('version', expectedVersion).select('id')) as { id: string }[];
    return rows.length === 1;
  },
  async writeViews(rows: ViewRow[]) {
    const now = new Date().toISOString();
    must(await db.from('pair_views').upsert(rows.map((r) => ({ room_id: r.roomId, player: r.player, owner_uid: r.ownerUid, view: r.view, updated_at: now })), { onConflict: 'room_id,player' }));
  },
  async recordJoinFailure(uid, at) {
    must(await db.from('pair_join_failures').insert({ uid, at }));
  },
  async joinFailures(uid, since) {
    const rows = must(await db.from('pair_join_failures').select('at').eq('uid', uid).gte('at', since)) as { at: string }[];
    return rows.map((r) => iso(r.at));
  },
  async roomsCreatedSince(uid, since) {
    const { count, error } = await db.from('pair_rooms').select('id', { count: 'exact', head: true }).eq('host_uid', uid).gte('created_at', since);
    if (error) throw new Error('db');
    return count ?? 0;
  },
};

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (body: PairResponse, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return reply({ ok: false, error: 'BAD_REQUEST' }, 405);
  const jwt = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: auth } = await db.auth.getUser(jwt);
  if (!auth.user) return reply({ ok: false, error: 'UNAUTHORISED' }, 401);
  const text = await req.text();
  if (text.length > MAX_REQUEST_BYTES) return reply({ ok: false, error: 'BAD_REQUEST' }, 413);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return reply({ ok: false, error: 'BAD_REQUEST' }, 400);
  }
  try {
    return reply(await handle(body, { uid: auth.user.id, now: new Date() }, { repo }));
  } catch {
    console.error('pair: server error'); // no request details
    return reply({ ok: false, error: 'SERVER' }, 500);
  }
});
