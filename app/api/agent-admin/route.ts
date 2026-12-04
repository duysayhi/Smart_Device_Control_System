import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { getSessionAccount } from '@/lib/app-db/auth';
import { isLocalMutation, isLocalSameOrigin } from '@/lib/android/agent/request-origin';

const headers = { 'Cache-Control': 'private, no-store' };
const change = z.object({ userId: z.uuid(), disabled: z.boolean() }).strict();
const error = (status: number, message: string) => Response.json({ error: message }, { status, headers });

async function authorize(request: NextRequest) {
  if (process.env.PHONE_COMMANDER_DESKTOP_SESSION !== '1' || process.env.VERCEL || !isLocalSameOrigin(request)) {
    return error(404, 'Quản trị tài khoản có trong ứng dụng Agent.');
  }
  const session = await getSessionAccount(request);
  if (!session) return error(401, 'Hãy đăng nhập Agent.');
  await session.db.query(`INSERT INTO app_workspace.desktop_admin (user_id)
    SELECT id FROM app_workspace.users WHERE auth_provider <> 'local'
    ORDER BY created_at, id LIMIT 1 ON CONFLICT DO NOTHING`);
  const { rows } = await session.db.query(`SELECT user_id FROM app_workspace.desktop_admin WHERE singleton`);
  if (rows[0]?.user_id !== session.user.id) return error(403, 'Tài khoản này không có quyền quản trị Agent trên máy này.');
  return session;
}

export async function GET(request: NextRequest) {
  try {
    const session = await authorize(request);
    if (session instanceof Response) return session;
    const search = (request.nextUrl.searchParams.get('q') ?? '').trim().toLowerCase().slice(0, 180);
    const after = request.nextUrl.searchParams.get('after');
    if (after && !z.uuid().safeParse(after).success) return error(400, 'Trang tài khoản không hợp lệ.');
    const { rows } = await session.db.query(`SELECT id, email, display_name, auth_provider, created_at, last_login_at, disabled_at
      FROM app_workspace.users WHERE auth_provider <> 'local' AND ($1::uuid IS NULL OR id > $1)
      AND ($2 = '' OR strpos(lower(email), $2) > 0 OR strpos(lower(display_name), $2) > 0)
      ORDER BY id LIMIT 51`, [after || null, search]);
    const counts = await session.db.query(`SELECT count(*)::int AS total,
      count(*) FILTER (WHERE disabled_at IS NOT NULL)::int AS disabled FROM app_workspace.users WHERE auth_provider <> 'local'`);
    return Response.json({
      users: rows.slice(0, 50).map(row => ({ ...row, admin: row.id === session.user.id })),
      counts: counts.rows[0], next: rows.length > 50 ? rows[49].id : null,
    }, { headers });
  } catch {
    return error(503, 'Không tải được danh sách tài khoản Agent.');
  }
}

export async function POST(request: NextRequest) {
  if (!isLocalMutation(request)) return error(403, 'Yêu cầu không hợp lệ.');
  try {
    const session = await authorize(request);
    if (session instanceof Response) return session;
    const input = change.safeParse(await request.json().catch(() => null));
    if (!input.success) return error(400, 'Dữ liệu tài khoản không hợp lệ.');
    const { userId, disabled } = input.data;
    if (userId === session.user.id) return error(403, 'Tài khoản quản trị đang đăng nhập được bảo vệ.');
    const { rows } = await session.db.query(`WITH changed AS (
      UPDATE app_workspace.users SET disabled_at = CASE WHEN $2::boolean THEN COALESCE(disabled_at, now()) ELSE NULL END
      WHERE id = $1 AND auth_provider <> 'local' RETURNING id
    ), revoked AS (
      UPDATE app_workspace.sessions SET revoked_at = now()
      WHERE $2 AND user_id IN (SELECT id FROM changed) AND revoked_at IS NULL
    ) SELECT id FROM changed`, [userId, disabled]);
    return rows.length ? Response.json({ success: true }, { headers }) : error(404, 'Không tìm thấy tài khoản.');
  } catch {
    return error(503, 'Không lưu được trạng thái tài khoản Agent.');
  }
}
