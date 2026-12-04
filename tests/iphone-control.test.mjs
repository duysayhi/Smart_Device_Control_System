import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { IphoneControlClient, iphoneControlCommand } from '../lib/ios/iphone-control.ts';

const fake = fileURLToPath(new URL('./fixtures/fake-iphone-control.mjs', import.meta.url));

test('runs iphone-control inside WSL on Windows and directly elsewhere', () => {
  assert.deepEqual(iphoneControlCommand({}, 'win32'), { command: 'wsl.exe', args: ['-d', 'Ubuntu', '--', 'iphone-control', 'mcp'] });
  assert.deepEqual(iphoneControlCommand({ IPHONE_CONTROL_WSL_DISTRO: 'Ubuntu-24.04' }, 'win32').args[1], 'Ubuntu-24.04');
  assert.deepEqual(iphoneControlCommand({}, 'linux'), { command: 'iphone-control', args: ['mcp'] });
  assert.throws(() => iphoneControlCommand({ IPHONE_CONTROL_WSL_DISTRO: 'Ubuntu; rm -rf /' }, 'win32'));
});

test('lists only iphone_* tools and forwards calls to iphone-control', async t => {
  const client = new IphoneControlClient(process.execPath, [fake]);
  t.after(() => client.stop());
  assert.deepEqual((await client.listTools()).map(tool => tool.name), ['iphone_status', 'iphone_tap']);
  assert.deepEqual(await client.callTool('iphone_tap', { x: 10, y: 20 }), { content: [{ type: 'text', text: 'tapped 10,20' }], isError: false });
  await assert.rejects(client.callTool('not_an_iphone_tool', {}), /không có công cụ/);
});

test('a missing iphone-control is reported as a readable error, and the client can retry', async () => {
  const client = new IphoneControlClient('iphone-control-that-does-not-exist', ['mcp']);
  await assert.rejects(client.listTools(), /Không chạy được iphone-control|đã dừng/);
  await assert.rejects(client.listTools(), /Không chạy được iphone-control|đã dừng/);
});
