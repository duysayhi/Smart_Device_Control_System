import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import type { NextRequest, NextResponse } from 'next/server';
import { getAppDatabase, type AppDatabase } from './database';

export const SESSION_COOKIE_NAME = 'pc_session';
const LOCAL_QUICK_EMAIL = 'local@phonecmd.local';
const SESSION_TTL_DAYS = 30;
const AVATAR_COLORS = ['#00e5ff', '#ffb703', '#34d399', '#38bdf8', '#fb7185', '#a78bfa'];

export interface AppUser {
  id: string;
  email: string;
  displayName: string;
  avatarColor: string;
  authProvider: 'email' | 'passkey' | 'local';
  role: 'owner' | 'member';
  createdAt: string;
  lastLoginAt: string;
}

export interface UserSettings {
  autoRun: boolean;
  adaptiveRecovery: boolean;
  defaultStageView: 'screen' | '3d';
}

const DEFAULT_SETTINGS: UserSettings = {
  autoRun: true,
  adaptiveRecovery: true,
  defaultStageView: 'screen',
};

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string | null | undefined): boolean {
  if (!stored || !stored.includes(':')) return false;
  const [salt, keyHex] = stored.split(':');
  if (!salt || !keyHex) return false;
  const derived = scryptSync(password, salt, 64);
  const expected = Buffer.from(keyHex, 'hex');
  if (derived.length !== expected.length) return false;
  return timingSafeEqual(derived, expected);
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function mapUserRow(row: Record<string, unknown>): AppUser {
  return {
    id: String(row.id),
    email: String(row.email),
    displayName: String(row.display_name),
    avatarColor: String(row.avatar_color ?? '#00e5ff'),
    authProvider: (row.auth_provider as AppUser['authProvider']) ?? 'email',
    role: (row.role as AppUser['role']) ?? 'owner',
    createdAt: new Date(String(row.created_at)).toISOString(),
    lastLoginAt: new Date(String(row.last_login_at)).toISOString(),
  };
}

export async function getUserSettings(db: AppDatabase, userId: string): Promise<UserSettings> {
  const { rows } = await db.query(
    `SELECT auto_run, adaptive_recovery, default_stage_view FROM app_workspace.user_settings WHERE user_id = $1`,
    [userId],
  );
  if (!rows.length) {
    await db.query(
      `INSERT INTO app_workspace.user_settings (user_id, auto_run, adaptive_recovery, default_stage_view)
       VALUES ($1, $2, $3, $4) ON CONFLICT (user_id) DO NOTHING`,
      [userId, DEFAULT_SETTINGS.autoRun, DEFAULT_SETTINGS.adaptiveRecovery, DEFAULT_SETTINGS.defaultStageView],
    );
    return { ...DEFAULT_SETTINGS };
  }
  const r = rows[0];
  return {
    autoRun: Boolean(r.auto_run),
    adaptiveRecovery: Boolean(r.adaptive_recovery),
    defaultStageView: r.default_stage_view === '3d' ? '3d' : 'screen',
  };
}

export async function updateUserSettings(
  db: AppDatabase,
  userId: string,
  patch: Partial<UserSettings>,
): Promise<UserSettings> {
  const current = await getUserSettings(db, userId);
  const next: UserSettings = {
    autoRun: patch.autoRun ?? current.autoRun,
    adaptiveRecovery: patch.adaptiveRecovery ?? current.adaptiveRecovery,
    defaultStageView: patch.defaultStageView ?? current.defaultStageView,
  };
  await db.query(
    `INSERT INTO app_workspace.user_settings (user_id, auto_run, adaptive_recovery, default_stage_view, updated_at)
     VALUES ($1, $2, $3, $4, now())
     ON CONFLICT (user_id) DO UPDATE SET
       auto_run = EXCLUDED.auto_run,
       adaptive_recovery = EXCLUDED.adaptive_recovery,
       default_stage_view = EXCLUDED.default_stage_view,
       updated_at = now()`,
    [userId, next.autoRun, next.adaptiveRecovery, next.defaultStageView],
  );
  return next;
}

export async function createSession(db: AppDatabase, userId: string, userAgent = ''): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 86400_000).toISOString();
  const { rows } = await db.query(
    `INSERT INTO app_workspace.sessions (id, user_id, token_hash, user_agent, expires_at)
     SELECT $1, id, $3, $4, $5 FROM app_workspace.users
     WHERE id = $2 AND disabled_at IS NULL FOR UPDATE
     RETURNING id`,
    [randomUUID(), userId, tokenHash, userAgent.slice(0, 200), expiresAt],
  );
  if (!rows.length) throw new Error('Tài khoản Agent đã bị khóa.');
  await db.query(`UPDATE app_workspace.users SET last_login_at = now() WHERE id = $1`, [userId]);
  return token;
}

export function attachSessionCookie(response: NextResponse, token: string | null, secure: boolean) {
  response.cookies.set(SESSION_COOKIE_NAME, token ?? '', {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge: token ? SESSION_TTL_DAYS * 86400 : 0,
  });
}

export function allowLocalWorkspace() {
  return process.env.VERCEL !== '1' && !process.env.REMOTE_APP_ORIGIN;
}

export async function getSessionAccount(request: NextRequest): Promise<{ user: AppUser; db: AppDatabase } | null> {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token || token.length < 20) return null;
  const db = await getAppDatabase();
  const { rows } = await db.query(
    `SELECT u.* FROM app_workspace.sessions s
     JOIN app_workspace.users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > now() AND u.disabled_at IS NULL
     LIMIT 1`,
    [hashToken(token)],
  );
  if (!rows.length) return null;
  const user = mapUserRow(rows[0]);
  if (!allowLocalWorkspace() && user.email === LOCAL_QUICK_EMAIL) return null;
  return { user, db };
}

export async function getSessionUser(request: NextRequest): Promise<{ user: AppUser; settings: UserSettings; db: AppDatabase } | null> {
  const session = await getSessionAccount(request);
  return session && { ...session, settings: await getUserSettings(session.db, session.user.id) };
}

export async function ensureLocalQuickUser(db: AppDatabase): Promise<AppUser> {
  const email = LOCAL_QUICK_EMAIL;
  const existing = await db.query(`SELECT * FROM app_workspace.users WHERE email = $1 LIMIT 1`, [email]);
  if (existing.rows.length) {
    return mapUserRow(existing.rows[0]);
  }
  const id = randomUUID();
  const inserted = await db.query(
    `INSERT INTO app_workspace.users (id, email, display_name, avatar_color, auth_provider, role)
     VALUES ($1, $2, $3, $4, 'local', 'owner') RETURNING *`,
    [id, email, 'Chủ máy cục bộ', '#00e5ff'],
  );
  await getUserSettings(db, id);
  return mapUserRow(inserted.rows[0]);
}

export async function registerEmailUser(
  db: AppDatabase,
  emailRaw: string,
  password: string,
  displayNameRaw?: string,
): Promise<AppUser> {
  const email = emailRaw.trim().toLowerCase();
  const existing = await db.query(`SELECT id FROM app_workspace.users WHERE email = $1 LIMIT 1`, [email]);
  if (existing.rows.length) {
    throw new Error('Email này đã được đăng ký. Hãy chuyển sang tab Đăng nhập.');
  }
  const id = randomUUID();
  const displayName = (displayNameRaw?.trim() || email.split('@')[0] || 'Người dùng').slice(0, 60);
  const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
  const inserted = await db.query(
    `INSERT INTO app_workspace.users (id, email, display_name, avatar_color, auth_provider, password_hash, role)
     VALUES ($1, $2, $3, $4, 'email', $5, 'owner') RETURNING *`,
    [id, email, displayName, avatarColor, hashPassword(password)],
  );
  await getUserSettings(db, id);
  return mapUserRow(inserted.rows[0]);
}

export async function loginEmailUser(db: AppDatabase, emailRaw: string, password: string): Promise<AppUser> {
  const email = emailRaw.trim().toLowerCase();
  const { rows } = await db.query(`SELECT * FROM app_workspace.users WHERE email = $1 LIMIT 1`, [email]);
  if (!rows.length || rows[0].disabled_at || !verifyPassword(password, String(rows[0].password_hash ?? ''))) {
    throw new Error('Email hoặc mật khẩu chưa chính xác.');
  }
  return mapUserRow(rows[0]);
}

export async function revokeSession(db: AppDatabase, token?: string) {
  if (!token) return;
  await db.query(`UPDATE app_workspace.sessions SET revoked_at = now() WHERE token_hash = $1`, [hashToken(token)]);
}
