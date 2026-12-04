import type { DeviceManager } from './device-manager.ts';
import type { Device, DeviceResult, ExecutionReport, PlatformDriver, StepVerification, VoiceIntent } from './types.ts';
import { TimeoutError, isUsable } from './types.ts';
import { getFleetMaxConcurrency, runWithConcurrency } from '../android/fleet-sync.ts';
import { runVerifiedStep } from './step-verification.ts';

export interface ExecutorOptions {
  drivers: { ANDROID: PlatformDriver; IOS: PlatformDriver };
  stepTimeoutMs?: number;     // per action, per device
  now?: () => number;
}
export interface ExecuteOptions {
  confirmed?: boolean;
  verifySteps?: boolean;
  signal?: AbortSignal;
  onVerification?: (deviceId: string, verification: StepVerification) => void;
}

function withTimeout<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const t = new Promise<never>((_, rej) => { timer = setTimeout(() => rej(new TimeoutError(what, ms)), ms); });
  return Promise.race([p, t]).finally(() => clearTimeout(timer));
}

/** Base actions + any "riêng máy X thì ..." overrides that match this device. */
export function actionsFor(intent: VoiceIntent, device: Pick<Device, 'id' | 'platform'>) {
  const extra = intent.device_overrides
    .filter(o => o.target_ids.length
      ? o.target_ids.map(i => i.toLowerCase()).includes(device.id)
      : (o.target_platform ?? 'ALL') === 'ALL' || o.target_platform === device.platform)
    .flatMap(o => o.actions);
  return [...intent.actions, ...extra].map((a, i) => ({ ...a, step: i + 1 }) as typeof a);
}

export class CrossPlatformExecutor {
  private abort = new AbortController();
  private readonly dm: DeviceManager; private readonly o: ExecutorOptions;
  constructor(dm: DeviceManager, o: ExecutorOptions) { this.dm = dm; this.o = o; }

  /** Emergency stop: cancels every in-flight command on every device. */
  stopAll() { this.abort.abort(); this.abort = new AbortController(); }

  async execute(intent: VoiceIntent, opts: ExecuteOptions = {}): Promise<ExecutionReport> {
    const now = this.o.now ?? (() => performance.now());
    const t0 = now();
    const base = { intent_summary: intent.intent_summary, execution_mode: intent.execution_mode };
    const done = (status: ExecutionReport['status'], results: DeviceResult[] = []): ExecutionReport => ({ ...base, status, results, total_ms: Math.round(now() - t0) });

    if (intent.actions.some(a => a.action_type === 'STOP_ALL')) { this.stopAll(); return done('STOPPED'); }
    if (intent.need_confirmation && !opts.confirmed) return done('NEEDS_CONFIRMATION');

    const { targets, missing } = this.dm.select(intent);
    if (!targets.length && !missing.length) return done('NO_TARGETS');

    const signal = opts.signal ? AbortSignal.any([this.abort.signal, opts.signal]) : this.abort.signal;
    const timeoutMs = this.o.stepTimeoutMs ?? 15000;

    const runOne = async (device: Device): Promise<DeviceResult> => {
      const start = now();
      const executed: string[] = [];
      const verifications: StepVerification[] = [];
      const record = (verification: StepVerification) => {
        verifications.push(verification);
        opts.onVerification?.(device.id, verification);
      };
      const result = (error?: string): DeviceResult => ({
        device_id: device.id, platform: device.platform, status: error ? 'FAILED' : 'SUCCESS',
        latency_ms: Math.round(now() - start), executed_commands: executed, ...(error ? { error } : {}),
        ...(opts.verifySteps ? { step_verifications: verifications } : {}),
      });
      if (!isUsable(device)) return result(`Device not ready (state: ${device.state})`);
      const driver = this.o.drivers[device.platform];
      try {
        for (const action of actionsFor(intent, device)) {
          signal.throwIfAborted();
          if (opts.verifySteps) {
            const stepSignal = AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]);
            const step = { step: action.step, action: action.action_type };
            try {
              const detail = await runVerifiedStep(driver, device, action, { signal: stepSignal, timeoutMs, log: () => {} });
              record({ ...step, status: 'VERIFIED', detail });
            } catch (error) {
              const detail = signal.aborted ? 'Đã dừng.' : stepSignal.aborted ? 'Hết thời gian xác minh.' :
                error instanceof Error ? error.message : 'Không đọc được trạng thái thiết bị.';
              record({ ...step, status: 'UNVERIFIED', detail });
              return result(`Bước ${action.step} chưa xác minh. ${detail}`);
            }
            continue;
          }
          await withTimeout(driver.run(device, action, { signal, timeoutMs, log: c => executed.push(c) }), timeoutMs + 50,
            `${device.id} step ${action.step} (${action.action_type})`);
        }
        return result();
      } catch (e) {
        return result(e instanceof Error ? e.message : String(e));
      }
    };

    const notFound: DeviceResult[] = missing.map(id => ({
      device_id: id, platform: id.startsWith('ios') ? 'IOS' : 'ANDROID', status: 'FAILED', latency_ms: 0, executed_commands: [], error: 'DEVICE_NOT_FOUND',
    }));

    let results: DeviceResult[] = [];
    if (intent.execution_mode === 'SEQUENTIAL') {
      for (const d of targets) results.push(await runOne(d));
    } else {
      const settled = await runWithConcurrency(targets, getFleetMaxConcurrency(), runOne, signal);
      results = settled.map((s, i) => s.status === 'fulfilled' ? s.value : {
        device_id: targets[i].id, platform: targets[i].platform, status: 'FAILED' as const, latency_ms: 0, executed_commands: [], error: String(s.reason),
      });
    }
    return done(signal.aborted ? 'STOPPED' : 'COMPLETED', [...results, ...notFound]);
  }
}
