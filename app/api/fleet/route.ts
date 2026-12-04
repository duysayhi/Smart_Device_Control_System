import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { AndroidDriver, createRealVoiceController, GeminiHttpError, IosDriver, RealCommandRunner, RealHttpClient, resolveAdbPath } from '@/lib/voice-controller';
import { createActiveLlmClient } from '@/lib/voice-controller/llm-providers';
import { isUsable, type Device, type VoiceIntent } from '@/lib/voice-controller/types';
import { isLocalMutation, isLocalSameOrigin } from '@/lib/android/agent/request-origin';
import type { AdbRunner } from '@/lib/android/executor';
import { AppCatalog } from '@/lib/android/agent/app-catalog';
import { type CurrentScreenContext } from '@/lib/voice-controller/fleet-planner';
import { planFleetGoalGrouped } from '@/lib/voice-controller/fleet-groups';
import { listAppMemories } from '@/lib/app-db/app-memory';
import { addWdaPort, isValidWdaPort, listWdaPorts, removeWdaPort } from '@/lib/voice-controller/wda-registry';
import {
  fleetCircuitBreaker,
  getFleetMaxConcurrency,
  getFleetResilienceSnapshot,
  runWithConcurrency,
  runWithRetry,
} from '@/lib/android/fleet-sync';

const requestSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('PLAN'),
    prompt: z.string().trim().min(1).max(1600),
    selectedDeviceIds: z.array(z.string().min(1).max(160)).min(1).max(64),
    history: z.array(z.object({ user: z.string().max(400), assistant: z.string().max(400) })).max(10).optional(),
  }).strict(),
  z.object({ type: z.literal('EXECUTE'), reference: z.uuid(), confirmed: z.boolean().default(false) }).strict(),
  z.object({ type: z.literal('STOP') }).strict(),
  z.object({ type: z.literal('REGISTER_WDA'), port: z.number().int().min(1024).max(65535) }).strict(),
  z.object({ type: z.literal('REMOVE_WDA'), port: z.number().int().min(1024).max(65535) }).strict(),
]);
const PLAN_TTL_MS = 120_000;
const adbRunner = new RealCommandRunner();
const runInventoryAdb: AdbRunner = async (args, timeoutMs, options) => {
  const result = await adbRunner.run(resolveAdbPath(), args, { timeoutMs, signal: options?.signal });
  if (result.code !== 0) throw new Error(result.stderr || 'Không đọc được danh sách ứng dụng Android.');
  return result;
};
const MODULE_REV = 8;
type FleetPlan = {
  intent: VoiceIntent;
  devices: Pick<Device, 'id' | 'serial' | 'platform'>[];
  expiresAt: number;
};
type FleetState = {
  controller?: ReturnType<typeof createRealVoiceController>;
  portsKey?: string;
  rev?: number;
  plans: Map<string, FleetPlan>;
  active: boolean;
  stopRequested?: boolean;
};
const root = globalThis as typeof globalThis & { __phoneCommanderFleetState?: FleetState };
async function fleet(): Promise<FleetState> {
  if (!root.__phoneCommanderFleetState) root.__phoneCommanderFleetState = { plans: new Map(), active: false };
  const state = root.__phoneCommanderFleetState;
  const wdaEndpoints = await listWdaPorts();
  const portsKey = wdaEndpoints.join(',');
  if (!state.controller || state.portsKey !== portsKey || state.rev !== MODULE_REV) {
    if (state.active) throw new Error('Không thể đổi cầu nối WDA khi đang gửi lệnh.');
    state.controller?.deviceManager.dispose();
    state.controller = createRealVoiceController({ adbPath: process.env.ADB_PATH, probeWdaPorts: 8, wdaEndpoints, autoForward: false });
    state.portsKey = portsKey;
    state.rev = MODULE_REV;
  }
  return state;
}

async function verifyWda(port: number) {
  if (!isValidWdaPort(port)) return false;
  try {
    const response = await fetch(`http://127.0.0.1:${port}/status`, { signal: AbortSignal.timeout(1800), cache: 'no-store' });
    const status: unknown = response.ok ? await response.json() : null;
    return !!status && typeof status === 'object' && 'value' in status;
  } catch { return false; }
}

async function scanDevices(state: FleetState) {
  const controller = state.controller!;
  const devices = await controller.deviceManager.scan();
  const warnings = [...controller.deviceManager.warnings];
  await Promise.all(devices.filter(device => device.platform === 'IOS').map(async device => {
    try {
      const response = await fetch(`http://127.0.0.1:${device.wdaPort}/status`, { signal: AbortSignal.timeout(1200), cache: 'no-store' });
      const status: unknown = response.ok ? await response.json() : null;
      if (!status || typeof status !== 'object' || !('value' in status)) throw new Error('WDA is not ready');
    } catch {
      device.state = 'wda_unavailable';
      warnings.push(`${device.name}: chưa có WebDriverAgent hoạt động trên cổng ${device.wdaPort}.`);
    }
  }));
  return { devices: devices.map(device => ({ ...device, usable: isUsable(device) })), warnings };
}

export async function GET(request: Request) {
  if (!isLocalSameOrigin(request)) return Response.json({ error: 'Origin không hợp lệ.' }, { status: 403 });
  try {
    const state = await fleet();
    const model = createActiveLlmClient();
    const inventory = await scanDevices(state);
    return Response.json(
      { success: true, ...inventory, wdaPorts: await listWdaPorts(), aiReady: model.isConfigured, aiModel: model.model, resilience: getFleetResilienceSnapshot() },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    return Response.json({ success: false, devices: [], warnings: [], error: error instanceof Error ? error.message : 'Không thể quét thiết bị.' }, { status: 503 });
  }
}

export async function POST(request: Request) {
  if (!isLocalMutation(request)) return Response.json({ error: 'Origin không hợp lệ.' }, { status: 403 });
  const text = await request.text();
  if (text.length > 12_000) return Response.json({ error: 'Yêu cầu quá lớn.' }, { status: 413 });
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return Response.json({ error: 'JSON không hợp lệ.' }, { status: 400 }); }
  const parsed = requestSchema.safeParse(raw);
  if (!parsed.success) return Response.json({ error: 'Yêu cầu không hợp lệ.', details: parsed.error.issues.map(issue => issue.message) }, { status: 400 });

  const state = await fleet();
  const controller = state.controller!;
  if (parsed.data.type === 'REGISTER_WDA') {
    if (state.active) return Response.json({ error: 'Đang có lệnh chạy; chưa thể thêm cầu nối WDA.' }, { status: 409 });
    if (!await verifyWda(parsed.data.port)) return Response.json({ error: `Không thấy WebDriverAgent tại 127.0.0.1:${parsed.data.port}/status. Hãy chạy tunnel WDA trước.` }, { status: 422 });
    const wdaPorts = await addWdaPort(parsed.data.port);
    state.controller?.deviceManager.dispose();
    state.controller = undefined;
    state.portsKey = undefined;
    const inventory = await scanDevices(await fleet());
    return Response.json({ success: true, wdaPorts, ...inventory });
  }
  if (parsed.data.type === 'REMOVE_WDA') {
    if (state.active) return Response.json({ error: 'Đang có lệnh chạy; chưa thể gỡ cầu nối WDA.' }, { status: 409 });
    const wdaPorts = await removeWdaPort(parsed.data.port);
    state.controller?.deviceManager.dispose();
    state.controller = undefined;
    state.portsKey = undefined;
    const inventory = await scanDevices(await fleet());
    return Response.json({ success: true, wdaPorts, ...inventory });
  }
  if (parsed.data.type === 'STOP') {
    if (state.active) state.stopRequested = true;
    controller.executor.stopAll();
    return Response.json({ success: true, stopped: true });
  }
  if (parsed.data.type === 'PLAN') {
    try {
      const llm = createActiveLlmClient();
      if (!llm.isConfigured) return Response.json({ error: 'Chưa cấu hình API Key cho mô hình AI đang chọn. Vào Cài đặt → Mô hình AI (LLM) để nhập khóa hoặc về Gemini mặc định.' }, { status: 503 });
      const inventory = await scanDevices(state);
      const selected = [...new Set(parsed.data.selectedDeviceIds)];
      const selectedDevices = selected.map(id => inventory.devices.find(device => device.id === id));
      if (selectedDevices.some(device => !device)) return Response.json({ error: 'Danh sách máy đã thay đổi; quét lại rồi chọn máy.' }, { status: 409 });
      const targets = selectedDevices as Device[];
      if (targets.some(device => !isUsable(device))) return Response.json({ error: 'Có máy đang offline hoặc chưa sẵn sàng. Chỉ chọn máy đã kết nối.' }, { status: 409 });

      const drivers = {
        ANDROID: new AndroidDriver(adbRunner, resolveAdbPath()),
        IOS: new IosDriver(new RealHttpClient()),
      };
      const observations = await runWithConcurrency(targets, getFleetMaxConcurrency(), async (device) => {
        let apps: Awaited<ReturnType<AppCatalog['planningInventory']>> = [];
        if (device.platform === 'ANDROID') {
          try {
            const gate = fleetCircuitBreaker.canExecute(device.serial);
            if (!gate.allowed) throw new Error('Circuit open');
            const catalog = new AppCatalog(device.serial, runInventoryAdb, undefined, { maxExtractions: 3, budgetMs: 1800 });
            apps = await runWithRetry(() => catalog.planningInventory(request.signal), {
              maxAttempts: 2,
              baseDelayMs: 250,
              signal: request.signal,
            });
            fleetCircuitBreaker.recordSuccess(device.serial);
          } catch (error) {
            if (!request.signal.aborted) fleetCircuitBreaker.recordFailure(device.serial, error);
            inventory.warnings.push(`${device.name}: không đọc được danh sách ứng dụng.`);
          }
        }
        const signal = AbortSignal.any([request.signal, AbortSignal.timeout(5000)]);
        let screen: CurrentScreenContext | null = null;
        try {
          const observation = await drivers[device.platform].observe(device, 'screen', { signal, timeoutMs: 5000, log: () => {} });
          if (observation.screen) screen = { foreground_app: observation.app ?? 'unknown', visible_labels: observation.labels ?? [] };
        } catch {
          // The planner gets an explicit null for this device.
        }
        return { apps, screen };
      }, request.signal);
      request.signal.throwIfAborted();
      const androidApps = new Map<string, readonly { packageName: string; label?: string }[]>();
      const screensByDevice: Record<string, CurrentScreenContext | null> = {};
      for (const [index, result] of observations.entries()) {
        const device = targets[index];
        const observation = result.status === 'fulfilled' ? result.value : null;
        screensByDevice[device.id] = observation?.screen ?? null;
        if (device.platform === 'ANDROID') androidApps.set(device.id, observation?.apps ?? []);
        if (!observation?.screen) inventory.warnings.push(`${device.name}: chưa quan sát được màn hình trước khi lập kế hoạch.`);
      }
      const memories = await listAppMemories(12).catch(() => []);
      const appMemoryMap = Object.fromEntries(memories.map((m) => [m.packageName, m.tips]));
      // Devices that look the same share one plan (one LLM call per fleet, not per phone); see fleet-groups.ts.
      const { intent, planning } = await planFleetGoalGrouped(llm, parsed.data.prompt, targets, androidApps, request.signal, parsed.data.history, screensByDevice, appMemoryMap);
      const resolved = targets.filter(device => intent.target_ids.includes(device.id));
      for (const [id, plan] of state.plans) if (plan.expiresAt <= Date.now()) state.plans.delete(id);
      if (state.plans.size >= 50) return Response.json({ error: 'Có quá nhiều kế hoạch đang chờ. Hãy phân tích lại sau.' }, { status: 429 });
      const reference = randomUUID(), expiresAt = Date.now() + PLAN_TTL_MS;
      state.plans.set(reference, {
        intent: structuredClone(intent),
        devices: resolved.map(({ id, serial, platform }) => ({ id, serial, platform })),
        expiresAt,
      });
      return Response.json({ success: true, reference, expiresAt, parser: 'llm', intent, planning,
        devices: resolved.map(({ id, name, platform }) => ({ id, name, platform })), warnings: inventory.warnings });
    } catch (error) {
      if (error instanceof GeminiHttpError) return Response.json({ error: error.message }, { status: error.status === 429 ? 429 : 502 });
      if (error instanceof Error && error.name === 'TimeoutError') {
        return Response.json({ error: 'Gemini chưa trả lời kịp. Hãy thử lập kế hoạch lại.' }, { status: 504 });
      }
      return Response.json({ error: error instanceof Error ? error.message : 'Không thể lập kế hoạch.' }, { status: 422 });
    }
  }

  if (state.active) return Response.json({ error: 'Một nhóm thiết bị đang chạy. Chờ hoàn tất hoặc bấm Dừng tất cả.' }, { status: 409 });
  const plan = state.plans.get(parsed.data.reference);
  if (!plan || plan.expiresAt <= Date.now()) {
    state.plans.delete(parsed.data.reference);
    return Response.json({ error: 'Kế hoạch hết hạn hoặc đã dùng. Hãy phân tích lại.' }, { status: 409 });
  }
  if (plan.intent.need_confirmation && !parsed.data.confirmed) return Response.json({ success: true, needsConfirmation: true, intent: plan.intent });
  state.active = true;
  state.stopRequested = false;
  state.plans.delete(parsed.data.reference); // Consume before dispatch so a lost response cannot replay a batch.
  try {
    const inventory = await scanDevices(state);
    if (state.stopRequested) return Response.json({ error: 'Đã dừng trước khi gửi lệnh tới thiết bị.' }, { status: 409 });
    const unchanged = plan.devices.every(expected => inventory.devices.some(current => current.id === expected.id && current.serial === expected.serial && current.platform === expected.platform && isUsable(current)));
    if (!unchanged) return Response.json({ error: 'Kết nối hoặc danh tính thiết bị đã đổi. Không gửi lệnh; hãy quét và phân tích lại.' }, { status: 409 });

    const report = await controller.executor.execute(plan.intent, {
      confirmed: parsed.data.confirmed,
      verifySteps: true,
      signal: request.signal,
    });

    // Update per-device circuit breaker telemetry from final execution results.
    for (const res of report.results) {
      const device = inventory.devices.find((d) => d.id === res.device_id);
      if (!device) continue;
      if (res.status === 'SUCCESS') fleetCircuitBreaker.recordSuccess(device.serial);
    }

    return Response.json({
      success: true,
      report,
      resilience: getFleetResilienceSnapshot(),
      devices: plan.devices.map(expected => ({ ...expected, name: inventory.devices.find(device => device.id === expected.id)?.name ?? expected.id })),
    });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : 'Lỗi thực thi nhóm thiết bị.' }, { status: 500 });
  } finally { state.active = false; state.stopRequested = false; }
}
