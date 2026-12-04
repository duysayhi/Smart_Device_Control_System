// Agent gateway: lets the deployed site reach the Agent app running on this computer.
//
//   browser → Vercel /api/agent-gateway/* (checks the console sign-in)
//           → HTTPS tunnel (ngrok / cloudflared) → this gateway on 127.0.0.1:43210
//           → Agent app on 127.0.0.1:3002
//
// The gateway accepts only requests carrying AGENT_GATEWAY_TOKEN (the same secret is set on
// Vercel), only Agent API paths, and replays them to the local app as same-origin loopback
// requests, so the app's own "local only" guards stay unchanged.
//
//   node scripts/agent-gateway.mjs            (token from AGENT_GATEWAY_TOKEN or .agent-gateway.local)
import { createServer } from 'node:http';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { Readable } from 'node:stream';

const PORT = Number(process.env.AGENT_GATEWAY_PORT ?? 43210);
const TARGET = new URL(process.env.AGENT_GATEWAY_TARGET ?? 'http://127.0.0.1:3002');
const TOKEN_FILE = '.agent-gateway.local';
const token = process.env.AGENT_GATEWAY_TOKEN?.trim()
  || (existsSync(TOKEN_FILE) ? readFileSync(TOKEN_FILE, 'utf8').trim() : '')
  || (() => { const t = randomBytes(32).toString('base64url'); writeFileSync(TOKEN_FILE, t + '\n', { mode: 0o600 }); return t; })();
if (!['127.0.0.1', 'localhost'].includes(TARGET.hostname)) throw new Error('AGENT_GATEWAY_TARGET must be a loopback address.');

// Agent dashboard APIs only. Remote-access and owner passkey routes are never forwarded.
const ALLOWED = /^\/api\/(agent|ai|auth|commands|devices|executions|fleet|history|ios|skills|teach-recorder|teach-sessions|unified-agent|voice|workspace)(\/|$|\?)/;
const HOP = new Set(['connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'proxy-connection', 'te', 'trailer', 'host', 'content-length']);

const validToken = header => {
  const given = Buffer.from(String(header ?? ''));
  const expected = Buffer.from(token);
  return given.length === expected.length && timingSafeEqual(given, expected);
};

const server = createServer(async (request, response) => {
  const started = Date.now();
  const path = request.url ?? '/';
  try {
    if (path === '/__gateway/health') {
      if (!validToken(request.headers['x-agent-gateway-token'])) { response.writeHead(401).end(); return; }
      const app = await fetch(new URL('/api/ai/status', TARGET), { signal: AbortSignal.timeout(5000) }).then(r => r.status).catch(() => 0);
      response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ gateway: 'ok', app: app ? 'ok' : 'down', appStatus: app }));
      return;
    }
    if (!validToken(request.headers['x-agent-gateway-token'])) { response.writeHead(401, { 'content-type': 'application/json' }).end('{"error":"Gateway token required."}'); return; }
    // Check the path after URL normalisation ("/api/devices/../x" becomes "/api/x"), and refuse
    // dot segments or encoded separators outright so the allow-list cannot be stepped around.
    const target = new URL(path, TARGET);
    if (/(^|\/)\.\.?(\/|$)|%2e|%2f|%5c|\\/i.test(path) || target.origin !== TARGET.origin || !ALLOWED.test(target.pathname)) {
      response.writeHead(404, { 'content-type': 'application/json' }).end('{"error":"Path not forwarded."}'); return;
    }

    const headers = {};
    for (const [key, value] of Object.entries(request.headers)) {
      const name = key.toLowerCase();
      if (HOP.has(name) || name.startsWith('x-forwarded') || name.startsWith('x-vercel') || name === 'x-agent-gateway-token' || name === 'origin' || name === 'referer' || name.startsWith('sec-fetch') || name.startsWith('ngrok')) continue;
      headers[name] = Array.isArray(value) ? value.join(', ') : value;
    }
    // Present the request exactly as the local browser would send it.
    headers.host = TARGET.host;
    if (!['GET', 'HEAD'].includes(request.method ?? 'GET')) { headers.origin = TARGET.origin; headers['sec-fetch-site'] = 'same-origin'; }

    const upstream = await fetch(target, {
      method: request.method, headers, redirect: 'manual',
      ...(['GET', 'HEAD'].includes(request.method ?? 'GET') ? {} : { body: Readable.toWeb(request), duplex: 'half' }),
      signal: AbortSignal.timeout(280_000),
    });
    const out = {};
    upstream.headers.forEach((value, key) => { if (!HOP.has(key) && key !== 'set-cookie' && key !== 'content-encoding') out[key] = value; });
    const cookies = upstream.headers.getSetCookie();
    if (cookies.length) out['set-cookie'] = cookies;
    response.writeHead(upstream.status, out);
    if (upstream.body) Readable.fromWeb(upstream.body).pipe(response); else response.end();
    upstream.body?.constructor && response.on('finish', () => console.log(`${request.method} ${path.split('?')[0]} → ${upstream.status} ${Date.now() - started}ms`));
  } catch (error) {
    console.error(`${request.method} ${path.split('?')[0]} failed:`, error instanceof Error ? error.message : error);
    if (!response.headersSent) response.writeHead(502, { 'content-type': 'application/json' }).end('{"error":"Agent app on this computer is not reachable."}');
    else response.destroy();
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Agent gateway on http://127.0.0.1:${PORT} → ${TARGET.origin}`);
  console.log(`Token: ${TOKEN_FILE} (set the same value as AGENT_GATEWAY_TOKEN on Vercel)`);
  console.log(`Expose it: ngrok http ${PORT}   or   cloudflared tunnel --url http://127.0.0.1:${PORT}`);
});
