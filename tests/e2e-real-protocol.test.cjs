'use strict';
// End-to-end over REAL boundaries (no mock branch in the application code):
//   voice text -> real Ollama (phone-commander-voice) -> JSON
//   -> DeviceManager scans with the real adb.exe (talking the ADB smart-socket protocol to a fake server on :5038)
//      and finds WebDriverAgent on real HTTP ports 8101/8102
//   -> CrossPlatformExecutor fires commands in parallel through adb.exe / fetch()
//   -> fake ADB + fake WDA servers record every byte they receive and answer like the real thing.
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { FakeAdbServer } = require('./helpers/fake-adb-server.cjs');
const { FakeWdaServer } = require('./helpers/fake-wda-server.cjs');

const ADB_PORT = 5038, WDA1 = 8101, WDA2 = 8102;
const HOUR = 60 * 60 * 1000;
let lib, adb, wda1, wda2, adbPath;

before(async () => {
  lib = await import('../lib/voice-controller/index.ts');
  adbPath = lib.resolveAdbPath();
  adb = new FakeAdbServer({ port: ADB_PORT, devices: [{ serial: 'FAKE-ANDROID-1', model: 'Pixel_8' }, { serial: 'FAKE-ANDROID-2', model: 'SM_S24' }] });
  wda1 = new FakeWdaServer({ port: WDA1 }); wda2 = new FakeWdaServer({ port: WDA2 });
  await Promise.all([adb.listen(), wda1.listen(), wda2.listen()]);
});
after(async () => { await Promise.all([adb?.close(), wda1?.close(), wda2?.close()]); });

function resetFakes(latencyMs = 0) {
  adb.requests = []; adb.shellCommands = {}; adb.counts = {}; adb.faults = {}; adb.latencyMs = latencyMs;
  for (const w of [wda1, wda2]) { w.requests = []; w.hang = false; w.failWith = null; w.latencyMs = latencyMs; }
}
beforeEach(() => resetFakes());

async function controller(o = {}) {
  const vc = lib.createRealVoiceController({ adbServerPort: ADB_PORT, wdaBasePort: WDA1, probeWdaPorts: 4, stepTimeoutMs: 5000, iosToolTimeoutMs: 4000, ...o });
  await vc.deviceManager.scan();
  return vc;
}
const swipeAndroid = serial => adb.commandsFor(serial);
const tag = (...a) => console.log('  ', ...a);

test('the adb binary is real and talks ADB protocol to the fake server', async () => {
  assert.match(adbPath, /adb(\.exe)?$/i); tag('adb binary:', adbPath);
  const run = (...args) => promisify(execFile)(adbPath, args, { env: { ...process.env, ANDROID_ADB_SERVER_PORT: String(ADB_PORT) }, windowsHide: true });
  const version = await run('version'); assert.match(version.stdout, /Android Debug Bridge version/);
  const devices = await run('devices', '-l');
  assert.match(devices.stdout, /FAKE-ANDROID-1\s+device .*model:Pixel_8/); assert.match(devices.stdout, /FAKE-ANDROID-2\s+device .*model:SM_S24/);
  const echo = await run('-s', 'FAKE-ANDROID-1', 'shell', 'wm size');
  assert.match(echo.stdout, /Physical size: 1080x2400/);
  assert.deepEqual(adb.commandsFor('FAKE-ANDROID-1'), ['wm size']);
});

test('DeviceManager discovers 2 Android via adb.exe and 2 iPhones via real WDA /status', async () => {
  const vc = await controller();
  const list = vc.deviceManager.list();
  tag(list.map(d => `${d.id}[${d.state}] ${d.name}${d.wdaPort ? ' :' + d.wdaPort : ''}`).join(' | '));
  tag('warnings:', vc.deviceManager.warnings.join('; ') || '(none)');
  assert.deepEqual(list.map(d => d.id), ['android_1', 'android_2', 'ios_1', 'ios_2']);
  assert.deepEqual(list.filter(d => d.platform === 'IOS').map(d => d.wdaPort), [WDA1, WDA2]);
  assert.deepEqual(list.filter(d => d.platform === 'ANDROID').map(d => d.serial), ['FAKE-ANDROID-1', 'FAKE-ANDROID-2']);
  assert.ok(wda1.find(/^GET \/status$/).length >= 1);
});

test('REAL OLLAMA: complex Vietnamese sentence -> JSON -> adb.exe + HTTP, byte-exact on every device', { timeout: 2 * HOUR }, async () => {
  const llm = new lib.OllamaClient({ timeoutMs: 20 * 60 * 1000 });
  assert.ok(await llm.isAvailable(), `Ollama model "${llm.model}" is not available — run: node scripts/create-voice-model.mts`);
  const vc = await controller();
  vc.parser = new lib.VoiceIntentParser({ llm, mode: 'llm' }); // strict: no silent fallback to the rule engine

  const sentence = 'mở tíc tóc trên cả dàn rồi lướt lên, riêng ai phôn 1 thì bấm đăng nhập và gõ xin chào việt nam';
  let t = performance.now();
  const intent = await vc.parser.parse(sentence);
  const llmMs = Math.round(performance.now() - t);
  tag(`Ollama (${llm.model}) answered in ${llmMs}ms`); tag(JSON.stringify(intent));
  assert.equal(vc.parser.lastSource, 'llm');

  assert.equal(intent.target_platform, 'ALL'); assert.equal(intent.need_confirmation, false);
  assert.deepEqual(intent.actions.map(a => a.action_type), ['OPEN_APP', 'SWIPE']);
  assert.equal(intent.actions[0].params.android_package, 'com.zhiliaoapp.musically');
  assert.equal(intent.actions[0].params.ios_bundle_id, 'com.zhiliaoapp.musically');
  assert.equal(intent.actions[1].params.direction, 'UP');
  assert.equal(intent.device_overrides.length, 1);
  assert.deepEqual(intent.device_overrides[0].target_ids, ['ios_1']);
  assert.deepEqual(intent.device_overrides[0].actions.map(a => a.action_type), ['TAP', 'INPUT_TEXT']);

  t = performance.now();
  const report = await vc.executor.execute(intent);
  const execMs = Math.round(performance.now() - t);
  tag(`parallel dispatch: wall=${execMs}ms; per device: ${report.results.map(r => `${r.device_id}=${r.latency_ms}ms`).join(' ')}`);
  for (const r of report.results) assert.equal(r.status, 'SUCCESS', `${r.device_id}: ${r.error}`);
  assert.equal(report.results.length, 4);

  // --- what the fake ADB server received, as raw shell strings from the real adb.exe ---
  for (const serial of ['FAKE-ANDROID-1', 'FAKE-ANDROID-2'])
    assert.deepEqual(adb.commandsFor(serial), [
      'monkey -p com.zhiliaoapp.musically -c android.intent.category.LAUNCHER 1',
      'wm size',
      'input swipe 540 1680 540 720 300',
    ], serial);

  // --- what the fake WDA servers received over real HTTP ---
  const sid1 = wda1.sessionId, sid2 = wda2.sessionId;
  const w1 = wda1.requests.filter(r => r.path !== '/status').map(r => `${r.method} ${r.path}`);
  assert.deepEqual(w1, [
    'POST /session', `POST /session/${sid1}/wda/apps/launch`, `GET /session/${sid1}/window/size`, `POST /session/${sid1}/wda/dragfromtoforduration`,
    `POST /session/${sid1}/element`, `POST /session/${sid1}/element/E1/click`, `POST /session/${sid1}/wda/keys`,
  ]);
  assert.deepEqual(wda1.find(/apps\/launch/)[0].body, { bundleId: 'com.zhiliaoapp.musically' });
  assert.deepEqual(wda1.find(/dragfromtoforduration/)[0].body, { fromX: 195, fromY: 591, toX: 195, toY: 253, duration: 0.3 });
  assert.match(wda1.find(/\/element$/)[0].body.value.toLowerCase(), /đăng nhập/);
  assert.equal(wda1.find(/wda\/keys/)[0].body.value.join('').toLowerCase(), 'xin chào việt nam');
  // ios_2 only got the common steps — the "riêng ai phôn 1" part must NOT reach it
  assert.deepEqual(wda2.requests.filter(r => r.path !== '/status').map(r => `${r.method} ${r.path}`), [
    'POST /session', `POST /session/${sid2}/wda/apps/launch`, `GET /session/${sid2}/window/size`, `POST /session/${sid2}/wda/dragfromtoforduration`,
  ]);
  // ...and android never saw the typed text
  assert.ok(![...adb.commandsFor('FAKE-ANDROID-1'), ...adb.commandsFor('FAKE-ANDROID-2')].some(c => /ADB_INPUT|input text/.test(c)));
});

test('Vietnamese text on Android goes through ADBKeyboard base64; ASCII still uses `input text`', async () => {
  const vc = await controller();
  const r = await vc.executor.execute(await vc.parser.parse('android 1 gõ xin chào việt nam rồi enter'));
  assert.equal(r.results[0].status, 'SUCCESS', r.results[0].error);
  const cmds = adb.commandsFor('FAKE-ANDROID-1');
  assert.equal(cmds[0], 'ime set com.android.adbkeyboard/.AdbIME');
  const m = /^am broadcast -a ADB_INPUT_B64 --es msg (\S+)$/.exec(cmds[1]);
  assert.ok(m, cmds[1]);
  assert.equal(Buffer.from(m[1], 'base64').toString('utf8'), 'xin chào việt nam');
  assert.equal(cmds[2], 'input keyevent KEYCODE_ENTER');

  resetFakes();
  const vc2 = await controller();
  await vc2.executor.execute(await vc2.parser.parse('android 2 gõ admin'));
  assert.deepEqual(adb.commandsFor('FAKE-ANDROID-2'), ["input text 'admin'"]);
});

test('PARALLEL over real sockets: 4 devices x 150ms/request finish in ~one device time', { timeout: 60000 }, async () => {
  resetFakes(150);
  const vc = await controller();
  const t = performance.now();
  const r = await vc.executor.execute(await vc.parser.parse('mở zalo rồi lướt lên'));
  const wall = performance.now() - t;
  const sum = r.results.reduce((a, x) => a + x.latency_ms, 0), slowest = Math.max(...r.results.map(x => x.latency_ms));
  tag(`wall=${wall.toFixed(0)}ms slowest=${slowest}ms sum=${sum}ms  (${r.results.map(x => `${x.device_id}:${x.latency_ms}`).join(' ')})`);
  assert.ok(r.results.every(x => x.status === 'SUCCESS'), JSON.stringify(r.results.filter(x => x.error)));
  assert.ok(wall < sum / 2, `wall ${wall} should be well below sequential ${sum}`);
  // the first request of every device arrives within a small window => truly concurrent
  const firsts = [
    ...['FAKE-ANDROID-1', 'FAKE-ANDROID-2'].map(s => adb.requests.find(q => q.serial === s && q.payload.startsWith('shell:')).at),
    ...[wda1, wda2].map(w => w.requests.find(q => q.method === 'POST' && q.path === '/session').at),
  ];
  // (adb.exe is a separate OS process whose cold start + 3 handshakes precede the shell request, hence the margin;
  //  sequential execution would put the 4th device >= 3 x 600ms behind the 1st)
  const skew = Math.max(...firsts) - Math.min(...firsts);
  tag(`first-request skew across 4 devices: ${skew}ms`);
  assert.ok(skew < 500, `start skew ${skew}ms`);
});

test('FAULT TOLERANCE on real sockets: android_2 hangs and ios_2 tunnel dies; android_1 + ios_1 still finish', { timeout: 60000 }, async () => {
  const vc = await controller({ stepTimeoutMs: 1500 });
  adb.faults['FAKE-ANDROID-2'] = { afterCalls: 1, kind: 'hang' };   // answers 1 command, then goes silent
  wda2.hang = true;                                                 // never answers HTTP
  const t = performance.now();
  const r = await vc.executor.execute(await vc.parser.parse('mở tiktok rồi lướt lên'));
  const wall = performance.now() - t;
  const by = Object.fromEntries(r.results.map(x => [x.device_id, x]));
  tag(`wall=${wall.toFixed(0)}ms`, Object.values(by).map(x => `${x.device_id}:${x.status}${x.error ? ' (' + x.error.slice(0, 50) + ')' : ''}`).join(' | '));
  assert.equal(by.android_1.status, 'SUCCESS'); assert.equal(by.ios_1.status, 'SUCCESS');
  assert.equal(by.android_2.status, 'FAILED'); assert.equal(by.ios_2.status, 'FAILED');
  assert.match(by.android_2.error, /timed out|aborted/i); assert.match(by.ios_2.error, /timed out/i);
  assert.ok(wall < 4000, 'dead phones must not hold the others up');
  assert.equal(adb.commandsFor('FAKE-ANDROID-1').length, 3);
});

test('dangerous command sends nothing to any server until confirmed', async () => {
  const vc = await controller();
  const intent = await vc.parser.parse('xóa hết dữ liệu facebook trên android');
  const before = adb.requests.length;
  const blocked = await vc.executor.execute(intent);
  assert.equal(blocked.status, 'NEEDS_CONFIRMATION'); assert.equal(adb.requests.length, before);
  const ok = await vc.executor.execute(intent, { confirmed: true });
  assert.ok(ok.results.every(r => r.status === 'SUCCESS'));
  assert.equal(adb.commandsFor('FAKE-ANDROID-1')[0], 'pm clear com.facebook.katana');
});
