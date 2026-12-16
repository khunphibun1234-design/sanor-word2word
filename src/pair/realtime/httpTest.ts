/**
 * Test-only transport: talks to `scripts/pair-test-server.mjs`, which runs the
 * same server rules (`server.ts`) in memory. Used by the two-browser E2E test
 * because the test machine cannot reach the real backend. Each browser
 * context is one device with its own random id (sessionStorage).
 */
import type { LinkStatus, PairTransport } from './adapter';
import type { PairRequest, PairResponse, PairView } from './protocol';

export async function connectTestServer(base: string): Promise<PairTransport> {
  let uid = sessionStorage.getItem('pair-test-uid');
  if (!uid) {
    uid = crypto.randomUUID();
    sessionStorage.setItem('pair-test-uid', uid);
  }
  const id = uid;
  return {
    async call(req: PairRequest) {
      const r = await fetch(`${base}/pair`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-test-uid': id }, body: JSON.stringify(req) });
      return (await r.json()) as PairResponse;
    },
    watch(roomId: string, onView: (v: PairView) => void, onStatus: (s: LinkStatus) => void) {
      const es = new EventSource(`${base}/watch?room=${encodeURIComponent(roomId)}&uid=${encodeURIComponent(id)}`);
      es.onopen = () => onStatus('live');
      es.onerror = () => onStatus(es.readyState === EventSource.CLOSED ? 'lost' : 'connecting');
      es.onmessage = (e: MessageEvent<string>) => onView(JSON.parse(e.data) as PairView);
      return () => es.close();
    },
  };
}
