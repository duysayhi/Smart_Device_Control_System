import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

// A stand-in Agent that records what the MCP server sends it.
function fakeAgent() {
  const calls = [];
  const server = createServer((request, response) => {
    let body = '';
    request.on('data', chunk => { body += chunk; });
    request.on('end', () => {
      calls.push({ method: request.method, url: request.url, origin: request.headers.origin, body: body ? JSON.parse(body) : undefined });
      response.setHeader('content-type', 'application/json');
      if (request.url === '/api/fleet' && request.method === 'GET') {
        return response.end(JSON.stringify({ success: true, aiReady: true, aiModel: 'fake', warnings: [],
          devices: [{ id: 'android_1', serial: 'R58MA78W6QK', name: 'SM A507FN', platform: 'ANDROID', state: 'device' }] }));
      }
      if (request.url.endsWith('/control')) return response.end(JSON.stringify({ ok: true }));
      if (request.url === '/api/ios/iphone-control' && request.method === 'GET') {
        return response.end(JSON.stringify({ success: true, available: true, tools: [{ name: 'iphone_status', description: 'status', inputSchema: { type: 'object', properties: {} } }] }));
      }
      if (request.url === '/api/ios/iphone-control') {
        return response.end(JSON.stringify({ success: true, content: [{ type: 'text', text: 'WDA ready' }], isError: false }));
      }
      if (request.url === '/api/fleet' && JSON.parse(body).type === 'PLAN') {
        return response.end(JSON.stringify({ success: true, reference: '00000000-0000-4000-8000-000000000000', intent: { intent_summary: 'Mở Cài đặt' },
          planning: { devices: 1, groups: 1, llmCalls: 1 }, devices: [] }));
      }
      response.statusCode = 409;
      response.end(JSON.stringify({ error: 'Một nhóm thiết bị đang chạy.' }));
    });
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve({ server, calls, url: `http://127.0.0.1:${server.address().port}` })));
}

function mcp(agentUrl) {
  const child = spawn(process.execPath, [fileURLToPath(new URL('../scripts/mcp-server.mjs', import.meta.url))],
    { env: { ...process.env, PHONE_COMMANDER_URL: agentUrl }, stdio: ['pipe', 'pipe', 'inherit'] });
  const waiting = new Map();
  let buffer = '', next = 1;
  child.stdout.on('data', chunk => {
    buffer += chunk;
    for (let i; (i = buffer.indexOf('\n')) >= 0;) {
      const message = JSON.parse(buffer.slice(0, i)); buffer = buffer.slice(i + 1);
      waiting.get(message.id)?.(message); waiting.delete(message.id);
    }
  });
  const call = (method, params) => new Promise(resolve => {
    const id = next++; waiting.set(id, resolve);
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
  return { child, call };
}

test('MCP server lists tools and forwards calls to the local Agent as same-origin requests', async t => {
  const agent = await fakeAgent();
  const client = mcp(agent.url);
  t.after(() => { client.child.kill(); agent.server.close(); });

  const init = await client.call('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } });
  assert.equal(init.result.serverInfo.name, 'phone-commander');
  const names = (await client.call('tools/list')).result.tools.map(tool => tool.name);
  assert.deepEqual(names, ['list_devices', 'screenshot', 'tap', 'swipe', 'type_text', 'press_key', 'plan_goal', 'execute_plan', 'stop_all', 'iphone_status']);

  const listed = JSON.parse((await client.call('tools/call', { name: 'list_devices', arguments: {} })).result.content[0].text);
  assert.equal(listed.devices[0].id, 'android_1');

  await client.call('tools/call', { name: 'tap', arguments: { serial: 'R58MA78W6QK', x: 0.5, y: 0.25 } });
  const tap = agent.calls.find(c => c.url.endsWith('/control'));
  assert.deepEqual(tap.body, { action: 'tap', xPct: 0.5, yPct: 0.25 });
  assert.equal(tap.origin, agent.url, 'mutations carry the Agent origin so its local-only guard accepts them');

  const plan = JSON.parse((await client.call('tools/call', { name: 'plan_goal', arguments: { goal: 'Mở Cài đặt', device_ids: ['android_1'] } })).result.content[0].text);
  assert.deepEqual(plan.planning, { devices: 1, groups: 1, llmCalls: 1 });

  const refused = await client.call('tools/call', { name: 'stop_all', arguments: {} });
  assert.equal(refused.result.isError, true, 'Agent errors come back as readable tool errors');
  assert.match(refused.result.content[0].text, /đang chạy/);

  const iphone = await client.call('tools/call', { name: 'iphone_status', arguments: {} });
  assert.deepEqual(iphone.result, { content: [{ type: 'text', text: 'WDA ready' }], isError: false }, 'iPhone tools pass through the Agent unchanged');
  assert.deepEqual(agent.calls.at(-1).body, { tool: 'iphone_status', arguments: {} });

  const unknown = await client.call('tools/call', { name: 'format_phone', arguments: {} });
  assert.equal(unknown.error.code, -32602);
});

test('MCP server refuses an Agent address that is not on this computer', async () => {
  const child = spawn(process.execPath, [fileURLToPath(new URL('../scripts/mcp-server.mjs', import.meta.url))],
    { env: { ...process.env, PHONE_COMMANDER_URL: 'https://example.com' }, stdio: ['pipe', 'pipe', 'pipe'] });
  const code = await new Promise(resolve => child.on('exit', resolve));
  assert.notEqual(code, 0);
});
