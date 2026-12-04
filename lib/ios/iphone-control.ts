// Bridge to iphone-control (https://github.com/Derrors/iphone-control, MIT): controls a real
// USB-connected iPhone without a Mac and speaks MCP over stdio. On Windows it runs inside WSL 2
// (the iPhone is attached to WSL with usbipd-win); on Linux/macOS it runs directly.
//
// The Agent keeps one long-lived `iphone-control mcp` child and forwards tool calls to it, so the
// iPhone shows up next to the Android tools in Phone Commander's own MCP server and behind the
// same local-only / remote-gateway checks as every other Agent API.
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createInterface } from 'node:readline';

export type McpContent = { type: 'text'; text: string } | { type: 'image'; data: string; mimeType: string } | { type: string; [key: string]: unknown };
export type McpTool = { name: string; description?: string; inputSchema: Record<string, unknown>; annotations?: Record<string, unknown> };
export type McpToolResult = { content: McpContent[]; isError: boolean };

const PROTOCOL = '2025-06-18';
const TOOL_NAME = /^iphone_[a-z0-9_]{1,60}$/;

export function iphoneControlCommand(env: NodeJS.ProcessEnv = process.env, platform: NodeJS.Platform = process.platform): { command: string; args: string[] } {
  if (platform !== 'win32') return { command: 'iphone-control', args: ['mcp'] };
  const distro = env.IPHONE_CONTROL_WSL_DISTRO?.trim() || 'Ubuntu';
  if (!/^[\w.-]{1,64}$/.test(distro)) throw new Error('IPHONE_CONTROL_WSL_DISTRO is not a valid WSL distribution name.');
  return { command: 'wsl.exe', args: ['-d', distro, '--', 'iphone-control', 'mcp'] };
}

export class IphoneControlClient {
  private child: ChildProcessWithoutNullStreams | null = null;
  private ready: Promise<void> | null = null;
  private tools: McpTool[] | null = null;
  private next = 1;
  private readonly waiting = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void; timer: NodeJS.Timeout }>();
  private stderr = '';

  private readonly command: string;
  private readonly args: readonly string[];

  constructor(command: string, args: readonly string[]) {
    this.command = command;
    this.args = args;
  }

  private start(): Promise<void> {
    if (this.ready) return this.ready;
    const child = spawn(this.command, [...this.args], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    this.child = child;
    this.stderr = '';
    child.stderr.on('data', chunk => { this.stderr = (this.stderr + chunk).slice(-2000); });
    createInterface({ input: child.stdout }).on('line', line => {
      let message: { id?: number; result?: unknown; error?: { message?: string } };
      try { message = JSON.parse(line); } catch { return; }
      const waiter = message.id === undefined ? undefined : this.waiting.get(message.id);
      if (!waiter) return;
      this.waiting.delete(message.id!);
      clearTimeout(waiter.timer);
      if (message.error) waiter.reject(new Error(message.error.message ?? 'iphone-control error'));
      else waiter.resolve(message.result);
    });
    const failAll = (error: Error) => {
      for (const [id, waiter] of this.waiting) { clearTimeout(waiter.timer); waiter.reject(error); this.waiting.delete(id); }
      if (this.child === child) { this.child = null; this.ready = null; this.tools = null; }
    };
    child.on('error', error => failAll(new Error(`Không chạy được iphone-control (${error.message}). Cần WSL 2 có cài iphone-control.`)));
    child.on('exit', code => failAll(new Error(`iphone-control đã dừng (mã ${code}). ${this.stderr.trim().split('\n').at(-1) ?? ''}`.trim())));
    this.ready = this.request('initialize', { protocolVersion: PROTOCOL, capabilities: {}, clientInfo: { name: 'phone-commander', version: '0.1.14' } }, 30_000)
      .then(() => { this.notify('notifications/initialized'); })
      .catch(error => { this.stop(); throw error; });
    return this.ready;
  }

  private notify(method: string) {
    this.child?.stdin.write(JSON.stringify({ jsonrpc: '2.0', method }) + '\n');
  }

  private request(method: string, params: unknown, timeoutMs: number): Promise<unknown> {
    const child = this.child;
    if (!child) return Promise.reject(new Error('iphone-control chưa chạy.'));
    const id = this.next++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.waiting.delete(id); reject(new Error(`iphone-control không trả lời ${method} sau ${Math.round(timeoutMs / 1000)} giây.`)); }, timeoutMs);
      this.waiting.set(id, { resolve, reject, timer });
      child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    });
  }

  async listTools(): Promise<McpTool[]> {
    await this.start();
    if (!this.tools) {
      const result = await this.request('tools/list', {}, 30_000) as { tools?: McpTool[] };
      this.tools = (result.tools ?? []).filter(tool => TOOL_NAME.test(tool.name));
    }
    return this.tools;
  }

  async callTool(name: string, args: Record<string, unknown>, timeoutMs = 180_000): Promise<McpToolResult> {
    const tools = await this.listTools();
    if (!tools.some(tool => tool.name === name)) throw new Error(`iphone-control không có công cụ ${name}.`);
    const result = await this.request('tools/call', { name, arguments: args }, timeoutMs) as Partial<McpToolResult>;
    return { content: Array.isArray(result.content) ? result.content : [], isError: Boolean(result.isError) };
  }

  stop() {
    const child = this.child;
    this.child = null; this.ready = null; this.tools = null;
    child?.kill();
  }
}

const shared = globalThis as typeof globalThis & { __iphoneControl?: IphoneControlClient };
export function iphoneControl(): IphoneControlClient {
  if (!shared.__iphoneControl) {
    const { command, args } = iphoneControlCommand();
    shared.__iphoneControl = new IphoneControlClient(command, args);
  }
  return shared.__iphoneControl;
}
