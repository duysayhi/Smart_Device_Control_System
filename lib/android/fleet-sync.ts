/**
 * Multi-Device Fleet Synchronization & Resilience Engine
 *
 * Provides:
 * 1. Bounded Concurrency Pool (prevents USB Host Controller / ADB saturation)
 * 2. Per-Device Circuit Breaker (CLOSED -> OPEN -> HALF_OPEN) for fault isolation
 * 3. Bounded Exponential Backoff with Full Jitter for transient ADB / network timeouts
 * 4. Live resilience telemetry snapshot for /api/fleet health & defense inspection
 */

export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

interface DeviceCircuitRecord {
  state: CircuitState;
  consecutiveFailures: number;
  lastFailureAt: number;
  openedAt: number;
  lastError?: string;
}

export interface CircuitBreakerOptions {
  failureThreshold?: number;
  cooldownMs?: number;
}

export interface RetryOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  signal?: AbortSignal;
  shouldRetry?: (error: unknown) => boolean;
}

export interface FleetResilienceSnapshot {
  maxConcurrency: number;
  openCircuits: { deviceKey: string; consecutiveFailures: number; retryAfterMs: number; lastError?: string }[];
  halfOpenCircuits: string[];
  totalRetries: number;
  totalShortCircuits: number;
  totalRecoveries: number;
}

const TRANSIENT_ERROR_PATTERN = /timeout|timed out|etimedout|econnreset|econnrefused|offline|device not found|broken pipe|429|502|503|504/i;

export function isTransientDeviceError(error: unknown): boolean {
  if (!error) return false;
  if (error instanceof Error && error.name === 'AbortError') return false;
  const msg = error instanceof Error ? error.message : String(error);
  return TRANSIENT_ERROR_PATTERN.test(msg);
}

export class DeviceCircuitBreaker {
  private readonly records = new Map<string, DeviceCircuitRecord>();
  private readonly failureThreshold: number;
  private readonly cooldownMs: number;
  private shortCircuits = 0;
  private recoveries = 0;

  constructor(options?: CircuitBreakerOptions) {
    this.failureThreshold = Math.max(1, options?.failureThreshold ?? 3);
    this.cooldownMs = Math.max(1_000, options?.cooldownMs ?? 30_000);
  }

  canExecute(deviceKey: string, now = Date.now()): { allowed: boolean; state: CircuitState; retryAfterMs: number } {
    const rec = this.records.get(deviceKey);
    if (!rec || rec.state === 'CLOSED') {
      return { allowed: true, state: 'CLOSED', retryAfterMs: 0 };
    }
    if (rec.state === 'OPEN') {
      const elapsed = now - rec.openedAt;
      if (elapsed >= this.cooldownMs) {
        rec.state = 'HALF_OPEN';
        return { allowed: true, state: 'HALF_OPEN', retryAfterMs: 0 };
      }
      this.shortCircuits += 1;
      return { allowed: false, state: 'OPEN', retryAfterMs: this.cooldownMs - elapsed };
    }
    this.shortCircuits += 1;
    return { allowed: false, state: 'HALF_OPEN', retryAfterMs: 0 };
  }

  recordSuccess(deviceKey: string): void {
    const prev = this.records.get(deviceKey);
    if (prev && prev.state !== 'CLOSED') {
      this.recoveries += 1;
    }
    this.records.delete(deviceKey);
  }

  recordFailure(deviceKey: string, error?: unknown, now = Date.now()): CircuitState {
    const msg = error instanceof Error ? error.message : error ? String(error) : undefined;
    const rec = this.records.get(deviceKey) ?? {
      state: 'CLOSED' as CircuitState,
      consecutiveFailures: 0,
      lastFailureAt: now,
      openedAt: 0,
    };
    rec.consecutiveFailures += 1;
    rec.lastFailureAt = now;
    if (msg) rec.lastError = msg.slice(0, 180);

    if (rec.state === 'HALF_OPEN' || rec.consecutiveFailures >= this.failureThreshold) {
      rec.state = 'OPEN';
      rec.openedAt = now;
    }
    this.records.set(deviceKey, rec);
    return rec.state;
  }

  reset(deviceKey?: string): void {
    if (deviceKey) this.records.delete(deviceKey);
    else this.records.clear();
  }

  snapshot(maxConcurrency: number, totalRetries: number, now = Date.now()): FleetResilienceSnapshot {
    const openCircuits: FleetResilienceSnapshot['openCircuits'] = [];
    const halfOpenCircuits: string[] = [];

    for (const [deviceKey, rec] of this.records.entries()) {
      if (rec.state === 'OPEN') {
        const retryAfterMs = Math.max(0, this.cooldownMs - (now - rec.openedAt));
        if (retryAfterMs > 0) {
          openCircuits.push({
            deviceKey,
            consecutiveFailures: rec.consecutiveFailures,
            retryAfterMs,
            lastError: rec.lastError,
          });
        } else {
          halfOpenCircuits.push(deviceKey);
        }
      } else if (rec.state === 'HALF_OPEN') {
        halfOpenCircuits.push(deviceKey);
      }
    }

    return {
      maxConcurrency,
      openCircuits,
      halfOpenCircuits,
      totalRetries,
      totalShortCircuits: this.shortCircuits,
      totalRecoveries: this.recoveries,
    };
  }
}

let globalRetries = 0;

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new Error('Aborted'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason ?? new Error('Aborted'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Full-Jitter Exponential Backoff retry helper for transient device/network failures.
 */
export async function runWithRetry<T>(
  task: (attempt: number) => Promise<T>,
  options?: RetryOptions,
): Promise<T> {
  const maxAttempts = Math.max(1, options?.maxAttempts ?? 2);
  const baseDelayMs = Math.max(50, options?.baseDelayMs ?? 300);
  const maxDelayMs = Math.max(baseDelayMs, options?.maxDelayMs ?? 4_000);
  const shouldRetry = options?.shouldRetry ?? isTransientDeviceError;

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (options?.signal?.aborted) {
      throw options.signal.reason ?? new Error('Operation aborted');
    }
    try {
      return await task(attempt);
    } catch (error) {
      lastError = error;
      if (attempt >= maxAttempts || !shouldRetry(error)) {
        throw error;
      }
      globalRetries += 1;
      const cap = Math.min(maxDelayMs, baseDelayMs * 2 ** (attempt - 1));
      const jitterDelay = Math.floor(Math.random() * cap);
      await sleep(Math.max(40, jitterDelay), options?.signal);
    }
  }
  throw lastError;
}

/**
 * Bounded Concurrency Pool (Semaphore pattern) for parallel multi-device execution.
 * Preserves input ordering and isolates individual worker failures.
 */
export async function runWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
  signal?: AbortSignal,
): Promise<PromiseSettledResult<R>[]> {
  if (items.length === 0) return [];
  const limit = Math.max(1, Math.min(concurrency, items.length));
  const results = new Array<PromiseSettledResult<R>>(items.length);
  let cursor = 0;

  async function nextWorker(): Promise<void> {
    while (true) {
      if (signal?.aborted) return;
      const idx = cursor++;
      if (idx >= items.length) return;
      try {
        const value = await worker(items[idx], idx);
        results[idx] = { status: 'fulfilled', value };
      } catch (reason) {
        results[idx] = { status: 'rejected', reason };
      }
    }
  }

  await Promise.all(Array.from({ length: limit }, () => nextWorker()));

  for (let i = 0; i < results.length; i++) {
    if (!results[i]) {
      results[i] = { status: 'rejected', reason: signal?.reason ?? new Error('Cancelled before dispatch') };
    }
  }
  return results;
}

const DEFAULT_FLEET_CONCURRENCY = Math.max(
  1,
  Math.min(32, Number.parseInt(process.env.FLEET_MAX_CONCURRENCY ?? '8', 10) || 8),
);

const globalStore = globalThis as typeof globalThis & { __phoneCommanderCircuitBreaker?: DeviceCircuitBreaker };
export const fleetCircuitBreaker =
  globalStore.__phoneCommanderCircuitBreaker ??
  (globalStore.__phoneCommanderCircuitBreaker = new DeviceCircuitBreaker({
    failureThreshold: 3,
    cooldownMs: 30_000,
  }));

export function getFleetMaxConcurrency(): number {
  return DEFAULT_FLEET_CONCURRENCY;
}

export function getFleetResilienceSnapshot(): FleetResilienceSnapshot {
  return fleetCircuitBreaker.snapshot(DEFAULT_FLEET_CONCURRENCY, globalRetries);
}
