import { isLocalSameOrigin } from '@/lib/android/agent/request-origin';
import { isValidAndroidSerial, listAndroidDevices, runAdb } from '@/lib/android/adb';
import { controlDeviceViaRust } from '@/lib/rust-core/client';
import {
  controlActionSchema,
  escapeAdbSingleLine,
  mapAxisCoord,
  splitSafeMultilineText,
} from '@/lib/devices/control-schema';

const sizeCache = new Map<string, { width: number; height: number; at: number }>();

async function getDeviceScreenSize(serial: string): Promise<{ width: number; height: number }> {
  const cached = sizeCache.get(serial);
  if (cached && Date.now() - cached.at < 30_000) {
    return { width: cached.width, height: cached.height };
  }
  const { stdout } = await runAdb(['-s', serial, 'shell', 'wm', 'size'], 6000);
  const matches = [...stdout.matchAll(/(\d+)x(\d+)/g)];
  const last = matches.at(-1);
  const size = last ? { width: Number(last[1]), height: Number(last[2]) } : { width: 1080, height: 2340 };
  sizeCache.set(serial, { ...size, at: Date.now() });
  return size;
}

export async function POST(request: Request, context: { params: Promise<{ serial: string }> }) {
  if (!isLocalSameOrigin(request)) {
    return Response.json({ error: 'Origin không hợp lệ.' }, { status: 403 });
  }

  const { serial } = await context.params;
  if (!isValidAndroidSerial(serial)) {
    return Response.json({ error: 'Serial thiết bị không hợp lệ.' }, { status: 400 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return Response.json({ error: 'Dữ liệu JSON không hợp lệ.' }, { status: 400 });
  }

  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return Response.json({ error: 'Payload điều khiển phải là JSON object.' }, { status: 400 });
  }

  const parsed = controlActionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message || 'Tham số điều khiển không hợp lệ.' },
      { status: 400 },
    );
  }
  const cmd = parsed.data;

  try {
    // Fast path: route directly through authenticated Rust Core Engine (:47821).
    // ONLY fall back to Node ADB if Rust is definitively unreachable (ECONNREFUSED).
    // NEVER fall back on ambiguous post-send timeout to prevent duplicate taps/swipes.
    const rustOutcome = await controlDeviceViaRust(serial, cmd as unknown as Record<string, unknown>);
    if (rustOutcome.kind === 'response') {
      return Response.json(rustOutcome.data, { status: rustOutcome.status });
    }
    if (rustOutcome.kind === 'ambiguous_timeout') {
      return Response.json({ error: rustOutcome.error }, { status: 504 });
    }

    const connected = await listAndroidDevices();
    if (!connected.some((d) => d.serial === serial && d.status === 'device')) {
      return Response.json({ error: 'Thiết bị Android chưa sẵn sàng hoặc đã ngắt kết nối.' }, { status: 409 });
    }

    if (cmd.action === 'tap') {
      const size = await getDeviceScreenSize(serial);
      const x = mapAxisCoord(cmd.xPct, cmd.x, size.width);
      const y = mapAxisCoord(cmd.yPct, cmd.y, size.height);
      if (x === null || y === null) {
        return Response.json({ error: 'Tọa độ chạm nằm ngoài phạm vi màn hình.' }, { status: 400 });
      }
      await runAdb(['-s', serial, 'shell', 'input', 'tap', String(x), String(y)], 8000);
      return Response.json({ ok: true, engine: 'node-adb', action: 'tap', serial, x, y });
    }

    if (cmd.action === 'swipe') {
      const size = await getDeviceScreenSize(serial);
      const maxX = Math.max(0, size.width - 1);
      const maxY = Math.max(0, size.height - 1);
      let x1: number | null;
      let y1: number | null;
      let x2: number | null;
      let y2: number | null;

      if (cmd.direction === 'up') {
        x1 = Math.round(maxX * 0.5);
        y1 = Math.round(maxY * 0.75);
        x2 = x1;
        y2 = Math.round(maxY * 0.25);
      } else if (cmd.direction === 'down') {
        x1 = Math.round(maxX * 0.5);
        y1 = Math.round(maxY * 0.25);
        x2 = x1;
        y2 = Math.round(maxY * 0.75);
      } else if (cmd.direction === 'left') {
        x1 = Math.round(maxX * 0.8);
        y1 = Math.round(maxY * 0.5);
        x2 = Math.round(maxX * 0.2);
        y2 = y1;
      } else if (cmd.direction === 'right') {
        x1 = Math.round(maxX * 0.2);
        y1 = Math.round(maxY * 0.5);
        x2 = Math.round(maxX * 0.8);
        y2 = y1;
      } else {
        x1 = mapAxisCoord(cmd.x1Pct, cmd.x1, size.width);
        y1 = mapAxisCoord(cmd.y1Pct, cmd.y1, size.height);
        x2 = mapAxisCoord(cmd.x2Pct, cmd.x2, size.width);
        y2 = mapAxisCoord(cmd.y2Pct, cmd.y2, size.height);
      }

      if (x1 === null || y1 === null || x2 === null || y2 === null) {
        return Response.json({ error: 'Tọa độ vuốt nằm ngoài phạm vi màn hình.' }, { status: 400 });
      }
      const duration = Math.round(cmd.durationMs ?? 280);
      await runAdb(['-s', serial, 'shell', 'input', 'swipe', String(x1), String(y1), String(x2), String(y2), String(duration)], 8000);
      return Response.json({ ok: true, engine: 'node-adb', action: 'swipe', serial, x1, y1, x2, y2, duration });
    }

    if (cmd.action === 'key') {
      await runAdb(['-s', serial, 'shell', 'input', 'keyevent', `KEYCODE_${cmd.keycode}`], 8000);
      return Response.json({ ok: true, engine: 'node-adb', action: 'key', serial, keycode: cmd.keycode });
    }

    if (cmd.action === 'wake') {
      await runAdb(['-s', serial, 'shell', 'input', 'keyevent', 'KEYCODE_WAKEUP'], 8000);
      await runAdb(['-s', serial, 'shell', 'wm', 'dismiss-keyguard'], 6000).catch(() => {});
      return Response.json({ ok: true, engine: 'node-adb', action: 'wake', serial });
    }

    // cmd.action === 'text' — split multiline safely so CR/LF never enters adb shell input text
    const lines = splitSafeMultilineText(cmd.text);
    for (let i = 0; i < lines.length; i++) {
      const escaped = escapeAdbSingleLine(lines[i]);
      if (escaped) {
        await runAdb(['-s', serial, 'shell', 'input', 'text', escaped], 10_000);
      }
      if (i + 1 < lines.length) {
        await runAdb(['-s', serial, 'shell', 'input', 'keyevent', 'KEYCODE_ENTER'], 6000);
      }
    }
    if (cmd.submit) {
      await runAdb(['-s', serial, 'shell', 'input', 'keyevent', 'KEYCODE_ENTER'], 6000);
    }
    return Response.json({ ok: true, engine: 'node-adb', action: 'text', serial, length: cmd.text.length, lines: lines.length });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : 'Không thực thi được lệnh điều khiển trên thiết bị.' },
      { status: 502 },
    );
  }
}
