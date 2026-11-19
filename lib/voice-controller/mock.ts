// In-memory fakes for ADB and WebDriverAgent so the whole pipeline runs with no phone attached.
import type { CallOptions, CommandResult, CommandRunner, HttpClient, HttpResponse } from './types.ts';
import { TimeoutError } from './types.ts';

export interface Fault { kind: 'timeout' | 'error' | 'disconnect'; afterCalls: number }
export interface CallRecord { target: string; line: string; start: number; end: number }

const sleep = (ms: number, signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
  if (signal?.aborted) return reject(new Error('aborted'));
  const t = setTimeout(resolve, ms);
  signal?.addEventListener('abort', () => { clearTimeout(t); reject(new Error('aborted')); }, { once: true });
});

class FaultInjector {
  readonly calls: CallRecord[] = [];
  private readonly counts = new Map<string, number>();
  readonly faults = new Map<string, Fault>();
  latencyMs: number;
  constructor(latencyMs: number) { this.latencyMs = latencyMs; }

  async simulate(target: string, line: string, opts: CallOptions | undefined, respond: () => any) {
    const n = (this.counts.get(target) ?? 0) + 1;
    this.counts.set(target, n);
    const start = performance.now();
    const rec: CallRecord = { target, line, start, end: start };
    this.calls.push(rec);
    const fault = this.faults.get(target);
    try {
      if (fault && n > fault.afterCalls) {
        if (fault.kind === 'timeout') {
          const ms = opts?.timeoutMs ?? 15000;
          await sleep(ms, opts?.signal);
          throw new TimeoutError(line, ms);
        }
        await sleep(this.latencyMs, opts?.signal);
        throw new Error(fault.kind === 'disconnect' ? 'device offline (USB disconnected)' : 'simulated command failure');
      }
      await sleep(this.latencyMs, opts?.signal);
      return respond();
    } finally { rec.end = performance.now(); }
  }
}

export const MOCK_UI_XML = `<?xml version='1.0' encoding='UTF-8' standalone='yes' ?><hierarchy rotation="0">
<node text="Đăng nhập" resource-id="btn_login" class="android.widget.Button" content-desc="" bounds="[100,1000][980,1160]" />
<node text="Tìm kiếm" resource-id="search" class="android.widget.EditText" content-desc="" bounds="[100,200][980,320]" /></hierarchy>`;

export class MockCommandRunner implements CommandRunner {
  readonly net: FaultInjector;
  constructor(latencyMs = 40) { this.net = new FaultInjector(latencyMs); }
  get calls() { return this.net.calls; }
  failDevice(serial: string, kind: Fault['kind'] = 'timeout', afterCalls = 0) { this.net.faults.set(serial, { kind, afterCalls }); }

  async run(cmd: string, args: string[], opts?: CallOptions): Promise<CommandResult> {
    const i = args.indexOf('-s');
    const serial = i >= 0 ? args[i + 1] : 'host';
    const shell = args[args.indexOf('shell') + 1] ?? args.join(' ');
    const line = `${cmd} ${args.join(' ')}`;
    const stdout = await this.net.simulate(serial, line, opts, () => {
      if (shell.startsWith('wm size')) return 'Physical size: 1080x2400\n';
      if (shell.startsWith('cat /sdcard/window_dump.xml')) return MOCK_UI_XML;
      if (shell.startsWith('monkey')) return 'Events injected: 1\n## Network stats: elapsed time=5ms\n';
      return '';
    });
    return { code: 0, stdout, stderr: '' };
  }
}

export class MockHttpClient implements HttpClient {
  readonly net: FaultInjector;
  constructor(latencyMs = 40) { this.net = new FaultInjector(latencyMs); }
  get calls() { return this.net.calls; }
  failPort(port: number, kind: Fault['kind'] = 'timeout', afterCalls = 0) { this.net.faults.set(String(port), { kind, afterCalls }); }

  async request(method: 'GET' | 'POST' | 'DELETE', url: string, body?: unknown, opts?: CallOptions): Promise<HttpResponse> {
    const u = new URL(url);
    const port = u.port;
    const line = `${method} ${url}${body === undefined ? '' : ' ' + JSON.stringify(body)}`;
    const json = await this.net.simulate(port, line, opts, () => {
      if (u.pathname === '/session') return { sessionId: `mock-${port}`, value: { sessionId: `mock-${port}` } };
      if (u.pathname.endsWith('/window/size')) return { value: { width: 390, height: 844 } };
      if (u.pathname.endsWith('/element')) return { value: { ELEMENT: 'el-1' } };
      return { value: null };
    });
    return { status: 200, json };
  }
}
