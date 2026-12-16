/**
 * Which two-device backend this build uses. With no configuration the app
 * offers one-device play only. Values are replaced at build time, so an
 * unconfigured build contains no backend code at all.
 */
import type { PairTransport } from './adapter';

export function pairConnector(): (() => Promise<PairTransport>) | null {
  // Read each value directly from import.meta.env so the build can drop unused backends.
  // End-to-end tests only: a local test server running the same room rules.
  if (import.meta.env.VITE_PAIR_TEST_SERVER) {
    const testServer = import.meta.env.VITE_PAIR_TEST_SERVER as string;
    return () => import('./httpTest').then((m) => m.connectTestServer(testServer));
  }
  if (import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) {
    const url = import.meta.env.VITE_SUPABASE_URL as string;
    const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;
    return () => import('./supabase').then((m) => m.connectSupabase(url, key));
  }
  return null;
}
