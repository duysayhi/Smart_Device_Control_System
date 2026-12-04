import { z } from 'zod';

export const PlatformSchema = z.enum(['ALL', 'ANDROID', 'IOS']);
export type TargetPlatform = z.infer<typeof PlatformSchema>;
export type DevicePlatform = 'ANDROID' | 'IOS';

const step = z.number().int().positive();
const pct = z.number().min(0).max(1);
export const AndroidPackageSchema = z.string().max(255).regex(/^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*)+$/);
export const IosBundleSchema = z.string().max(255).regex(/^[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/);

const OpenApp = z.object({
  step, action_type: z.literal('OPEN_APP'),
  params: z.object({ app_name: z.string(), android_package: AndroidPackageSchema.optional(), ios_bundle_id: IosBundleSchema.optional() }),
});
const Tap = z.object({
  step, action_type: z.literal('TAP'),
  params: z.object({ x_pct: pct.optional(), y_pct: pct.optional(), label: z.string().optional(), exact_unique: z.boolean().optional() })
    .refine(p => p.label !== undefined || (p.x_pct !== undefined && p.y_pct !== undefined), 'TAP needs label or x_pct+y_pct'),
});
const Swipe = z.object({
  step, action_type: z.literal('SWIPE'),
  params: z.object({ direction: z.enum(['UP', 'DOWN', 'LEFT', 'RIGHT']), duration_ms: z.number().int().positive().optional() }),
});
const InputText = z.object({
  step, action_type: z.literal('INPUT_TEXT'),
  params: z.object({ text: z.string(), press_enter: z.boolean().optional() }),
});
const SystemNav = z.object({
  step, action_type: z.literal('SYSTEM_NAV'),
  params: z.object({ nav: z.enum(['HOME', 'BACK', 'APP_SWITCHER', 'LOCK', 'UNLOCK', 'VOLUME_UP', 'VOLUME_DOWN']) }),
});
const CustomCmd = z.object({
  step, action_type: z.literal('CUSTOM_CMD'),
  params: z.object({ android_adb_shell: z.string().optional(), ios_wda_endpoint: z.string().optional(), ios_wda_body: z.record(z.string(), z.unknown()).optional() }),
});
const StopAll = z.object({ step, action_type: z.literal('STOP_ALL'), params: z.object({}).default({}) });

export const ActionSchema = z.union([OpenApp, Tap, Swipe, InputText, SystemNav, CustomCmd, StopAll]);

export const DeviceOverrideSchema = z.object({
  target_platform: PlatformSchema.optional(),
  target_ids: z.array(z.string()).default([]),
  actions: z.array(ActionSchema).min(1),
});
export type DeviceOverride = z.infer<typeof DeviceOverrideSchema>;

export const VoiceIntentSchema = z.object({
  intent_summary: z.string(),
  assistant_reply: z.string().max(320).optional(),
  target_platform: PlatformSchema,
  target_scope: z.enum(['ALL', 'SUBSET']),
  target_ids: z.array(z.string()).default([]),
  execution_mode: z.enum(['PARALLEL', 'SEQUENTIAL']).default('PARALLEL'),
  actions: z.array(ActionSchema).min(1),
  /** Extra steps appended only for the named devices ("riêng iPhone 1 thì ..."). */
  device_overrides: z.array(DeviceOverrideSchema).default([]),
  need_confirmation: z.boolean().default(false),
});
export type VoiceIntent = z.infer<typeof VoiceIntentSchema>;
export type Action = VoiceIntent['actions'][number];

export interface Device {
  id: string;               // android_1 / ios_2
  platform: DevicePlatform;
  serial: string;           // adb serial or iOS udid
  name: string;
  state: string;            // android: device|offline|unauthorized ; ios: ready
  wdaPort?: number;         // iOS: localhost port forwarded to WebDriverAgent
  mock?: boolean;
}
export const isUsable = (d: Device) => (d.platform === 'ANDROID' ? d.state === 'device' : d.state === 'ready');

export interface CommandResult { code: number; stdout: string; stderr: string }
export interface CallOptions { timeoutMs?: number; signal?: AbortSignal }
export interface CommandRunner {
  run(cmd: string, args: string[], opts?: CallOptions): Promise<CommandResult>;
  /** Long-running helper (e.g. iproxy). Returns a stop function. */
  spawnBackground?(cmd: string, args: string[]): Promise<() => void>;
}
export interface HttpResponse { status: number; json: any }
export interface HttpClient {
  request(method: 'GET' | 'POST' | 'DELETE', url: string, body?: unknown, opts?: CallOptions): Promise<HttpResponse>;
}

export interface DriverContext { signal: AbortSignal; timeoutMs: number; log: (command: string) => void }
export type ObservationKind = 'app' | 'home' | 'lock' | 'screen';
export interface DeviceObservation {
  app?: string;
  home?: boolean;
  locked?: boolean;
  screen?: string;
  labels?: string[];
  focusedText?: string;
  focusedField?: string;
}
export interface PlatformDriver {
  run(device: Device, action: Action, ctx: DriverContext): Promise<void>;
  observe?(device: Device, kind: ObservationKind, ctx: DriverContext): Promise<DeviceObservation>;
}

export interface StepVerification {
  step: number;
  action: Action['action_type'];
  status: 'VERIFIED' | 'UNVERIFIED';
  detail: string;
}

export interface DeviceResult {
  device_id: string;
  platform: DevicePlatform;
  status: 'SUCCESS' | 'FAILED';
  latency_ms: number;
  executed_commands: string[];
  step_verifications?: StepVerification[];
  error?: string;
}
export interface ExecutionReport {
  status: 'COMPLETED' | 'NEEDS_CONFIRMATION' | 'STOPPED' | 'NO_TARGETS';
  intent_summary: string;
  execution_mode: 'PARALLEL' | 'SEQUENTIAL';
  total_ms: number;
  results: DeviceResult[];
}

export class TimeoutError extends Error {
  constructor(what: string, ms: number) { super(`${what} timed out after ${ms}ms`); this.name = 'TimeoutError'; }
}
export class VoiceParseError extends Error {
  constructor(message: string) { super(message); this.name = 'VoiceParseError'; }
}
