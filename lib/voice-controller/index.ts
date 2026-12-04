import { DeviceManager } from './device-manager.ts';
import { AndroidDriver, IosDriver } from './drivers.ts';
import { CrossPlatformExecutor } from './executor.ts';
import { MockCommandRunner, MockHttpClient } from './mock.ts';
import { RealCommandRunner, RealHttpClient, resolveAdbPath } from './runtime.ts';
import { OllamaClient, VoiceIntentParser } from './voice-intent-parser.ts';
import type { LlmClient } from './voice-intent-parser.ts';

export * from './types.ts';
export * from './device-manager.ts';
export * from './drivers.ts';
export * from './executor.ts';
export * from './mock.ts';
export * from './voice-intent-parser.ts';
export * from './cloud.ts';
export { resolveAdbPath, resolvePythonTool, RealCommandRunner, RealHttpClient } from './runtime.ts';

export interface VoiceController {
  deviceManager: DeviceManager; parser: VoiceIntentParser; executor: CrossPlatformExecutor;
  mocks?: { runner: MockCommandRunner; http: MockHttpClient };
}

/** MOCK_MODE=true (or mock:true) wires the fake ADB/WDA; otherwise real adb / iOS tooling / HTTP. */
export function createVoiceController(o: { mock?: boolean; llm?: LlmClient; latencyMs?: number; stepTimeoutMs?: number } = {}): VoiceController {
  const mock = o.mock ?? process.env.MOCK_MODE === 'true';
  const runner = mock ? new MockCommandRunner(o.latencyMs) : new RealCommandRunner();
  const http = mock ? new MockHttpClient(o.latencyMs) : new RealHttpClient();
  const deviceManager = new DeviceManager({ mock, runner, autoForward: !mock });
  const executor = new CrossPlatformExecutor(deviceManager, {
    drivers: { ANDROID: new AndroidDriver(runner), IOS: new IosDriver(http) }, stepTimeoutMs: o.stepTimeoutMs,
  });
  const parser = new VoiceIntentParser({ llm: o.llm });
  return { deviceManager, parser, executor, ...(mock ? { mocks: { runner: runner as MockCommandRunner, http: http as MockHttpClient } } : {}) };
}
export { OllamaClient };

/**
 * Real wiring, no mock branch anywhere: real adb.exe (talking to ANDROID_ADB_SERVER_PORT), real iOS CLIs,
 * real HTTP to WebDriverAgent on localhost ports, optional real Ollama.
 */
export function createRealVoiceController(o: {
  llm?: LlmClient; adbPath?: string; adbServerPort?: number; wdaBasePort?: number; probeWdaPorts?: number; iosToolTimeoutMs?: number;
  stepTimeoutMs?: number; autoForward?: boolean; parserMode?: 'auto' | 'llm' | 'rules'; wdaEndpoints?: number[];
} = {}): VoiceController {
  const adbPath = o.adbPath ?? resolveAdbPath();
  const runner = new RealCommandRunner(o.adbServerPort ? { env: { ANDROID_ADB_SERVER_PORT: String(o.adbServerPort) } as unknown as NodeJS.ProcessEnv } : {});
  const http = new RealHttpClient();
  const deviceManager = new DeviceManager({ mock: false, runner, http, adbPath, wdaBasePort: o.wdaBasePort, probeWdaPorts: o.probeWdaPorts ?? 4, wdaEndpoints: o.wdaEndpoints, iosToolTimeoutMs: o.iosToolTimeoutMs, autoForward: o.autoForward ?? false });
  const executor = new CrossPlatformExecutor(deviceManager, { drivers: { ANDROID: new AndroidDriver(runner, adbPath), IOS: new IosDriver(http) }, stepTimeoutMs: o.stepTimeoutMs });
  return { deviceManager, parser: new VoiceIntentParser({ llm: o.llm, mode: o.parserMode }), executor };
}
