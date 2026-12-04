import { randomUUID } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { allowLocalWorkspace, ensureLocalQuickUser, getSessionUser } from '@/lib/app-db/auth';
import { getAppDatabase } from '@/lib/app-db/database';
import { deleteAppMemory, listAppMemories } from '@/lib/app-db/app-memory';

async function resolveOwner(request: NextRequest) {
  const session = await getSessionUser(request);
  if (session) return { userId: session.user.id, db: session.db };
  if (!allowLocalWorkspace() || process.env.PHONE_COMMANDER_DESKTOP_SESSION === '1') return null;
  const db = await getAppDatabase();
  const local = await ensureLocalQuickUser(db);
  return { userId: local.id, db };
}

const postSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('CREATE_SESSION'),
    title: z.string().trim().min(1).max(120).optional(),
  }),
  z.object({
    type: z.literal('DELETE_SESSION'),
    sessionId: z.string().uuid(),
  }),
  z.object({
    type: z.literal('SAVE_TURN'),
    turnId: z.string().uuid(),
    sessionId: z.string().uuid().optional(),
    prompt: z.string().min(1).max(2000),
    status: z.enum(['PLANNED', 'SUCCESS', 'FAILED', 'CLARIFICATION', 'ERROR']),
    plan: z.any().optional(),
    result: z.any().optional(),
    clarification: z.string().optional(),
    error: z.string().optional(),
    totalMs: z.number().int().min(0).optional(),
    deviceCount: z.number().int().min(0).optional(),
  }),
  z.object({
    type: z.literal('SYNC_DEVICES'),
    devices: z.array(
      z.object({
        serial: z.string().min(1).max(120),
        name: z.string().min(1).max(120),
        platform: z.enum(['ANDROID', 'IOS']),
      }),
    ),
  }),
  z.object({
    type: z.literal('DELETE_APP_MEMORY'),
    packageName: z.string().min(1).max(160),
  }),
]);

export async function GET(request: NextRequest) {
  try {
    const owner = await resolveOwner(request);
    if (!owner) return NextResponse.json({ error: 'Vui lòng đăng nhập.' }, { status: 401 });
    const { userId, db } = owner;
    const requestedSessionId = request.nextUrl.searchParams.get('sessionId');

    const sessionsRes = await db.query<{ id: string; title: string; created_at: string; updated_at: string }>(
      `SELECT id, title, created_at, updated_at
       FROM app_workspace.chat_sessions
       WHERE user_id = $1
       ORDER BY updated_at DESC
       LIMIT 30`,
      [userId],
    );

    const activeSessionId =
      requestedSessionId && sessionsRes.rows.some((s) => s.id === requestedSessionId)
        ? requestedSessionId
        : sessionsRes.rows[0]?.id ?? null;

    const turnsRes = activeSessionId
      ? await db.query(
          `SELECT id, prompt, status, plan_json, result_json, clarification, error_text, total_ms, device_count, created_at
           FROM app_workspace.chat_turns
           WHERE session_id = $1 AND user_id = $2
           ORDER BY created_at ASC
           LIMIT 100`,
          [activeSessionId, userId],
        )
      : { rows: [] };

    const historyRes = await db.query(
      `SELECT t.id, t.session_id, t.prompt, t.status, t.result_json, t.clarification, t.error_text, t.total_ms, t.device_count, t.created_at
       FROM app_workspace.chat_turns t
       WHERE t.user_id = $1
       ORDER BY t.created_at DESC
       LIMIT 40`,
      [userId],
    );

    const devicesRes = await db.query(
      `SELECT id, serial, name, platform, last_seen_at
       FROM app_workspace.saved_devices
       WHERE user_id = $1
       ORDER BY last_seen_at DESC
       LIMIT 20`,
      [userId],
    );
    const appMemories = await listAppMemories(20).catch(() => []);

    const mapTurn = (r: Record<string, unknown>) => ({
      id: String(r.id),
      prompt: String(r.prompt),
      createdAt: new Date(String(r.created_at)).getTime(),
      plan: r.plan_json ?? undefined,
      result: r.result_json ?? undefined,
      clarification: r.clarification ? String(r.clarification) : undefined,
      error: r.error_text ? String(r.error_text) : undefined,
      status: String(r.status),
      totalMs: Number(r.total_ms ?? 0),
      deviceCount: Number(r.device_count ?? 0),
    });

    return NextResponse.json(
      {
        success: true,
        dbEngine: db.engine,
        activeSessionId,
        sessions: sessionsRes.rows.map((s) => ({
          id: s.id,
          title: s.title,
          updatedAt: new Date(s.updated_at).getTime(),
        })),
        turns: turnsRes.rows.map(mapTurn),
        recentHistory: historyRes.rows.map(mapTurn),
        savedDevices: devicesRes.rows.map((d) => ({
          id: String(d.id),
          serial: String(d.serial),
          name: String(d.name),
          platform: String(d.platform),
          lastSeenAt: new Date(String(d.last_seen_at)).toISOString(),
        })),
        appMemories,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không đọc được dữ liệu workspace.' },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const raw = await request.json();
    const parsed = postSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ.' }, { status: 400 });
    }
    const owner = await resolveOwner(request);
    if (!owner) return NextResponse.json({ error: 'Vui lòng đăng nhập.' }, { status: 401 });
    const { userId, db } = owner;
    const data = parsed.data;

    if (data.type === 'CREATE_SESSION') {
      const id = randomUUID();
      const title = data.title || 'Phiên điều phối mới';
      await db.query(
        `INSERT INTO app_workspace.chat_sessions (id, user_id, title) VALUES ($1, $2, $3)`,
        [id, userId, title],
      );
      return NextResponse.json({ success: true, session: { id, title, updatedAt: Date.now() } });
    }

    if (data.type === 'DELETE_SESSION') {
      await db.query(`DELETE FROM app_workspace.chat_sessions WHERE id = $1 AND user_id = $2`, [
        data.sessionId,
        userId,
      ]);
      return NextResponse.json({ success: true });
    }

    if (data.type === 'SAVE_TURN') {
      let sessionId = data.sessionId;
      if (sessionId) {
        const check = await db.query(
          `SELECT id FROM app_workspace.chat_sessions WHERE id = $1 AND user_id = $2 LIMIT 1`,
          [sessionId, userId],
        );
        if (!check.rows.length) sessionId = undefined;
      }
      if (!sessionId) {
        sessionId = randomUUID();
        const title = data.prompt.trim().slice(0, 64);
        await db.query(
          `INSERT INTO app_workspace.chat_sessions (id, user_id, title) VALUES ($1, $2, $3)`,
          [sessionId, userId, title],
        );
      } else {
        await db.query(
          `UPDATE app_workspace.chat_sessions
           SET updated_at = now(),
               title = CASE WHEN title = 'Phiên điều phối mới' THEN $2 ELSE title END
           WHERE id = $1 AND user_id = $3`,
          [sessionId, data.prompt.trim().slice(0, 64), userId],
        );
      }

      await db.query(
        `INSERT INTO app_workspace.chat_turns
          (id, session_id, user_id, prompt, status, plan_json, result_json, clarification, error_text, total_ms, device_count)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8, $9, $10, $11)
         ON CONFLICT (id) DO UPDATE SET
           status = EXCLUDED.status,
           plan_json = COALESCE(EXCLUDED.plan_json, app_workspace.chat_turns.plan_json),
           result_json = COALESCE(EXCLUDED.result_json, app_workspace.chat_turns.result_json),
           clarification = EXCLUDED.clarification,
           error_text = EXCLUDED.error_text,
           total_ms = EXCLUDED.total_ms,
           device_count = EXCLUDED.device_count`,
        [
          data.turnId,
          sessionId,
          userId,
          data.prompt,
          data.status,
          data.plan ? JSON.stringify(data.plan) : null,
          data.result ? JSON.stringify(data.result) : null,
          data.clarification ?? null,
          data.error ?? null,
          data.totalMs ?? 0,
          data.deviceCount ?? 0,
        ],
      );

      return NextResponse.json({ success: true, sessionId });
    }

    if (data.type === 'SYNC_DEVICES') {
      for (const dev of data.devices) {
        await db.query(
          `INSERT INTO app_workspace.saved_devices (id, user_id, serial, name, platform, last_seen_at)
           VALUES ($1, $2, $3, $4, $5, now())
           ON CONFLICT (user_id, serial) DO UPDATE SET
             name = EXCLUDED.name,
             platform = EXCLUDED.platform,
             last_seen_at = now()`,
          [randomUUID(), userId, dev.serial, dev.name, dev.platform],
        );
      }
      return NextResponse.json({ success: true });
    }

    if (data.type === 'DELETE_APP_MEMORY') {
      await deleteAppMemory(data.packageName);
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Yêu cầu không hợp lệ.' }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể lưu dữ liệu vào database.' },
      { status: 500 },
    );
  }
}
