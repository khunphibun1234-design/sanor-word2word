/**
 * Local test backend for the two-browser E2E test (Phase 09). It runs the same
 * room rules as the Edge Function (src/pair/realtime/server.ts) on an
 * in-memory repo, over HTTP + Server-Sent Events. Test use only: it trusts
 * the `x-test-uid` header in place of an authenticated anonymous user.
 */
import { build } from 'esbuild';
import { createServer } from 'node:http';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const port = Number(process.env.PAIR_TEST_PORT ?? 4180);
const out = 'node_modules/.cache/pair-test/server.mjs';
mkdirSync('node_modules/.cache/pair-test', { recursive: true });
await build({ entryPoints: ['scripts/pair-test-entry.ts'], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning' });
const { MemoryRoomRepo, handle } = await import(pathToFileURL(out).href);

const repo = new MemoryRoomRepo();
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, x-test-uid', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
const json = (res, code, body) => {
  res.writeHead(code, { ...cors, 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
};

createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://localhost:${port}`);
  if (req.method === 'OPTIONS') return res.writeHead(204, cors).end();
  if (url.pathname === '/health') return json(res, 200, { ok: true });
  if (url.pathname === '/pair' && req.method === 'POST') {
    const uid = String(req.headers['x-test-uid'] ?? '');
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', async () => {
      if (!/^[0-9a-f-]{36}$/.test(uid)) return json(res, 401, { ok: false, error: 'UNAUTHORISED' });
      if (body.length > 2048) return json(res, 413, { ok: false, error: 'BAD_REQUEST' });
      let parsed;
      try {
        parsed = JSON.parse(body);
      } catch {
        return json(res, 400, { ok: false, error: 'BAD_REQUEST' });
      }
      json(res, 200, await handle(parsed, { uid, now: new Date() }, { repo }));
    });
    return;
  }
  if (url.pathname === '/watch') {
    const room = url.searchParams.get('room');
    const uid = url.searchParams.get('uid');
    res.writeHead(200, { ...cors, 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
    res.write(': open\n\n');
    // Same rule as Row Level Security: a device only ever receives its own row.
    const off = repo.onWrite((row) => {
      if (row.roomId === room && row.ownerUid === uid) res.write(`data: ${JSON.stringify(row.view)}\n\n`);
    });
    req.on('close', off);
    return;
  }
  // Test hook: make a room's time run out (expiry is checked lazily on the next request).
  if (url.pathname === '/__expire' && req.method === 'POST') {
    for (const r of repo.rooms.values()) r.expiresAt = new Date(Date.now() - 1000).toISOString();
    return json(res, 200, { ok: true });
  }
  json(res, 404, { ok: false });
}).listen(port, () => console.log(`pair test server on ${port}`));
