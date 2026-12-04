import { randomUUID } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server';
import {
  allowLocalWorkspace,
  attachSessionCookie,
  createSession,
  ensureLocalQuickUser,
  getSessionUser,
  getUserSettings,
  loginEmailUser,
  registerEmailUser,
  revokeSession,
  SESSION_COOKIE_NAME,
  updateUserSettings,
} from '@/lib/app-db/auth';
import { getAppDatabase } from '@/lib/app-db/database';
import { isLocalMutation } from '@/lib/android/agent/request-origin';

const challengeStore = new Map<string, { challenge: string; userId?: string; expiresAt: number }>();

function getRpInfo(request: NextRequest) {
  const hostHeader = request.headers.get('host') || '127.0.0.1:3002';
  const proto = request.headers.get('x-forwarded-proto') || (process.env.VERCEL === '1' ? 'https' : 'http');
  const rpID = hostHeader.split(':')[0];
  const origin = `${proto}://${hostHeader}`;
  return { rpID, origin, secure: proto === 'https' };
}

const bodySchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('REGISTER'),
    email: z.string().email('Email không hợp lệ.').max(180),
    password: z.string().min(12, 'Mật khẩu tối thiểu 12 ký tự.').max(128),
    displayName: z.string().trim().max(60).optional(),
  }),
  z.object({
    type: z.literal('LOGIN'),
    email: z.string().email('Email không hợp lệ.').max(180),
    password: z.string().min(1, 'Vui lòng nhập mật khẩu.').max(128),
  }),
  z.object({ type: z.literal('LOCAL_QUICK') }),
  z.object({ type: z.literal('LOGOUT') }),
  z.object({
    type: z.literal('UPDATE_PROFILE'),
    displayName: z.string().trim().min(1, 'Tên hiển thị không được trống.').max(60),
  }),
  z.object({
    type: z.literal('UPDATE_SETTINGS'),
    autoRun: z.boolean().optional(),
    adaptiveRecovery: z.boolean().optional(),
    defaultStageView: z.enum(['screen', '3d']).optional(),
  }),
  z.object({ type: z.literal('PASSKEY_REGISTER_START') }),
  z.object({
    type: z.literal('PASSKEY_REGISTER_FINISH'),
    challengeId: z.string().uuid(),
    deviceName: z.string().max(80).optional(),
    response: z.any(),
  }),
  z.object({ type: z.literal('PASSKEY_LOGIN_START') }),
  z.object({
    type: z.literal('PASSKEY_LOGIN_FINISH'),
    challengeId: z.string().uuid(),
    response: z.any(),
  }),
]);

export async function GET(request: NextRequest) {
  try {
    const db = await getAppDatabase();
    const session = await getSessionUser(request);
    if (!session) {
      const passkeyTotal = await db.query<{ count: string }>(`SELECT count(*)::text AS count FROM app_workspace.passkeys`);
      return NextResponse.json(
        {
          authenticated: false,
          requireSignIn: process.env.PHONE_COMMANDER_DESKTOP_SESSION === '1',
          allowLocalQuick: allowLocalWorkspace() && process.env.PHONE_COMMANDER_DESKTOP_SESSION !== '1',
          user: null,
          settings: { autoRun: true, adaptiveRecovery: true, defaultStageView: 'screen' },
          dbEngine: db.engine,
          hasAnyPasskey: Number(passkeyTotal.rows[0]?.count ?? 0) > 0,
        },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }
    const pk = await db.query<{ id: string; device_name: string; created_at: string }>(
      `SELECT id, device_name, created_at FROM app_workspace.passkeys WHERE user_id = $1 ORDER BY created_at DESC`,
      [session.user.id],
    );
    return NextResponse.json(
      {
        authenticated: true,
        requireSignIn: process.env.PHONE_COMMANDER_DESKTOP_SESSION === '1',
        allowLocalQuick: allowLocalWorkspace() && process.env.PHONE_COMMANDER_DESKTOP_SESSION !== '1',
        user: session.user,
        settings: session.settings,
        passkeys: pk.rows,
        dbEngine: db.engine,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể kiểm tra phiên đăng nhập.' },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  if (!isLocalMutation(request)) return NextResponse.json({ error: 'Origin không hợp lệ.' }, { status: 403 });
  const { rpID, origin, secure } = getRpInfo(request);
  try {
    const raw = await request.json();
    const parsed = bodySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ.' }, { status: 400 });
    }
    const data = parsed.data;
    if (data.type === 'LOCAL_QUICK' && (!allowLocalWorkspace() || process.env.PHONE_COMMANDER_DESKTOP_SESSION === '1')) {
      return NextResponse.json({ error: 'Chế độ đăng nhập nhanh chỉ có trên máy cục bộ.' }, { status: 403 });
    }
    const db = await getAppDatabase();
    const ua = request.headers.get('user-agent') ?? '';

    if (data.type === 'REGISTER') {
      const user = await registerEmailUser(db, data.email, data.password, data.displayName);
      const token = await createSession(db, user.id, ua);
      const settings = await getUserSettings(db, user.id);
      const res = NextResponse.json({ success: true, user, settings, dbEngine: db.engine });
      attachSessionCookie(res, token, secure);
      return res;
    }

    if (data.type === 'LOGIN') {
      const user = await loginEmailUser(db, data.email, data.password);
      const token = await createSession(db, user.id, ua);
      const settings = await getUserSettings(db, user.id);
      const res = NextResponse.json({ success: true, user, settings, dbEngine: db.engine });
      attachSessionCookie(res, token, secure);
      return res;
    }

    if (data.type === 'LOCAL_QUICK') {
      const user = await ensureLocalQuickUser(db);
      const token = await createSession(db, user.id, ua);
      const settings = await getUserSettings(db, user.id);
      const res = NextResponse.json({ success: true, user, settings, dbEngine: db.engine });
      attachSessionCookie(res, token, secure);
      return res;
    }

    if (data.type === 'LOGOUT') {
      const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
      await revokeSession(db, token);
      const res = NextResponse.json({ success: true });
      attachSessionCookie(res, null, secure);
      return res;
    }

    if (data.type === 'UPDATE_PROFILE') {
      const session = await getSessionUser(request);
      if (!session) return NextResponse.json({ error: 'Vui lòng đăng nhập.' }, { status: 401 });
      await db.query(`UPDATE app_workspace.users SET display_name = $1 WHERE id = $2`, [
        data.displayName,
        session.user.id,
      ]);
      return NextResponse.json({ success: true, user: { ...session.user, displayName: data.displayName } });
    }

    if (data.type === 'UPDATE_SETTINGS') {
      const session = await getSessionUser(request);
      if (!session && (!allowLocalWorkspace() || process.env.PHONE_COMMANDER_DESKTOP_SESSION === '1')) {
        return NextResponse.json({ error: 'Vui lòng đăng nhập.' }, { status: 401 });
      }
      const user = session?.user ?? (await ensureLocalQuickUser(db));
      const settings = await updateUserSettings(db, user.id, {
        autoRun: data.autoRun,
        adaptiveRecovery: data.adaptiveRecovery,
        defaultStageView: data.defaultStageView,
      });
      return NextResponse.json({ success: true, settings });
    }

    if (data.type === 'PASSKEY_REGISTER_START') {
      const session = await getSessionUser(request);
      if (!session) return NextResponse.json({ error: 'Hãy đăng nhập trước khi thêm Passkey.' }, { status: 401 });
      const existing = await db.query<{ credential_id: string }>(
        `SELECT credential_id FROM app_workspace.passkeys WHERE user_id = $1`,
        [session.user.id],
      );
      const options = await generateRegistrationOptions({
        rpName: 'Phone Commander',
        rpID,
        userName: session.user.email,
        userDisplayName: session.user.displayName,
        attestationType: 'none',
        excludeCredentials: existing.rows.map((r) => ({ id: r.credential_id })),
        authenticatorSelection: { residentKey: 'preferred', userVerification: 'preferred' },
      });
      const challengeId = randomUUID();
      challengeStore.set(challengeId, { challenge: options.challenge, userId: session.user.id, expiresAt: Date.now() + 180_000 });
      return NextResponse.json({ success: true, challengeId, options });
    }

    if (data.type === 'PASSKEY_REGISTER_FINISH') {
      const session = await getSessionUser(request);
      const saved = challengeStore.get(data.challengeId);
      challengeStore.delete(data.challengeId);
      if (!session || !saved || saved.userId !== session.user.id || saved.expiresAt < Date.now()) {
        return NextResponse.json({ error: 'Phiên đăng ký Passkey đã hết hạn. Hãy thử lại.' }, { status: 400 });
      }
      const verification = await verifyRegistrationResponse({
        response: data.response,
        expectedChallenge: saved.challenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
      });
      if (!verification.verified || !verification.registrationInfo) {
        return NextResponse.json({ error: 'Xác minh Passkey thất bại.' }, { status: 400 });
      }
      const { credential } = verification.registrationInfo;
      await db.query(
        `INSERT INTO app_workspace.passkeys (id, user_id, credential_id, public_key, counter, device_name)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          randomUUID(),
          session.user.id,
          credential.id,
          Buffer.from(credential.publicKey).toString('base64url'),
          credential.counter,
          data.deviceName || 'Windows Hello / Passkey',
        ],
      );
      return NextResponse.json({ success: true });
    }

    if (data.type === 'PASSKEY_LOGIN_START') {
      const all = await db.query<{ credential_id: string }>(`SELECT p.credential_id FROM app_workspace.passkeys p
        JOIN app_workspace.users u ON u.id = p.user_id WHERE u.disabled_at IS NULL LIMIT 50`);
      if (!all.rows.length) {
        return NextResponse.json({ error: 'Chưa có Passkey nào được đăng ký trên máy này.' }, { status: 404 });
      }
      const options = await generateAuthenticationOptions({
        rpID,
        allowCredentials: all.rows.map((r) => ({ id: r.credential_id })),
        userVerification: 'preferred',
      });
      const challengeId = randomUUID();
      challengeStore.set(challengeId, { challenge: options.challenge, expiresAt: Date.now() + 180_000 });
      return NextResponse.json({ success: true, challengeId, options });
    }

    if (data.type === 'PASSKEY_LOGIN_FINISH') {
      const saved = challengeStore.get(data.challengeId);
      challengeStore.delete(data.challengeId);
      if (!saved || saved.expiresAt < Date.now()) {
        return NextResponse.json({ error: 'Phiên đăng nhập Passkey đã hết hạn.' }, { status: 400 });
      }
      const credId = String(data.response?.id ?? '');
      const { rows } = await db.query<{
        id: string;
        user_id: string;
        credential_id: string;
        public_key: string;
        counter: number;
      }>(`SELECT * FROM app_workspace.passkeys WHERE credential_id = $1 LIMIT 1`, [credId]);
      if (!rows.length) {
        return NextResponse.json({ error: 'Không tìm thấy Passkey khớp trong hệ thống.' }, { status: 401 });
      }
      const pk = rows[0];
      const verification = await verifyAuthenticationResponse({
        response: data.response,
        expectedChallenge: saved.challenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
        credential: {
          id: pk.credential_id,
          publicKey: new Uint8Array(Buffer.from(pk.public_key, 'base64url')),
          counter: pk.counter,
        },
      });
      if (!verification.verified) {
        return NextResponse.json({ error: 'Xác thực Passkey không hợp lệ.' }, { status: 401 });
      }
      await db.query(`UPDATE app_workspace.passkeys SET counter = $1 WHERE id = $2`, [
        verification.authenticationInfo.newCounter,
        pk.id,
      ]);
      const userRows = await db.query(`SELECT * FROM app_workspace.users WHERE id = $1 AND disabled_at IS NULL LIMIT 1`, [pk.user_id]);
      if (!userRows.rows.length) return NextResponse.json({ error: 'Tài khoản không tồn tại.' }, { status: 404 });
      const token = await createSession(db, pk.user_id, ua);
      const settings = await getUserSettings(db, pk.user_id);
      const u = userRows.rows[0];
      const user = {
        id: String(u.id),
        email: String(u.email),
        displayName: String(u.display_name),
        avatarColor: String(u.avatar_color ?? '#00e5ff'),
        authProvider: 'passkey' as const,
        role: (u.role as 'owner' | 'member') ?? 'owner',
        createdAt: new Date(String(u.created_at)).toISOString(),
        lastLoginAt: new Date().toISOString(),
      };
      const res = NextResponse.json({ success: true, user, settings, dbEngine: db.engine });
      attachSessionCookie(res, token, secure);
      return res;
    }

    return NextResponse.json({ error: 'Yêu cầu không được hỗ trợ.' }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Lỗi xác thực tài khoản.' },
      { status: 400 },
    );
  }
}
