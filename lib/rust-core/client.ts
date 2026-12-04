/**
 * Authenticated client for the native Rust ADB Engine (phone-commander-core.exe).
 * Reads X-Bridge-Token from PHONE_BRIDGE_TOKEN or the restricted token file (data/.rust-core-token).
 * Distinguishes connection-refused (safe fallback to Node ADB) from post-send timeout
 * (no fallback, preventing duplicate touch/key execution).
 */
import fs from 'node:fs';
import path from 'node:path';

function getRustCoreUrl(): string {
  return (process.env.RUST_CORE_URL || 'http://127.0.0.1:47821').replace(/\/+$/, '');
}

export function readRustBridgeToken(): string | undefined {
  const fromEnv = process.env.PHONE_BRIDGE_TOKEN?.trim();
  if (fromEnv) return fromEnv;
  const tokenFile = process.env.RUST_CORE_TOKEN_FILE?.trim() || path.join(process.cwd(), 'data', '.rust-core-token');
  try {
    const raw = fs.readFileSync(tokenFile, 'utf8').trim();
    return raw || undefined;
  } catch {
    return undefined;
  }
}

function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...(extra ?? {}) };
  const token = readRustBridgeToken();
  if (token) headers['X-Bridge-Token'] = token;
  return headers;
}

function isConnectionRefusedError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; code?: string; message?: string; cause?: { code?: string; message?: string } };
  if (e.name === 'TimeoutError' || e.name === 'AbortError') return false;
  const code = e.code || e.cause?.code || '';
  const msg = `${e.message ?? ''} ${e.cause?.message ?? ''}`;
  return (
    code === 'ECONNREFUSED' ||
    code === 'ENOENT' ||
    code === 'EHOSTUNREACH' ||
    /ECONNREFUSED|connect ECONNREFUSED/i.test(msg)
  );
}

export interface RustCoreHealth {
  ok: boolean;
  engine: string;
  version: string;
  adb_path: string;
  adbAvailable?: boolean;
  controlAvailable?: boolean;
  max_concurrent_devices: number;
  available_permits: number;
}

export type RustControlOutcome =
  | { kind: 'response'; status: number; data: Record<string, unknown> }
  | { kind: 'unreachable' }
  | { kind: 'ambiguous_timeout'; error: string };

export async function getRustCoreHealth(): Promise<RustCoreHealth | null> {
  try {
    const res = await fetch(`${getRustCoreUrl()}/health`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(800),
    });
    if (!res.ok) return null;
    return (await res.json()) as RustCoreHealth;
  } catch {
    return null;
  }
}

export async function captureScreenshotViaRust(serial: string): Promise<Buffer | null> {
  try {
    const res = await fetch(`${getRustCoreUrl()}/screenshot/${encodeURIComponent(serial)}`, {
      headers: authHeaders(),
      cache: 'no-store',
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    return Buffer.from(await res.arrayBuffer());
  } catch {
    return null;
  }
}

export async function wakeDeviceViaRust(serial: string): Promise<boolean> {
  try {
    const res = await fetch(`${getRustCoreUrl()}/wake/${encodeURIComponent(serial)}`, {
      method: 'POST',
      headers: authHeaders(),
      signal: AbortSignal.timeout(4000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function controlDeviceViaRust(
  serial: string,
  payload: Record<string, unknown>,
  fetcher: typeof fetch = fetch,
): Promise<RustControlOutcome> {
  try {
    const res = await fetcher(`${getRustCoreUrl()}/devices/${encodeURIComponent(serial)}/control`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10_000),
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { kind: 'response', status: res.status, data };
  } catch (err) {
    if (isConnectionRefusedError(err)) {
      return { kind: 'unreachable' };
    }
    return {
      kind: 'ambiguous_timeout',
      error: 'Rust Core quá thời gian phản hồi sau khi có thể đã nhận lệnh; không chạy lại để tránh lặp thao tác.',
    };
  }
}
