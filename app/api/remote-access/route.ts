import { isIP } from 'node:net';
import { NextResponse, type NextRequest } from 'next/server';
import { isLocalMutation, isLocalSameOrigin } from '@/lib/android/agent/request-origin';
import { RemoteError } from '@/lib/remote-access/service';
import { remoteAccessService } from '@/lib/remote-access/server';

const accountCookie = 'pc_remote_account';
const deviceCookie = 'pc_remote_device';
const headers = { 'Cache-Control': 'private, no-store' };

function isNativeCompanionRequest(request: NextRequest): boolean {
  return (
    request.headers.get('x-native-companion') === 'android-v1' &&
    !request.headers.get('origin') &&
    !request.headers.get('sec-fetch-site')
  );
}

function authorize(request: NextRequest, mutation: boolean) {
  const configured = process.env.REMOTE_APP_ORIGIN;
  const onVercel = process.env.VERCEL === '1';
  const nativeClient = isNativeCompanionRequest(request);

  if (!configured && !onVercel) {
    if (nativeClient) {
      const host = request.headers.get('host') ?? '';
      if (/^(?:localhost|127\.0\.0\.1)(?::\d+)?$/i.test(host)) return false;
      throw new RemoteError(403, 'Client native chỉ được kết nối đúng máy chủ đã cấu hình.');
    }
    if (mutation ? isLocalMutation(request) : isLocalSameOrigin(request)) return false;
    throw new RemoteError(403, 'Trang này chỉ nhận yêu cầu cùng địa chỉ web.');
  }
  const previewOrigins = onVercel && process.env.VERCEL_ENV === 'preview'
    ? [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL]
      .filter(host => typeof host === 'string' && /^[a-z0-9-]+\.vercel\.app$/.test(host))
      .map(host => `https://${host}`)
    : [];
  const allowed = configured ? [configured] : previewOrigins;
  if (!allowed.length) throw new RemoteError(503, 'Cần cấu hình địa chỉ HTTPS cho bản public.');
  let addresses: URL[];
  try {
    addresses = allowed.map(value => {
      const address = new URL(value);
      if (address.protocol !== 'https:' || address.origin !== value) throw Error('Invalid public origin');
      return address;
    });
  } catch { throw new RemoteError(503, 'Địa chỉ bản public phải là origin HTTPS.'); }
  const host = request.headers.get('host');
  const origin = request.headers.get('origin');
  const proto = request.headers.get('x-forwarded-proto');
  if (nativeClient) {
    if (proto && proto !== 'https') {
      throw new RemoteError(403, 'Client native bắt buộc dùng HTTPS.');
    }
    if (addresses.some(address => address.host === host)) return true;
    throw new RemoteError(403, 'Host không khớp với địa chỉ HTTPS đã cấu hình.');
  }
  if (!addresses.some(address => address.host === host && (origin === address.origin || !mutation && !origin))) {
    throw new RemoteError(403, 'Hãy dùng đúng địa chỉ web đã cấu hình.');
  }
  return true;
}

async function database() {
  return remoteAccessService();
}

// Comma-separated emails allowed to open /quan-tri, e.g. REMOTE_ADMIN_EMAILS=admin@example.com
function adminEmails(): ReadonlySet<string> {
  return new Set((process.env.REMOTE_ADMIN_EMAILS ?? '').split(',').map(email => email.trim().toLowerCase()).filter(Boolean));
}

function identity(request: NextRequest) {
  const getToken = (name: string) => {
    const value = request.cookies.get(name)?.value;
    return value && /^[A-Za-z0-9_-]{43}$/.test(value) ? value : undefined;
  };
  const native = isNativeCompanionRequest(request);
  let deviceToken = native ? undefined : getToken(deviceCookie);
  if (native) {
    const auth = request.headers.get('authorization') ?? '';
    const match = /^Bearer\s+([A-Za-z0-9_-]{43})$/.exec(auth.trim());
    if (match) deviceToken = match[1];
  }
  const address = request.headers.get('x-vercel-forwarded-for') ?? '';
  return { account: native ? undefined : getToken(accountCookie), device: deviceToken, native,
    network: process.env.VERCEL === '1' && isIP(address) ? address : 'default' };
}

async function readJson(request: NextRequest, limit: number): Promise<unknown> {
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') throw new RemoteError(415, 'Chỉ nhận JSON.');
  const reader = request.body?.getReader();
  if (!reader) throw new RemoteError(400, 'Thiếu dữ liệu.');
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) {
        void reader.cancel().catch(() => undefined);
        throw new RemoteError(413, 'Yêu cầu quá lớn.');
      }
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch (error) {
    if (error instanceof RemoteError) throw error;
    throw new RemoteError(400, 'JSON không hợp lệ.');
  }
}

function failure(error: unknown) {
  if (error instanceof RemoteError) {
    return NextResponse.json({ error: error.message }, { status: error.status, headers });
  }
  const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
  if (code === '42703' || code === '42P01') {
    return NextResponse.json({ error: 'Chức năng này cần cập nhật cấu trúc database hỗ trợ từ xa.' }, { status: 409, headers });
  }
  console.error('Remote access request failed', {
    code: typeof code === 'string' && /^[A-Z0-9_]{2,45}$/.test(code) ? code : 'UNKNOWN',
  });
  return NextResponse.json({ error: 'Database chưa sẵn sàng. Thử lại sau vài giây.' }, { status: 503, headers });
}

export async function GET(request: NextRequest) {
  try {
    const secure = authorize(request, false);
    const service = await database();
    const user = identity(request);
    const view = request.nextUrl.searchParams.get('view');
    const admins = adminEmails();
    const result = view === 'device' || user.native ? await service.deviceView(user)
      : view === 'admin' ? await service.adminView(user, admins)
      : view === 'admin-users' ? await service.adminUsers(user, admins, request.nextUrl.searchParams.get('q') ?? '', request.nextUrl.searchParams.get('after'))
      : view === 'admin-devices' ? await service.adminDevices(user, admins, request.nextUrl.searchParams.get('q') ?? '')
      : view === 'admin-sessions' ? await service.adminSessions(user, admins)
      : view === 'account' ? await service.accountView(user, admins)
      : await service.ownerView(user, admins);
    const response = NextResponse.json(result, { headers });
    // Sign-ins made before the account cookie became site-wide only reach this API, so the Agent
    // pages would bounce them back to sign-in. Re-issue the valid session at "/". The old cookie is
    // only expired on sign-out: a second same-named Set-Cookie here makes clients that key cookies by
    // name alone (scripts, native apps) drop the session they were just given.
    if (user.account && 'account' in result && result.account) {
      response.cookies.set(accountCookie, user.account, { httpOnly: true, secure, sameSite: 'strict', path: '/', maxAge: 7 * 86400 });
    }
    return response;
  } catch (error) { return failure(error); }
}

export async function POST(request: NextRequest) {
  try {
    const secure = authorize(request, true);
    const nativeClient = isNativeCompanionRequest(request);
    const user = identity(request);
    const payload = await readJson(request, nativeClient && user.device ? 202_000 : 24_000);
    if (nativeClient) {
      const action = typeof payload === 'object' && payload !== null ? payload as { type?: unknown; side?: unknown } : {};
      if (!['pair', 'respond', 'unpair', 'android-poll', 'android-finish'].includes(String(action.type)) &&
          !(action.type === 'end' && action.side === 'device')) {
        throw new RemoteError(403, 'Client native chỉ được phép gọi các thao tác phía thiết bị.');
      }
    }
    const result = await (await database()).mutate(payload, user, request.signal, adminEmails());
    const responseData = nativeClient && result.deviceCookie
      ? { ...(result.data as Record<string, unknown>), deviceToken: result.deviceCookie }
      : result.data;
    const response = NextResponse.json(responseData, { headers });
    // The console sign-in also unlocks the Agent pages and /api/agent-gateway, so the account
    // cookie is site-wide; the device cookie stays scoped to this API.
    for (const [name, value, days, path] of [[accountCookie, result.accountCookie, 7, '/'], [deviceCookie, result.deviceCookie, 90, '/api/remote-access']] as const) {
      if (value !== undefined) response.cookies.set(name, value, {
        httpOnly: true, secure, sameSite: 'strict', path, maxAge: value ? days * 86400 : 0,
      });
    }
    if (result.accountCookie === '') {
      // On sign-out also expire the account cookie from before it became site-wide.
      response.headers.append('Set-Cookie', `${accountCookie}=; Path=/api/remote-access; Max-Age=0; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}`);
    }
    return response;
  } catch (error) { return failure(error); }
}
