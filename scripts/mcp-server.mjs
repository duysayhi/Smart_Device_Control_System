#!/usr/bin/env node
// Phone Commander MCP server (Model Context Protocol, stdio transport).
//
// Exposes the running Agent's device control as MCP tools, so any MCP client (Claude, an IDE, a
// local model runner) can see phones, act on them and run fleet goals. It is a thin layer over the
// Agent's own HTTP API: every action still goes through the Agent's validation, group planning and
// per-step verification. Nothing here talks to ADB directly.
//
//   node scripts/mcp-server.mjs            (Agent at http://127.0.0.1:3002, or PHONE_COMMANDER_URL)
//
// Client config example (claude_desktop_config.json / .mcp.json):
//   { "mcpServers": { "phone-commander": { "command": "node", "args": ["<repo>/scripts/mcp-server.mjs"] } } }
import { createInterface } from 'node:readline';

const AGENT = new URL(process.env.PHONE_COMMANDER_URL ?? 'http://127.0.0.1:3002');
if (!['127.0.0.1', 'localhost', '[::1]'].includes(AGENT.hostname)) {
  throw new Error('PHONE_COMMANDER_URL must point at the Agent on this computer (loopback only).');
}
const PROTOCOL = '2025-06-18';
const SERVER = { name: 'phone-commander', version: '0.1.14' };

// The Agent's APIs accept only same-origin loopback calls; present them as the Agent page would.
async function agent(path, body, { timeoutMs = 120_000 } = {}) {
  const response = await fetch(new URL(path, AGENT), {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? {} : { 'content-type': 'application/json', origin: AGENT.origin, 'sec-fetch-site': 'same-origin' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  }).catch(error => { throw new Error(`Không kết nối được Agent tại ${AGENT.origin} (${error.message}). Hãy mở Phone Commander.`); });
  const type = response.headers.get('content-type') ?? '';
  if (type.startsWith('image/')) {
    if (!response.ok) throw new Error(`Agent trả lỗi HTTP ${response.status}.`);
    return { image: Buffer.from(await response.arrayBuffer()).toString('base64'), mimeType: type.split(';')[0] };
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.success === false) throw new Error(data.error ?? `Agent trả lỗi HTTP ${response.status}.`);
  return data;
}

const serial = { type: 'string', description: 'ADB serial of the phone (from list_devices).' };
const tools = [
  {
    name: 'list_devices',
    description: 'List connected phones with their fleet id, serial, model, platform and state, and whether the AI planner is configured.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
    run: async () => {
      const fleet = await agent('/api/fleet');
      return { aiReady: fleet.aiReady, aiModel: fleet.aiModel, warnings: fleet.warnings,
        devices: fleet.devices.map(({ id, serial: s, name, platform, state }) => ({ id, serial: s, name, platform, state })) };
    },
  },
  {
    name: 'screenshot',
    description: 'Current screen of one phone as a PNG image.',
    inputSchema: { type: 'object', properties: { serial }, required: ['serial'], additionalProperties: false },
    annotations: { readOnlyHint: true },
    run: async ({ serial: s }) => agent(`/api/devices/${encodeURIComponent(s)}/screenshot?width=720`, undefined, { timeoutMs: 20_000 }),
  },
  {
    name: 'tap',
    description: 'Tap a point on one phone, given as fractions of the screen width and height (0..1).',
    inputSchema: { type: 'object', properties: { serial, x: { type: 'number', minimum: 0, maximum: 1 }, y: { type: 'number', minimum: 0, maximum: 1 } },
      required: ['serial', 'x', 'y'], additionalProperties: false },
    run: ({ serial: s, x, y }) => agent(`/api/devices/${encodeURIComponent(s)}/control`, { action: 'tap', xPct: x, yPct: y }, { timeoutMs: 20_000 }),
  },
  {
    name: 'swipe',
    description: 'Swipe on one phone in a direction (up scrolls content down).',
    inputSchema: { type: 'object', properties: { serial, direction: { type: 'string', enum: ['up', 'down', 'left', 'right'] } },
      required: ['serial', 'direction'], additionalProperties: false },
    run: ({ serial: s, direction }) => agent(`/api/devices/${encodeURIComponent(s)}/control`, { action: 'swipe', direction }, { timeoutMs: 20_000 }),
  },
  {
    name: 'type_text',
    description: 'Type text into the focused field on one phone (tap the field first). Optionally press Enter.',
    inputSchema: { type: 'object', properties: { serial, text: { type: 'string', minLength: 1, maxLength: 500 }, submit: { type: 'boolean' } },
      required: ['serial', 'text'], additionalProperties: false },
    run: ({ serial: s, text, submit }) => agent(`/api/devices/${encodeURIComponent(s)}/control`, { action: 'text', text, ...(submit ? { submit: true } : {}) }, { timeoutMs: 20_000 }),
  },
  {
    name: 'press_key',
    description: 'Press a navigation or hardware key on one phone.',
    inputSchema: { type: 'object', properties: { serial, key: { type: 'string', enum: ['HOME', 'BACK', 'APP_SWITCH', 'VOLUME_UP', 'VOLUME_DOWN'] } },
      required: ['serial', 'key'], additionalProperties: false },
    run: ({ serial: s, key }) => agent(`/api/devices/${encodeURIComponent(s)}/control`, { action: 'key', keycode: key }, { timeoutMs: 20_000 }),
  },
  {
    name: 'plan_goal',
    description: 'Plan a Vietnamese goal (e.g. "Mở Cài đặt rồi vào Wi-Fi") for up to 64 phones. Phones that look the same share one plan; '
      + 'returns a reference to execute, the steps per phone and planning stats (groups, LLM calls). Nothing runs yet.',
    inputSchema: { type: 'object', properties: {
      goal: { type: 'string', minLength: 1, maxLength: 1600 },
      device_ids: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 64, description: 'Fleet ids from list_devices (e.g. android_1).' },
    }, required: ['goal', 'device_ids'], additionalProperties: false },
    run: async ({ goal, device_ids }) => {
      const plan = await agent('/api/fleet', { type: 'PLAN', prompt: goal, selectedDeviceIds: device_ids }, { timeoutMs: 180_000 });
      return { reference: plan.reference, expiresAt: plan.expiresAt, summary: plan.intent?.intent_summary, reply: plan.intent?.assistant_reply,
        needsConfirmation: plan.intent?.need_confirmation, planning: plan.planning, devices: plan.devices, warnings: plan.warnings };
    },
  },
  {
    name: 'execute_plan',
    description: 'Run a plan from plan_goal on its phones, verifying each step per phone. Plans marked as needing confirmation '
      + 'run only with confirmed=true; confirm with the user first.',
    inputSchema: { type: 'object', properties: { reference: { type: 'string' }, confirmed: { type: 'boolean' } }, required: ['reference'], additionalProperties: false },
    annotations: { destructiveHint: true },
    run: ({ reference, confirmed = false }) => agent('/api/fleet', { type: 'EXECUTE', reference, confirmed }, { timeoutMs: 300_000 }),
  },
  {
    name: 'stop_all',
    description: 'Stop every running command on every phone.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    run: () => agent('/api/fleet', { type: 'STOP' }),
  },
];

// iPhone tools come from iphone-control behind the Agent (/api/ios/iphone-control), so one MCP
// server covers Android and iPhone. If the Agent has no iPhone support, the list simply omits them.
async function iphoneTools() {
  try {
    const data = await agent('/api/ios/iphone-control', undefined, { timeoutMs: 40_000 });
    return data.available ? data.tools : [];
  } catch { return []; }
}

async function callIphone(name, args) {
  try {
    const result = await agent('/api/ios/iphone-control', { tool: name, arguments: args }, { timeoutMs: 200_000 });
    return { content: result.content, isError: result.isError };
  } catch (error) {
    return { content: [{ type: 'text', text: error instanceof Error ? error.message : String(error) }], isError: true };
  }
}

function reply(id, result) { process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result }) + '\n'); }
function fail(id, code, message) { process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, error: { code, message } }) + '\n'); }

async function handle(message) {
  const { id, method, params } = message;
  if (method === 'initialize') {
    // We answer with the one protocol revision we implement; clients that need another can disconnect.
    return reply(id, { protocolVersion: PROTOCOL, serverInfo: SERVER,
      capabilities: { tools: { listChanged: false } },
      instructions: 'Điều khiển điện thoại qua Phone Commander Agent. Dùng list_devices trước; plan_goal rồi execute_plan cho mục tiêu nhiều bước; tap/swipe/type_text/press_key cho thao tác đơn lẻ trên Android; các công cụ iphone_* điều khiển iPhone (qua iphone-control).' });
  }
  if (method === 'ping') return reply(id, {});
  if (method === 'tools/list') {
    const own = tools.map(({ run: _run, ...tool }) => tool);
    return reply(id, { tools: [...own, ...(await iphoneTools()).filter(tool => !own.some(o => o.name === tool.name))] });
  }
  if (method === 'tools/call') {
    const tool = tools.find(t => t.name === params?.name);
    if (!tool && /^iphone_/.test(params?.name ?? '')) return reply(id, await callIphone(params.name, params.arguments ?? {}));
    if (!tool) return fail(id, -32602, `Unknown tool: ${params?.name}`);
    try {
      const result = await tool.run(params.arguments ?? {});
      const content = result?.image
        ? [{ type: 'image', data: result.image, mimeType: result.mimeType }]
        : [{ type: 'text', text: JSON.stringify(result, null, 2) }];
      return reply(id, { content, isError: false });
    } catch (error) {
      // Tool failures are results the model can read and react to, not protocol errors.
      return reply(id, { content: [{ type: 'text', text: error instanceof Error ? error.message : String(error) }], isError: true });
    }
  }
  if (id !== undefined) fail(id, -32601, `Method not found: ${method}`);
}

createInterface({ input: process.stdin }).on('line', line => {
  if (!line.trim()) return;
  let message;
  try { message = JSON.parse(line); } catch { return fail(null, -32700, 'Parse error'); }
  void handle(message).catch(error => message.id !== undefined && fail(message.id, -32603, error.message));
});
