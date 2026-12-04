import { NextResponse, type NextRequest } from 'next/server';
import { accountToken, remoteAccessService } from '@/lib/remote-access/server';

// Forwards the Agent dashboard's API calls from the deployed site to the Agent app on the operator's
// computer (scripts/agent-gateway.mjs, reached through an HTTPS tunnel). Only signed-in console
// accounts get through; the shared AGENT_GATEWAY_TOKEN proves to the gateway that the call came
// from this deployment. proxy.ts rewrites /api/<agent route> here on the public site.
export const maxDuration = 300;

const HOP = new Set(['connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'host', 'content-length', 'content-encoding']);
const json = (status: number, error: string) => NextResponse.json({ error }, { status, headers: { 'Cache-Control': 'private, no-store' } });

async function forward(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const base = process.env.AGENT_GATEWAY_URL?.trim();
  const token = process.env.AGENT_GATEWAY_TOKEN?.trim();
  if (!base || !token) return json(503, 'Agent chưa được kết nối với máy tính điều khiển.');

  try {
    const account = await (await remoteAccessService()).signedIn({ account: accountToken(request.cookies), network: 'gateway' });
    if (!account) return json(401, 'Hãy đăng nhập Bảng quản trị trước khi dùng Agent.');
  } catch { return json(503, 'Không kiểm tra được phiên đăng nhập.'); }

  const { path } = await params;
  if (path.some(segment => segment === '.' || segment === '..' || /[\\/]/.test(segment))) return json(404, 'Không có trang này.');
  const target = new URL('/api/' + path.map(encodeURIComponent).join('/') + request.nextUrl.search, base);
  const headers = new Headers();
  for (const name of ['content-type', 'accept', 'accept-language', 'range', 'last-event-id']) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  // Only the Agent app's own cookies travel to the computer; the console sign-in stays here.
  const cookies = request.cookies.getAll().filter(c => !c.name.startsWith('pc_remote_')).map(c => `${c.name}=${c.value}`).join('; ');
  if (cookies) headers.set('cookie', cookies);
  headers.set('x-agent-gateway-token', token);
  headers.set('ngrok-skip-browser-warning', '1');

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method: request.method, headers, redirect: 'manual', cache: 'no-store',
      ...(['GET', 'HEAD'].includes(request.method) ? {} : { body: request.body, duplex: 'half' } as RequestInit),
      signal: AbortSignal.timeout(290_000),
    });
  } catch { return json(502, 'Không kết nối được máy tính điều khiển. Kiểm tra cổng Agent và đường hầm.'); }

  const out = new Headers();
  upstream.headers.forEach((value, key) => { if (!HOP.has(key) && key !== 'set-cookie') out.set(key, value); });
  for (const cookie of upstream.headers.getSetCookie()) out.append('set-cookie', cookie.replace(/;\s*domain=[^;]*/i, ''));
  out.set('cache-control', upstream.headers.get('cache-control') ?? 'private, no-store');
  return new NextResponse(upstream.body, { status: upstream.status, headers: out });
}

export { forward as GET, forward as POST, forward as PUT, forward as PATCH, forward as DELETE };
