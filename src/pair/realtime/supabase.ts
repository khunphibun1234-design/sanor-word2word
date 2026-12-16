/**
 * Supabase transport for two-device pairing (Phase 09). Loaded only when a
 * learner chooses two phones. The device signs in anonymously (no email, no
 * name); every request goes to the `pair` Edge Function, which checks it and
 * runs the room rules. The device then listens to its own row in
 * `pair_views` (Row Level Security: a device can read only its own view).
 *
 * The URL and the publishable key come from the build environment
 * (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`). They are public by
 * design; no secret key is ever in the app.
 */
import { createClient } from '@supabase/supabase-js';
import { PAIR_AUTH_KEY, type LinkStatus, type PairTransport } from './adapter';
import type { PairRequest, PairResponse, PairView } from './protocol';

const isResponse = (v: unknown): v is PairResponse => typeof v === 'object' && v !== null && typeof (v as { ok?: unknown }).ok === 'boolean';

export async function connectSupabase(url: string, publishableKey: string): Promise<PairTransport> {
  const client = createClient(url, publishableKey, {
    // The anonymous session is kept so a reload rejoins the same room as the same player.
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: PAIR_AUTH_KEY },
  });
  const { data } = await client.auth.getSession();
  if (!data.session) {
    const r = await client.auth.signInAnonymously();
    if (r.error) throw new Error('SIGN_IN');
  }

  return {
    async call(req: PairRequest): Promise<PairResponse> {
      const { data: body, error } = await client.functions.invoke('pair', { body: req });
      if (!error) {
        if (isResponse(body)) return body;
        throw new Error('BAD_RESPONSE');
      }
      // A refused request still carries the server's answer (e.g. 401 UNAUTHORISED).
      const ctx = (error as { context?: unknown }).context;
      if (ctx instanceof Response) {
        const j: unknown = await ctx.json().catch(() => null);
        if (isResponse(j)) return j;
      }
      throw new Error('NETWORK');
    },

    watch(roomId: string, onView: (v: PairView) => void, onStatus: (s: LinkStatus) => void) {
      const channel = client
        .channel(`pair-${roomId}-${crypto.randomUUID().slice(0, 8)}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'pair_views', filter: `room_id=eq.${roomId}` }, (p) => {
          const row = p.new as { view?: PairView } | undefined;
          if (row?.view) onView(row.view);
        })
        .subscribe((status) => {
          onStatus(status === 'SUBSCRIBED' ? 'live' : status === 'CLOSED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' ? 'lost' : 'connecting');
        });
      return () => {
        void client.removeChannel(channel);
      };
    },
  };
}
