import { randomUUID } from 'node:crypto';
import { setImmediate } from 'node:timers/promises';
import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { getSessionAccount } from '@/lib/app-db/auth';
import { isLocalMutation } from '@/lib/android/agent/request-origin';
import { getFleetMaxConcurrency, runWithConcurrency } from '@/lib/android/fleet-sync';

const headers = { 'Cache-Control': 'private, no-store' };
const bad = (status: number, error: string) => Response.json({ error }, { headers, status });
const payload = z.discriminatedUnion('type', [
  z.object({ type: z.literal('start') }).strict(),
  z.object({
    type: z.literal('command'), runId: z.uuid(),
    action: z.enum(['home', 'settings', 'info', 'scroll', 'scrollDown']),
    targets: z.array(z.number().int().min(1).max(99)).min(1).max(99),
  }).strict(),
]);
type Screen = 'home' | 'settings' | 'info';
type SimulatedDevice = { screen: Screen; scrolled: boolean };
type Demo = { runId: string; devices: SimulatedDevice[]; updated: number; busy: boolean };
const processState = globalThis as typeof globalThis & { phoneCommanderDemo?: Map<string, Demo> };
const demos = processState.phoneCommanderDemo ??= new Map<string, Demo>();

export async function POST(request: NextRequest) {
  if (process.env.PHONE_COMMANDER_DESKTOP_SESSION !== '1' || process.env.VERCEL) return bad(404, 'Mở demo trong Agent.');
  if (!isLocalMutation(request)) return bad(403, 'Yêu cầu không hợp lệ.');
  try {
    const session = await getSessionAccount(request);
    if (!session) return bad(401, 'Hãy đăng nhập Agent trước khi chạy demo.');
    const text = await request.text();
    if (text.length > 2048) return bad(413, 'Yêu cầu demo quá lớn.');
    const input = payload.safeParse(JSON.parse(text));
    if (!input.success) return bad(400, 'Dữ liệu demo không hợp lệ.');
    const { data } = input;
    const now = Date.now();
    for (const [key, demo] of demos) if (now - demo.updated > 30 * 60_000) demos.delete(key);
    if (data.type === 'start') {
      if (!demos.has(session.user.id) && demos.size >= 24) return bad(429, 'Có quá nhiều phiên demo.');
      const runId = randomUUID();
      demos.set(session.user.id, { runId, devices: Array.from({ length: 99 }, () => ({ screen: 'home', scrolled: false })), updated: now, busy: false });
      return Response.json({ runId, concurrency: getFleetMaxConcurrency() }, { headers });
    }

    const demo = demos.get(session.user.id);
    if (!demo || demo.runId !== data.runId) return bad(409, 'Phiên demo đã thay đổi. Dừng rồi bắt đầu lại.');
    if (demo.busy) return bad(409, 'Lệnh nhóm trước đang xử lý.');
    const ids = [...new Set(data.targets)];
    const action = data.action;
    const concurrency = getFleetMaxConcurrency();
    const began = performance.now();
    const cpu = process.cpuUsage();
    demo.busy = true;
    demo.updated = now;
    try {
      const results = await runWithConcurrency(ids, concurrency, async id => {
        await setImmediate();
        const device = demo.devices[id - 1];
        const scroll = action === 'scroll' || action === 'scrollDown';
        const accepted = !scroll || device.screen === 'settings';
        const before = { ...device };
        if (scroll) {
          if (accepted) device.scrolled = action === 'scroll';
        } else {
          device.screen = action;
          device.scrolled = false;
        }
        return { id, accepted, changed: before.screen !== device.screen || before.scrolled !== device.scrolled, ...device };
      }, request.signal);
      const steps = results.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
      const elapsedMs = performance.now() - began;
      const work = process.cpuUsage(cpu);
      return Response.json({
        steps, failures: ids.length - steps.length, elapsedMs, concurrency,
        backendCpuMs: (work.user + work.system) / 1000,
        backendRssMiB: Math.round(process.memoryUsage.rss() / 1048576),
      }, { headers });
    } finally {
      demo.busy = false;
    }
  } catch (cause) {
    if (cause instanceof SyntaxError) return bad(400, 'JSON demo không hợp lệ.');
    return bad(503, 'Bộ điều phối demo tạm thời không sẵn sàng.');
  }
}
