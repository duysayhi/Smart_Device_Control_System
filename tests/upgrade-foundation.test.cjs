/* eslint-disable @typescript-eslint/no-require-imports */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
require.extensions['.ts'] = (module, file) => {
  const original = module.require.bind(module); module.require = id => original(id.startsWith('@/') ? path.resolve(__dirname, '..', id.slice(2)) : id);
  module._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true }, fileName: file }).outputText, file);
};
const { WirelessRequest, wirelessOperation, isPrivateIpv4 } = require('../lib/android/wireless.ts');
const { resolveLiveDeviceSelection } = require('../lib/android/device-selection.ts');
const { simpleLocalPlan, reasoningFetch, cloudSchema, restoreOptionals } = require('../lib/ai/provider.ts');
const { qualityReport } = require('../lib/quality/control-quality.ts');
const { z } = require('zod');
function settings(t, values) {
  const before = Object.fromEntries(Object.keys(values).map(key => [key, process.env[key]]));
  for (const [key, value] of Object.entries(values)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
  t.after(() => { for (const [key, value] of Object.entries(before)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; } });
}
test('Wi-Fi input rejects public addresses, hostnames, shell arguments and invalid ports before ADB', async () => {
  for (const host of ['127.0.0.1', '8.8.8.8', '192.168.1.2;whoami', 'router.local', '192.168.001.1']) assert.equal(isPrivateIpv4(host), false);
  for (const host of ['10.0.0.4', '172.16.4.3', '192.168.1.9']) assert.equal(isPrivateIpv4(host), true);
  assert.equal(WirelessRequest.safeParse({ operation: 'connect', host: '192.168.1.2', port: 65536 }).success, false);
  let called = false;
  await assert.rejects(wirelessOperation({ operation: 'connect', host: '8.8.8.8', port: 5555 }, async () => { called = true; }));
  assert.equal(called, false);
});
test('pair uses explicit argument array, and failed exit-0 adb connect is never a success', async () => {
  let args;
  const paired = await wirelessOperation({ operation: 'pair', host: '192.168.1.2', port: 37001, code: '123456' }, async command => { args = command; return { stdout: 'Successfully paired to 192.168.1.2:37001', stderr: '' }; });
  assert.deepEqual(args, ['pair', '192.168.1.2:37001', '123456']); assert.equal(paired.success, true);
  assert.equal(JSON.stringify(paired).includes('123456'), false);
  await assert.rejects(wirelessOperation({ operation: 'connect', host: '192.168.1.2', port: 37002 }, async () => ({ stdout: 'failed to connect to 192.168.1.2', stderr: '' })), /chưa xác nhận/);
  await assert.rejects(wirelessOperation({ operation: 'pair', host: '192.168.1.2', port: 37001, code: '123456' }, async () => { throw Error('command pair 123456'); }), error => !error.message.includes('123456'));
});
test('authorized Wi-Fi selection is preserved while unauthorized/offline devices remain unselectable', () => {
  const result = resolveLiveDeviceSelection([
    { serial: '192.168.1.2:37002', connectionType: 'Wi-Fi', status: 'device', model: 'Phone' },
    { serial: '192.168.1.3:37002', connectionType: 'Wi-Fi', status: 'unauthorized', model: 'Other' },
  ], '192.168.1.2:37002', ['192.168.1.2:37002', '192.168.1.3:37002']);
  assert.deepEqual(result.selectedDeviceIds, ['192.168.1.2:37002']); assert.equal(result.selectedAndroidSerial, '192.168.1.2:37002');
});
test('hybrid local rules only accept complete unambiguous allowlisted commands', () => {
  assert.deepEqual(simpleLocalPlan('Mở YouTube'), { intent: 'open_app', isSensitive: false, actions: [{ type: 'OPEN_APP', app: 'youtube' }] });
  assert.equal(simpleLocalPlan('Mở YouTube rồi tìm podcast').actions.find(a => a.type === 'INPUT_TEXT').text, 'podcast');
  assert.equal(simpleLocalPlan('Mở YouTube rồi tìm podcast rồi thích video'), undefined);
  assert.equal(simpleLocalPlan('Mở ngân hàng chuyển 100 triệu'), undefined);
  assert.equal(simpleLocalPlan('Đóng Chrome').actions[0].type, 'CLOSE_APP');
});
test('missing cloud key fails visibly without sending data or silently falling back', async t => {
  settings(t, { AI_PROVIDER: 'hybrid', OPENAI_API_KEY: undefined });
  let calls = 0;
  const response = await reasoningFetch({ model: 'local', stream: false, format: {}, messages: [] }, undefined, async () => { calls++; });
  assert.equal(response.status, 503); assert.equal(calls, 0);
});

test('free local command route bypasses inference but validates backend and preserves multi-step requests', async t => {
  settings(t, { AI_PROVIDER: 'local', ANDROID_EXECUTOR_BACKEND: 'appium' });
  const { POST } = require('../app/api/commands/interpret/route.ts');
  const request = prompt => new Request('http://localhost:3002/api/commands/interpret', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt }) });
  for (const [prompt, expected] of [['  Mở   YouTube! ', { type: 'OPEN_APP', app: 'youtube' }], ['Quay lại', { type: 'PRESS_KEY', key: 'BACK' }], ['Tăng âm lượng', { type: 'PRESS_KEY', key: 'VOLUME_UP' }], ['Vuốt xuống', { type: 'SWIPE', direction: 'down' }]]) {
    const response = await POST(request(prompt)); assert.equal(response.status, 200);
    const result = await response.json(); assert.equal(result.provider, 'local-rules'); assert.deepEqual(result.actionPlan.actions, [expected]);
  }
  assert.equal(simpleLocalPlan('Quay lại rồi mở YouTube'), undefined);
  assert.equal(simpleLocalPlan('Vuốt xuống rồi thích video'), undefined);
  process.env.ANDROID_EXECUTOR_BACKEND = 'invalid';
  assert.equal((await POST(request('Mở YouTube'))).status, 500);
});
test('cloud adapter wraps union output, uses strict schema, restores optionals and does not store responses', async t => {
  settings(t, { AI_PROVIDER: 'hybrid', OPENAI_API_KEY: 'test-only-key', OPENAI_REASONING_MODEL: 'test-model' });
  const schema = z.discriminatedUnion('type', [z.object({ type: z.literal('WAIT'), reason: z.string().optional() }).strict(), z.object({ type: z.literal('DONE') }).strict()]);
  const response = await reasoningFetch({ model: 'local', stream: false, format: z.toJSONSchema(schema), messages: [{ role: 'user', content: 'example' }] }, undefined, async (url, init) => {
    assert.equal(url, 'https://api.openai.com/v1/responses');
    const body = JSON.parse(init.body); assert.equal(body.store, false); assert.equal(body.model, 'test-model'); assert.equal(body.text.format.strict, true);
    const branches = body.text.format.schema.properties.result.anyOf;
    assert.deepEqual(branches[0].required, ['type', 'reason']);
    return Response.json({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: '{"result":{"type":"WAIT","reason":null}}' }] }] });
  });
  const data = await response.json(); assert.deepEqual(schema.parse(JSON.parse(data.message.content)), { type: 'WAIT' });
});
test('schema optional cleanup preserves required null fields and follows definitions', () => {
  const schema = { type: 'object', properties: { value: { type: 'null' }, optional: { type: 'string' }, nested: { $ref: '#/$defs/child' } }, required: ['value', 'nested'], $defs: { child: { type: 'object', properties: { extra: { type: 'string' } } } } };
  assert.deepEqual(restoreOptionals({ value: null, optional: null, nested: { extra: null } }, schema), { value: null, nested: {} });
  assert.equal(cloudSchema(schema).additionalProperties, false);
});

test('queued inference forwards cancellation to the worker request', async t => {
  const os = require('node:os');
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'cancel-inference-'));
  settings(t, { TEMP: temporary, TMP: temporary });
  const { runtimeDirectory } = require('../lib/android/agent/runtime-storage.ts');
  const directory = runtimeDirectory(); fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(directory, 'address.json'), JSON.stringify({ protocol: 1, port: 12345, token: 'a'.repeat(64), pid: 123 }));
  const original = global.fetch;
  t.after(() => { global.fetch = original; fs.rmSync(temporary, { recursive: true, force: true }); });
  let inferenceCalls = 0;
  global.fetch = async (url, init) => {
    if (String(url).endsWith('/health')) return Response.json({ pid: 123 });
    inferenceCalls++; assert.equal(init.signal.aborted, true); init.signal.throwIfAborted();
  };
  const { queuedOllamaFetch } = require('../lib/android/agent/worker-client.ts');
  await assert.rejects(queuedOllamaFetch('unused', { body: '{}', signal: AbortSignal.abort() }), error => error.name === 'AbortError');
  assert.equal(inferenceCalls, 1);
});
test('local provider never sends a key to Ollama; cloud refusal cannot become a plan', async t => {
  settings(t, { AI_PROVIDER: 'local', OPENAI_API_KEY: 'test-only-key' });
  await reasoningFetch({ model: 'local', stream: false, format: {}, messages: [] }, undefined, async (url, init) => { assert.equal(new URL(url).pathname, '/api/chat'); assert.equal(init.headers.Authorization, undefined); return Response.json({ message: { content: '{}' } }); });
  process.env.AI_PROVIDER = 'openai';
  const refused = await reasoningFetch({ model: 'local', stream: false, format: {}, messages: [] }, undefined, async () => Response.json({ output: [{ type: 'message', content: [{ type: 'refusal' }] }] }));
  assert.equal(refused.status, 422);
});
test('cloud HTTP errors never echo upstream diagnostics or credentials', async t => {
  settings(t, { AI_PROVIDER: 'openai', OPENAI_API_KEY: 'test-only-key' });
  const result = await reasoningFetch({ model: 'local', stream: false, format: {}, messages: [] }, undefined,
    async () => new Response('upstream diagnostic test-only-key', { status: 401 }));
  assert.equal(result.status, 401);
  assert.equal((await result.text()).includes('test-only-key'), false);
});
test('voice recording is transcribed for review only, using server credentials and Vietnamese context', async t => {
  // Isolate from this machine's own Gemini key (.env.local / data/llm-provider-config.json) so the OpenAI path is exercised.
  const isolated = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'voice-openai-')), cwd = process.cwd();
  settings(t, { OPENAI_API_KEY: 'test-only-key', OPENAI_TRANSCRIBE_MODEL: 'gpt-transcribe', GEMINI_API_KEY: undefined, GOOGLE_API_KEY: undefined, LLM_CONFIG_DIR: isolated });
  process.chdir(isolated); t.after(() => { process.chdir(cwd); fs.rmSync(isolated, { recursive: true, force: true }); });
  const original = global.fetch; t.after(() => { global.fetch = original; });
  let calls = 0;
  global.fetch = async (url, init) => {
    calls++; assert.equal(url, 'https://api.openai.com/v1/audio/transcriptions');
    assert.equal(init.body.get('language'), 'vi');
    assert.equal(init.headers.Authorization, 'Bearer test-only-key');
    return Response.json({ text: 'Mở YouTube' });
  };
  const form = new FormData(); form.set('audio', new File(['simulated audio'], 'command.wav', { type: 'audio/wav' }));
  const route = require('../app/api/voice/transcribe/route.ts');
  const response = await route.POST(new Request('http://localhost:3002/api/voice/transcribe', { method: 'POST', body: form }));
  assert.equal(response.status, 200); assert.equal(calls, 1);
  assert.deepEqual(await response.json(), { text: 'Mở YouTube', model: 'gpt-transcribe', requiresReview: true });
});
test('voice and remote-control mutations reject cross-origin requests without opening tools or a microphone', async () => {
  const voice = require('../app/api/voice/transcribe/route.ts'), remote = require('../app/api/devices/[serial]/remote/route.ts');
  const request = () => new Request('http://localhost:3002/api/test', { method: 'POST', headers: { Origin: 'https://attacker.example' } });
  assert.equal((await voice.POST(request())).status, 403);
  assert.equal((await remote.POST(request(), { params: Promise.resolve({ serial: 'SIM' }) })).status, 403);
});
test('wireless mutations reject a cross-origin browser before reaching ADB', async () => {
  const route = require('../app/api/devices/wireless/route.ts');
  const result = await route.POST(new Request('http://localhost:3000/api/devices/wireless', { method: 'POST', headers: { Origin: 'https://attacker.example' } }));
  assert.equal(result.status, 403);
});
test('quality gate cannot claim 95% from empty evidence, simulations, duplicates or assisted outcomes', () => {
  assert.equal(qualityReport([])[0].status, 'NO_EVIDENCE');
  const row = { caseId: '1', platform: 'android', device: 'simulated', osVersion: 'test', provenance: 'simulation', audioEvidenceId: 'audio', resultEvidenceId: 'result', transcriptCorrect: true, planCorrect: true, outcomeVerified: true, manualAssistance: false, latencyMs: 10 };
  assert.equal(qualityReport([row])[0].status, 'SIMULATION_ONLY');
  assert.throws(() => qualityReport([row, row]), /Duplicate/);
  assert.equal(qualityReport([{ ...row, provenance: 'device-run', manualAssistance: true }])[0].successes, 0);
  const sample = Array.from({ length: 200 }, (_, i) => ({ ...row, caseId: String(i), provenance: 'device-run' }));
  assert.equal(qualityReport(sample)[0].status, 'PASS');
  assert.equal(qualityReport(sample)[1].status, 'NO_EVIDENCE');
});
