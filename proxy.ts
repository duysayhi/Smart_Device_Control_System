import { NextResponse, type NextRequest } from 'next/server';
import { getSessionAccount } from '@/lib/app-db/auth';

// Agent dashboard APIs. On the public site they are served by the Agent app on the operator's
// computer, reached through /api/agent-gateway (sign-in check + tunnel); see scripts/agent-gateway.mjs.
const AGENT_API = /^\/api\/(agent|ai|auth|commands|devices|executions|fleet|history|ios|skills|teach-recorder|teach-sessions|unified-agent|voice|workspace)(\/.*)?$/;
const desktopControlApi = /^\/api\/(?:agent|commands|devices|executions|fleet|history|ios|skills|teach-recorder|teach-sessions|unified-agent|voice|workspace|ai\/provider)(?:\/|$)/;

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (process.env.VERCEL !== '1' && !process.env.REMOTE_APP_ORIGIN) {
    if (process.env.PHONE_COMMANDER_DESKTOP_SESSION === '1' && desktopControlApi.test(path)) {
      const headers = { 'Cache-Control': 'private, no-store' };
      try {
        if (!await getSessionAccount(request)) return NextResponse.json({ error: 'Vui lòng đăng nhập Agent.' }, { status: 401, headers });
      } catch {
        return NextResponse.json({ error: 'Không kiểm tra được phiên Agent.' }, { status: 503, headers });
      }
    }
    return NextResponse.next();
  }

  // The public site has two main pages: "/" (introduction and downloads) and "/quan-tri" (admin).
  // /remote and /remote/phone stay as working sub-pages (the Windows app's support window and the
  // customer receiver); every other old entry point redirects to one of the two main pages.
  if (path === '/') return NextResponse.rewrite(new URL('/gioi-thieu', request.url));
  if (path === '/gioi-thieu') return NextResponse.redirect(new URL('/', request.url), 308);
  if (path === '/bang-gia') return NextResponse.redirect(new URL('/', request.url), 307);
  if (path === '/login' || path === '/quan-tri-agent') return NextResponse.redirect(new URL('/quan-tri', request.url), 307);
  if (
    path === '/api/remote-access' ||
    path === '/api/remote-access/' ||
    path === '/api/desktop-download' ||
    path === '/api/android-download' ||
    path.startsWith('/api/agent-gateway/')
  ) return NextResponse.next();
  const agent = AGENT_API.exec(path);
  if (agent) {
    const target = new URL('/api/agent-gateway/' + agent[1] + (agent[2] ?? ''), request.url);
    target.search = request.nextUrl.search;
    return NextResponse.rewrite(target);
  }
  return new NextResponse(null, { status: 404, headers: { 'Cache-Control': 'private, no-store' } });
}

export const config = { matcher: ['/', '/login', '/gioi-thieu', '/bang-gia', '/quan-tri-agent', '/api/:path*', '/owner/:path*'] };
