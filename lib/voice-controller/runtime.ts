// Real (non-mock) implementations of the command runner and HTTP client.
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CallOptions, CommandResult, CommandRunner, HttpClient, HttpResponse } from './types.ts';
import { TimeoutError } from './types.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(here, '..', '..');
const exe = process.platform === 'win32' ? '.exe' : '';

function onPath(name: string): string | undefined {
  for (const dir of (process.env.PATH ?? process.env.Path ?? '').split(path.delimiter).filter(Boolean)) {
    for (const ext of process.platform === 'win32' ? ['.exe', '.cmd', '.bat'] : ['']) {
      const full = path.join(dir, name + ext);
      if (fs.existsSync(full)) return full;
    }
  }
}
/** adb lookup order: $ADB_PATH, PATH, then ./bin/platform-tools/adb(.exe) of this project. */
export function resolveAdbPath(): string {
  if (process.env.ADB_PATH) return process.env.ADB_PATH;
  const local = [path.join(process.cwd(), 'bin', 'platform-tools', `adb${exe}`), path.join(projectRoot, 'bin', 'platform-tools', `adb${exe}`)];
  return onPath('adb') ?? local.find(p => fs.existsSync(p)) ?? 'adb';
}
/** iOS CLI lookup: PATH, then the project's .venv. Returns the bare name if not found (runner reports ENOENT). */
export function resolvePythonTool(name: string): string {
  const venv = [path.join(projectRoot, '.venv', process.platform === 'win32' ? 'Scripts' : 'bin', name + exe)];
  return onPath(name) ?? venv.find(p => fs.existsSync(p)) ?? name;
}

export class RealCommandRunner implements CommandRunner {
  private readonly env?: NodeJS.ProcessEnv;
  constructor(o: { env?: NodeJS.ProcessEnv } = {}) { this.env = o.env; }
  run(cmd: string, args: string[], opts: CallOptions = {}): Promise<CommandResult> {
    return new Promise((resolve, reject) => {
      const child = execFile(cmd, args, { timeout: opts.timeoutMs ?? 15000, windowsHide: true, maxBuffer: 16 * 1024 * 1024, signal: opts.signal, env: this.env ? { ...process.env, ...this.env } : process.env },
        (error, stdout, stderr) => {
          const e = error as (NodeJS.ErrnoException & { killed?: boolean; code?: any }) | null;
          if (e?.code === 'ENOENT') return resolve({ code: -1, stdout: '', stderr: `ENOENT: ${cmd} not found` });
          if (e?.killed && !opts.signal?.aborted) return reject(new TimeoutError(`${cmd} ${args.join(' ')}`, opts.timeoutMs ?? 15000));
          if (e && (e.name === 'AbortError' || opts.signal?.aborted)) return reject(new Error('aborted'));
          resolve({ code: typeof e?.code === 'number' ? e.code : e ? 1 : 0, stdout: String(stdout), stderr: String(stderr) });
        });
      child.on('error', () => { /* handled in callback */ });
    });
  }
  async spawnBackground(cmd: string, args: string[]): Promise<() => void> {
    const child = spawn(cmd, args, { stdio: 'ignore', windowsHide: true, detached: false, env: this.env ? { ...process.env, ...this.env } : process.env });
    child.on('error', () => {});
    return () => { child.kill(); };
  }
}

export class RealHttpClient implements HttpClient {
  async request(method: 'GET' | 'POST' | 'DELETE', url: string, body?: unknown, opts: CallOptions = {}): Promise<HttpResponse> {
    const timeout = AbortSignal.timeout(opts.timeoutMs ?? 15000);
    const signal = opts.signal ? AbortSignal.any([opts.signal, timeout]) : timeout;
    try {
      const res = await fetch(url, { method, signal, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
      const text = await res.text();
      let json: any = null; try { json = text ? JSON.parse(text) : null; } catch { json = { raw: text }; }
      return { status: res.status, json };
    } catch (e) {
      if (timeout.aborted && !opts.signal?.aborted) throw new TimeoutError(`${method} ${url}`, opts.timeoutMs ?? 15000);
      throw e;
    }
  }
}
