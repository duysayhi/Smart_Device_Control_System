import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DeviceCircuitBreaker,
  getFleetMaxConcurrency,
  runWithConcurrency,
  runWithRetry,
} from '../lib/android/fleet-sync.ts';
import { CrossPlatformExecutor } from '../lib/voice-controller/executor.ts';

test('the real executor limits dispatch for 100 simulated devices and finishes the other 99 on failure', async () => {
  const devices = Array.from({ length: 100 }, (_, index) => ({
    id: 'android_' + (index + 1), platform: 'ANDROID', state: 'device',
    serial: 'fixture-' + index, name: 'Android ' + (index + 1),
  }));
  let active = 0;
  let peak = 0;
  const driver = { async run(device) {
    peak = Math.max(peak, ++active);
    try {
      await new Promise(resolve => setTimeout(resolve, 5));
      if (device.id === 'android_50') throw new Error('Fixture disconnected');
    } finally { active--; }
  } };
  const executor = new CrossPlatformExecutor(
    { select: () => ({ targets: devices, missing: [] }) },
    { drivers: { ANDROID: driver, IOS: driver } },
  );
  const report = await executor.execute({
    intent_summary: 'Về màn hình chính', execution_mode: 'PARALLEL', device_overrides: [],
    actions: [{ step: 1, action_type: 'SYSTEM_NAV', params: { nav: 'HOME' } }],
  });
  assert.equal(peak, getFleetMaxConcurrency());
  assert.deepEqual(report.results.map(row => row.device_id), devices.map(device => device.id));
  assert.equal(report.results.filter(row => row.status === 'SUCCESS').length, 99);
  assert.match(report.results[49].error, /Fixture disconnected/);
});

test('runWithConcurrency enforces strict max concurrency and preserves result order', async () => {
  const items = Array.from({ length: 16 }, (_, i) => i + 1);
  let active = 0;
  let peak = 0;

  const settled = await runWithConcurrency(items, 4, async (n) => {
    active += 1;
    peak = Math.max(peak, active);
    await new Promise((r) => setTimeout(r, 15));
    active -= 1;
    if (n === 7) throw new Error('Simulated timeout on device 7');
    return n * 10;
  });

  assert.equal(peak <= 4, true, `Expected peak <= 4, got ${peak}`);
  assert.equal(settled.length, 16);
  assert.equal(settled[0].status, 'fulfilled');
  assert.equal(settled[0].status === 'fulfilled' && settled[0].value, 10);
  assert.equal(settled[6].status, 'rejected');
  assert.equal(settled[15].status, 'fulfilled');
  assert.equal(settled[15].status === 'fulfilled' && settled[15].value, 160);
});

test('runWithRetry recovers from transient timeout with backoff', async () => {
  let attempts = 0;
  const result = await runWithRetry(
    async () => {
      attempts += 1;
      if (attempts < 2) throw new Error('adb timed out after 6000ms');
      return 'OK';
    },
    { maxAttempts: 3, baseDelayMs: 50, maxDelayMs: 120 },
  );

  assert.equal(result, 'OK');
  assert.equal(attempts, 2);
});

test('DeviceCircuitBreaker opens after threshold, short-circuits, probes HALF_OPEN, and recovers', () => {
  const cb = new DeviceCircuitBreaker({ failureThreshold: 3, cooldownMs: 5000 });
  const t0 = 1_000_000;

  assert.equal(cb.canExecute('dev-1', t0).allowed, true);
  assert.equal(cb.recordFailure('dev-1', new Error('adb timed out'), t0), 'CLOSED');
  assert.equal(cb.recordFailure('dev-1', new Error('adb timed out'), t0 + 10), 'CLOSED');
  assert.equal(cb.recordFailure('dev-1', new Error('adb timed out'), t0 + 20), 'OPEN');

  // Short-circuited during cooldown
  const blocked = cb.canExecute('dev-1', t0 + 1000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.state, 'OPEN');
  assert.equal(blocked.retryAfterMs > 0, true);

  // Transitions to HALF_OPEN after cooldown
  const probe = cb.canExecute('dev-1', t0 + 6000);
  assert.equal(probe.allowed, true);
  assert.equal(probe.state, 'HALF_OPEN');
  assert.equal(cb.canExecute('dev-1', t0 + 6001).allowed, false);

  // Recovers to CLOSED on success
  cb.recordSuccess('dev-1');
  const recovered = cb.canExecute('dev-1', t0 + 6100);
  assert.equal(recovered.allowed, true);
  assert.equal(recovered.state, 'CLOSED');
});
