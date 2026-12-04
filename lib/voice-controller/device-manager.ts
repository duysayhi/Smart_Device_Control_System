import { resolveAdbPath, resolvePythonTool } from './runtime.ts';
import type { CommandRunner, Device, HttpClient, VoiceIntent } from './types.ts';
import { isUsable } from './types.ts';

export interface DeviceManagerOptions {
  mock?: boolean;                 // default: process.env.MOCK_MODE === 'true'
  runner?: CommandRunner;         // required when not mock
  wdaBasePort?: number;           // first localhost port forwarded to WDA (default 8101)
  wdaDevicePort?: number;         // port WDA listens on inside the phone (default 8100)
  autoForward?: boolean;          // spawn `iproxy` for every iOS device
  adbPath?: string;               // default: $ADB_PATH, PATH, ./bin/platform-tools/adb.exe
  resolveTool?: (name: string) => string; // default: PATH, then ./.venv
  http?: HttpClient;              // needed for WDA port probing
  iosToolTimeoutMs?: number;      // pymobiledevice3 can stall for a long time without Apple's usbmuxd service
  probeWdaPorts?: number;         // also look for WDA already forwarded on wdaBasePort..+N-1 (iproxy, Wi-Fi...)
  wdaEndpoints?: number[];        // explicitly approved localhost WDA ports, persisted by the dashboard
}
export interface Selection { targets: Device[]; missing: string[] }

export function parseAdbDevices(out: string) {
  const list: { serial: string; state: string; name: string }[] = [];
  for (const raw of out.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('List of devices') || line.startsWith('*')) continue;
    const m = line.match(/^(\S+)\s+(device|offline|unauthorized|authorizing|recovery|sideload|bootloader|no permissions\S*)\b(.*)$/);
    if (!m) continue;
    const model = m[3].match(/model:(\S+)/)?.[1];
    list.push({ serial: m[1], state: m[2], name: model ? model.replace(/_/g, ' ') : m[1] });
  }
  return list;
}

const UDID = /^[0-9A-Fa-f][0-9A-Fa-f-]{23,}$/;
export function parseIosDevices(out: string, tool: 'pymobiledevice3' | 'tidevice' | 'idevice_id') {
  const list: { udid: string; name: string }[] = [];
  if (tool === 'pymobiledevice3') {
    try {
      const arr = JSON.parse(out.slice(out.indexOf('[')));
      for (const d of arr) if (d?.Identifier) list.push({ udid: String(d.Identifier), name: String(d.DeviceName ?? d.Identifier) });
    } catch { /* not json */ }
    return list;
  }
  for (const raw of out.split(/\r?\n/)) {
    const parts = raw.trim().split(/\s+/);
    if (!parts[0] || !UDID.test(parts[0])) continue;
    list.push({ udid: parts[0], name: tool === 'tidevice' && parts[1] ? parts[1] : parts[0] });
  }
  return list;
}

export class DeviceManager {
  readonly warnings: string[] = [];
  private devices: Device[] = [];
  private readonly mock: boolean;
  private readonly idBySerial = new Map<string, string>();
  private readonly counters = { ANDROID: 0, IOS: 0 };
  private readonly stops: (() => void)[] = [];
  private readonly forwarded = new Set<string>();
  private readonly opts: DeviceManagerOptions;

  constructor(opts: DeviceManagerOptions = {}) {
    this.opts = opts;
    this.mock = opts.mock ?? process.env.MOCK_MODE === 'true';
  }
  get isMock() { return this.mock; }
  list() { return [...this.devices]; }

  private idFor(platform: 'ANDROID' | 'IOS', serial: string) {
    let id = this.idBySerial.get(serial);
    if (!id) { id = `${platform === 'ANDROID' ? 'android' : 'ios'}_${++this.counters[platform]}`; this.idBySerial.set(serial, id); }
    return id; // stable across rescans: a dropped phone keeps its number
  }

  async scan(): Promise<Device[]> {
    this.warnings.length = 0;
    if (this.mock) {
      this.devices = [1, 2, 3].map<Device>(n => ({ id: `android_${n}`, platform: 'ANDROID', serial: `MOCKANDROID00${n}`, name: `Mock Android ${n}`, state: 'device', mock: true }))
        .concat([1, 2, 3].map<Device>(n => ({ id: `ios_${n}`, platform: 'IOS', serial: `00008030-MOCKIOS000000${n}`, name: `Mock iPhone ${n}`, state: 'ready', wdaPort: 8100 + n, mock: true })));
      return this.list();
    }
    const runner = this.opts.runner;
    if (!runner) throw new Error('DeviceManager: a CommandRunner is required when MOCK_MODE is off');
    const found: Device[] = [];

    const adb = this.opts.adbPath ?? resolveAdbPath();
    const resolve = this.opts.resolveTool ?? resolvePythonTool;
    const a = await runner.run(adb, ['devices', '-l'], { timeoutMs: 8000 }).catch(e => ({ code: -1, stdout: '', stderr: String(e) }));
    if (a.code !== 0) this.warnings.push(`adb unavailable (exit ${a.code}): ${a.stderr.trim().slice(0, 160)}`);
    for (const d of parseAdbDevices(a.stdout)) found.push({ id: this.idFor('ANDROID', d.serial), platform: 'ANDROID', serial: d.serial, name: d.name, state: d.state });

    const tools: ['pymobiledevice3' | 'tidevice' | 'idevice_id', string, string[]][] = [
      ['pymobiledevice3', 'pymobiledevice3', ['usbmux', 'list']],
      ['tidevice', 'tidevice', ['list']],
      ['idevice_id', 'idevice_id', ['-l']],
    ];
    let ios: { udid: string; name: string }[] = [];
    // Python CLIs start slowly (several seconds on a cold start), so query all tools concurrently
    // and keep the first non-empty answer in preference order.
    const answers = await Promise.all(tools.map(([, cmd, args]) =>
      runner.run(resolve(cmd), args, { timeoutMs: this.opts.iosToolTimeoutMs ?? 2500 }).catch(e => ({ code: -2, stdout: '', stderr: String(e) }))));
    answers.forEach((r, i) => {
      const cmd = tools[i][1];
      if (r.code === -1) this.warnings.push(`${cmd} unavailable (not installed)`);
      else if (r.code === -2) this.warnings.push(`${cmd} timed out or failed; check iPhone pairing and its USB driver.`);
    });
    for (let i = 0; i < tools.length && !ios.length; i++) if (answers[i].code >= 0) ios = parseIosDevices(answers[i].stdout, tools[i][0]);
    const base = this.opts.wdaBasePort ?? 8101;
    for (const d of ios) {
      const id = this.idFor('IOS', d.udid);
      const port = base + Number(id.split('_')[1]) - 1;
      found.push({ id, platform: 'IOS', serial: d.udid, name: d.name, state: 'ready', wdaPort: port });
      if (this.opts.autoForward && runner.spawnBackground && !this.forwarded.has(d.udid)) {
        this.forwarded.add(d.udid);
        this.stops.push(await runner.spawnBackground('iproxy', [String(port), String(this.opts.wdaDevicePort ?? 8100), '-u', d.udid]));
      }
    }
    const http = this.opts.http, probe = this.opts.probeWdaPorts ?? 0;
    if (http && probe > 0) {
      const claimed = new Set(found.filter(d => d.platform === 'IOS').map(d => d.wdaPort));
      const discoveredPorts = Array.from({ length: probe }, (_, i) => base + i);
      const configuredPorts = this.opts.wdaEndpoints ?? [];
      const ports = [...new Set([...discoveredPorts, ...configuredPorts])]
        .filter(port => Number.isInteger(port) && port >= 1024 && port <= 65535 && !claimed.has(port));
      const alive = await Promise.all(ports.map(async port => {
        const r = await http.request('GET', `http://localhost:${port}/status`, undefined, { timeoutMs: 1000 }).catch(() => undefined);
        return r && r.status === 200 && r.json?.value ? { port, status: r.json.value } : undefined;
      }));
      for (const hit of alive) {
        if (!hit) continue;
        const serial = `wda@${hit.port}`;
        const id = this.idFor('IOS', serial);
        found.push({ id, platform: 'IOS', serial, name: `WDA :${hit.port} (${hit.status.os?.name ?? 'iOS'} ${hit.status.os?.version ?? ''})`.trim(), state: 'ready', wdaPort: hit.port });
      }
    }
    this.devices = found.sort((x, y) => x.id.localeCompare(y.id, undefined, { numeric: true }));
    return this.list();
  }

  /** Stop port-forward helpers. */
  dispose() { for (const stop of this.stops.splice(0)) stop(); this.forwarded.clear(); }

  select(intent: Pick<VoiceIntent, 'target_platform' | 'target_scope' | 'target_ids'>): Selection {
    const byPlatform = this.devices.filter(d => intent.target_platform === 'ALL' || d.platform === intent.target_platform);
    if (intent.target_scope !== 'SUBSET') return { targets: byPlatform, missing: [] };
    const wanted = [...new Set(intent.target_ids.map(i => i.toLowerCase()))];
    const targets = wanted.map(id => this.devices.find(d => d.id === id)).filter((d): d is Device => !!d);
    const missing = wanted.filter(id => !this.devices.some(d => d.id === id));
    return { targets, missing };
  }
}
export { isUsable };
