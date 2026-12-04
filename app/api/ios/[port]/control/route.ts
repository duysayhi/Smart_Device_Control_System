import { isLocalSameOrigin } from '@/lib/android/agent/request-origin';
import { isValidWdaPort, listWdaPorts } from '@/lib/voice-controller/wda-registry';
import { controlActionSchema, mapAxisCoord } from '@/lib/devices/control-schema';

const sessionCache = new Map<number, { sessionId: string; width: number; height: number; at: number }>();

async function wdaFetch(port: number, path: string, method: 'GET' | 'POST' = 'GET', body?: object) {
  const res = await fetch(`http://127.0.0.1:${port}${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`WDA HTTP ${res.status} (${path})`);
  }
  return json as Record<string, any>;
}

async function getWdaSession(port: number) {
  const cached = sessionCache.get(port);
  if (cached && Date.now() - cached.at < 30_000) {
    return cached;
  }
  const created = await wdaFetch(port, '/session', 'POST', { capabilities: {} });
  const sessionId = String(created.sessionId || created.value?.sessionId || '');
  if (!sessionId) throw new Error('WDA không cấp được sessionId.');

  let width = 390;
  let height = 844;
  try {
    const sizeRes = await wdaFetch(port, `/session/${encodeURIComponent(sessionId)}/window/size`, 'GET');
    if (sizeRes.value?.width && sizeRes.value?.height) {
      width = Number(sizeRes.value.width);
      height = Number(sizeRes.value.height);
    }
  } catch {
    // keep default iPhone logical points
  }
  const entry = { sessionId, width, height, at: Date.now() };
  sessionCache.set(port, entry);
  return entry;
}

export async function POST(request: Request, context: { params: Promise<{ port: string }> }) {
  if (!isLocalSameOrigin(request)) {
    return Response.json({ error: 'Origin không hợp lệ.' }, { status: 403 });
  }
  const port = Number((await context.params).port);
  if (!isValidWdaPort(port)) {
    return Response.json({ error: 'Cổng WDA không hợp lệ.' }, { status: 400 });
  }
  const registered = await listWdaPorts();
  if (!registered.includes(port)) {
    return Response.json({ error: `Cổng WDA :${port} chưa được đăng ký.` }, { status: 404 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return Response.json({ error: 'JSON không hợp lệ.' }, { status: 400 });
  }
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return Response.json({ error: 'Payload điều khiển phải là JSON object.' }, { status: 400 });
  }
  const parsed = controlActionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message || 'Tham số điều khiển iOS không hợp lệ.' },
      { status: 400 },
    );
  }
  const cmd = parsed.data;

  // Validate iOS-specific key support BEFORE calling WDA
  if (cmd.action === 'key' && !['HOME', 'BACK', 'VOLUME_UP', 'VOLUME_DOWN', 'POWER'].includes(cmd.keycode)) {
    return Response.json({ error: `Phím không hỗ trợ trên iOS WDA: ${cmd.keycode}` }, { status: 400 });
  }

  try {
    const { sessionId, width, height } = await getWdaSession(port);
    const sid = encodeURIComponent(sessionId);
    const maxX = Math.max(0, width - 1);
    const maxY = Math.max(0, height - 1);

    if (cmd.action === 'tap') {
      const x = mapAxisCoord(cmd.xPct, cmd.x, width);
      const y = mapAxisCoord(cmd.yPct, cmd.y, height);
      if (x === null || y === null) {
        return Response.json({ error: 'Tọa độ tap iOS nằm ngoài phạm vi màn hình.' }, { status: 400 });
      }
      await wdaFetch(port, `/session/${sid}/wda/tap/0`, 'POST', { x, y });
      return Response.json({ ok: true, platform: 'ios', action: 'tap', x, y });
    }

    if (cmd.action === 'swipe') {
      let fromX: number | null;
      let fromY: number | null;
      let toX: number | null;
      let toY: number | null;

      if (cmd.direction === 'up') {
        fromX = Math.round(maxX * 0.5);
        fromY = Math.round(maxY * 0.78);
        toX = fromX;
        toY = Math.round(maxY * 0.22);
      } else if (cmd.direction === 'down') {
        fromX = Math.round(maxX * 0.5);
        fromY = Math.round(maxY * 0.22);
        toX = fromX;
        toY = Math.round(maxY * 0.78);
      } else if (cmd.direction === 'left') {
        fromX = Math.round(maxX * 0.8);
        fromY = Math.round(maxY * 0.5);
        toX = Math.round(maxX * 0.2);
        toY = fromY;
      } else if (cmd.direction === 'right') {
        fromX = Math.round(maxX * 0.2);
        fromY = Math.round(maxY * 0.5);
        toX = Math.round(maxX * 0.8);
        toY = fromY;
      } else {
        fromX = mapAxisCoord(cmd.x1Pct, cmd.x1, width);
        fromY = mapAxisCoord(cmd.y1Pct, cmd.y1, height);
        toX = mapAxisCoord(cmd.x2Pct, cmd.x2, width);
        toY = mapAxisCoord(cmd.y2Pct, cmd.y2, height);
      }

      if (fromX === null || fromY === null || toX === null || toY === null) {
        return Response.json({ error: 'Tọa độ vuốt iOS nằm ngoài phạm vi màn hình.' }, { status: 400 });
      }
      const duration = Math.max(0.08, Math.min(2.0, (cmd.durationMs ?? 280) / 1000));
      await wdaFetch(port, `/session/${sid}/wda/dragfromtoforduration`, 'POST', {
        fromX,
        fromY,
        toX,
        toY,
        duration,
      });
      return Response.json({ ok: true, platform: 'ios', action: 'swipe', fromX, fromY, toX, toY, duration });
    }

    if (cmd.action === 'key') {
      if (cmd.keycode === 'HOME') {
        await wdaFetch(port, '/wda/homescreen', 'POST', {});
      } else if (cmd.keycode === 'VOLUME_UP') {
        await wdaFetch(port, `/session/${sid}/wda/pressButton`, 'POST', { name: 'volumeUp' });
      } else if (cmd.keycode === 'VOLUME_DOWN') {
        await wdaFetch(port, `/session/${sid}/wda/pressButton`, 'POST', { name: 'volumeDown' });
      } else if (cmd.keycode === 'POWER') {
        await wdaFetch(port, '/wda/lock', 'POST', {});
      } else if (cmd.keycode === 'BACK') {
        await wdaFetch(port, `/session/${sid}/wda/dragfromtoforduration`, 'POST', {
          fromX: 8,
          fromY: Math.round(maxY * 0.5),
          toX: Math.round(maxX * 0.72),
          toY: Math.round(maxY * 0.5),
          duration: 0.2,
        });
      }
      return Response.json({ ok: true, platform: 'ios', action: 'key', keycode: cmd.keycode });
    }

    if (cmd.action === 'wake') {
      await wdaFetch(port, '/wda/unlock', 'POST', {});
      return Response.json({ ok: true, platform: 'ios', action: 'wake' });
    }

    // cmd.action === 'text'
    const chars = [...cmd.text];
    if (cmd.submit) chars.push('\n');
    await wdaFetch(port, `/session/${sid}/wda/keys`, 'POST', { value: chars });
    return Response.json({ ok: true, platform: 'ios', action: 'text', length: cmd.text.length });
  } catch (error) {
    sessionCache.delete(port);
    return Response.json(
      { error: error instanceof Error ? error.message : 'Lỗi thực thi lệnh WDA trên iPhone.' },
      { status: 502 },
    );
  }
}
