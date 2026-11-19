import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createVoiceController, escapeAdbText } from '../../lib/voice-controller/index.ts';

const LATENCY = 100;
async function setup(opts: { stepTimeoutMs?: number } = {}) {
  const vc = createVoiceController({ mock: true, latencyMs: LATENCY, ...opts });
  await vc.deviceManager.scan();
  return { ...vc, runner: vc.mocks!.runner, http: vc.mocks!.http };
}
const A = (n: number) => `MOCKANDROID00${n}`;
const cmds = (r: { results: { device_id: string; executed_commands: string[] }[] }, id: string) => r.results.find(x => x.device_id === id)!.executed_commands;

test('E2E: "mở tíc tóc trên cả dàn" -> exact ADB + WDA requests on all 6 devices', async () => {
  const s = await setup();
  const report = await s.executor.execute(await s.parser.parse('mở tíc tóc trên cả dàn'));
  assert.equal(report.status, 'COMPLETED'); assert.equal(report.results.length, 6);
  for (const r of report.results) assert.equal(r.status, 'SUCCESS', `${r.device_id}: ${r.error}`);
  for (const n of [1, 2, 3]) {
    assert.deepEqual(cmds(report, `android_${n}`), [`adb -s ${A(n)} shell monkey -p com.zhiliaoapp.musically -c android.intent.category.LAUNCHER 1`]);
    assert.deepEqual(cmds(report, `ios_${n}`), [
      `POST http://localhost:810${n}/session {"capabilities":{}}`,
      `POST http://localhost:810${n}/session/mock-810${n}/wda/apps/launch {"bundleId":"com.zhiliaoapp.musically"}`,
    ]);
  }
  console.log(report.results.map(r => `  ${r.device_id.padEnd(9)} ${r.status} ${String(r.latency_ms).padStart(4)}ms  ${r.executed_commands.join('  |  ')}`).join('\n'));
});

test('E2E: tap by label / type text / swipe translate to the right commands', async () => {
  const s = await setup();
  const report = await s.executor.execute(await s.parser.parse('android 1 và ios 2 bấm đăng nhập rồi gõ admin rồi enter rồi lướt lên'));
  assert.deepEqual(report.results.map(r => [r.device_id, r.status]), [['android_1', 'SUCCESS'], ['ios_2', 'SUCCESS']]);
  assert.deepEqual(cmds(report, 'android_1'), [
    `adb -s ${A(1)} shell uiautomator dump /sdcard/window_dump.xml`,
    `adb -s ${A(1)} shell cat /sdcard/window_dump.xml`,
    `adb -s ${A(1)} shell input tap 540 1080`,            // center of bounds [100,1000][980,1160]
    `adb -s ${A(1)} shell input text 'admin'`,
    `adb -s ${A(1)} shell input keyevent KEYCODE_ENTER`,
    `adb -s ${A(1)} shell wm size`,
    `adb -s ${A(1)} shell input swipe 540 1680 540 720 300`, // 1080x2400, finger moves up
  ]);
  const ios = cmds(report, 'ios_2').map(c => c.replace('http://localhost:8102', ''));
  assert.deepEqual(ios, [
    'POST /session {"capabilities":{}}',
    'POST /session/mock-8102/element {"using":"-ios predicate string","value":"label CONTAINS[c] \\"đăng nhập\\" OR name CONTAINS[c] \\"đăng nhập\\""}',
    'POST /session/mock-8102/element/el-1/click',
    'POST /session/mock-8102/wda/keys {"value":["a","d","m","i","n","\\n"]}',
    'GET /session/mock-8102/window/size',
    'POST /session/mock-8102/wda/dragfromtoforduration {"fromX":195,"fromY":591,"toX":195,"toY":253,"duration":0.3}',
  ]);
});

test('E2E: percent taps and system navigation per platform', async () => {
  const s = await setup();
  const r1 = await s.executor.execute(await s.parser.parse('android 1 ios 1 bấm vào giữa màn hình rồi về màn hình chính'));
  assert.deepEqual(cmds(r1, 'android_1').slice(-2), [`adb -s ${A(1)} shell input tap 540 1200`, `adb -s ${A(1)} shell input keyevent KEYCODE_HOME`]);
  assert.ok(cmds(r1, 'ios_1').includes('POST http://localhost:8101/session/mock-8101/wda/tap/0 {"x":195,"y":422}'));
  assert.ok(cmds(r1, 'ios_1').includes('POST http://localhost:8101/wda/homescreen'));
  const r2 = await s.executor.execute(await s.parser.parse('khóa màn hình ios 1 android 1'));
  assert.ok(cmds(r2, 'android_1')[0].endsWith('input keyevent KEYCODE_POWER')); assert.equal(cmds(r2, 'ios_1')[0], 'POST http://localhost:8101/wda/lock');
});

test('adb text escaping', () => {
  assert.equal(escapeAdbText('a b%c'), 'a%sb%25c');
  assert.equal(escapeAdbText(`it's`), `it'\\''s`);
  assert.throws(() => escapeAdbText('xin chào'), /Non-ASCII/);
});

test('PARALLEL: 6 devices run concurrently, not one after another', async () => {
  const s = await setup();
  const intent = await s.parser.parse('mở tíc tóc rồi lướt lên'); // android: 1 + 2 calls ; ios: 1+1 (session, launch) ...
  const t0 = performance.now();
  const report = await s.executor.execute(intent);
  const wall = performance.now() - t0;
  const perDevice = report.results.map(r => r.latency_ms);
  const sumOfDevices = perDevice.reduce((a, b) => a + b, 0), slowest = Math.max(...perDevice);
  console.log(`  wall=${wall.toFixed(0)}ms  slowest device=${slowest}ms  sum of devices=${sumOfDevices}ms`);
  assert.ok(report.results.every(r => r.status === 'SUCCESS'));
  assert.ok(wall < slowest * 1.5, 'wall time should be about the slowest device');
  assert.ok(wall < sumOfDevices / 3, `wall ${wall}ms should be far below the sequential total ${sumOfDevices}ms`);
  // every device's first command starts within a few ms of each other
  const firsts = [...s.runner.calls, ...s.http.calls].reduce((m, c) => m.set(c.target, Math.min(m.get(c.target) ?? Infinity, c.start)), new Map<string, number>());
  assert.equal(firsts.size, 6);
  assert.ok(Math.max(...firsts.values()) - Math.min(...firsts.values()) < LATENCY / 2, 'all devices must start together');

  // contrast: SEQUENTIAL takes roughly the sum
  const fresh = await setup(); // drivers cache screen size / WDA session, so compare on a fresh controller
  const t1 = performance.now();
  await fresh.executor.execute({ ...intent, execution_mode: 'SEQUENTIAL' });
  assert.ok(performance.now() - t1 > sumOfDevices * 0.8, 'sequential mode should be about the sum');
});

test('FAULT TOLERANCE: android_2 times out mid-way, the other 5 finish 100%', async () => {
  const s = await setup({ stepTimeoutMs: 400 });
  s.runner.failDevice(A(2), 'timeout', 1); // first command OK, then the link hangs
  const report = await s.executor.execute(await s.parser.parse('mở tíc tóc rồi lướt lên rồi quay lại'));
  const bad = report.results.find(r => r.device_id === 'android_2')!;
  assert.equal(bad.status, 'FAILED'); assert.match(bad.error!, /timed out/i);
  assert.equal(bad.executed_commands.length, 2, 'android_2 got the first command, then hung on the second');
  const others = report.results.filter(r => r.device_id !== 'android_2');
  assert.equal(others.length, 5); assert.ok(others.every(r => r.status === 'SUCCESS'), JSON.stringify(others.filter(r => r.error)));
  assert.equal(report.status, 'COMPLETED');
  assert.ok(report.total_ms < 1500, 'a hung phone must not stall the others beyond its own timeout');
});

test('FAULT TOLERANCE: USB disconnect / WDA failure / one unauthorized phone', async () => {
  const s = await setup();
  s.runner.failDevice(A(1), 'disconnect'); s.http.failPort(8103, 'error');
  const report = await s.executor.execute(await s.parser.parse('về màn hình chính'));
  const by = Object.fromEntries(report.results.map(r => [r.device_id, r]));
  assert.match(by.android_1.error!, /offline/); assert.match(by.ios_3.error!, /simulated/);
  for (const id of ['android_2', 'android_3', 'ios_1', 'ios_2']) assert.equal(by[id].status, 'SUCCESS', id);

  const devs = s.deviceManager.list(); devs.find(d => d.id === 'android_3')!.state = 'unauthorized';
  const r2 = await s.executor.execute(await s.parser.parse('android 3 quay lại'));
  assert.equal(r2.results[0].status, 'FAILED'); assert.match(r2.results[0].error!, /unauthorized/); assert.equal(r2.results[0].executed_commands.length, 0);
});

test('SAFETY: dangerous command is blocked until confirmed; missing ids are reported', async () => {
  const s = await setup();
  const intent = await s.parser.parse('xóa hết dữ liệu facebook trên android');
  const blocked = await s.executor.execute(intent);
  assert.equal(blocked.status, 'NEEDS_CONFIRMATION'); assert.equal(s.runner.calls.length, 0, 'nothing may be sent before confirmation');
  const ok = await s.executor.execute(intent, { confirmed: true });
  assert.equal(ok.results.length, 3);
  assert.ok(ok.results.every(r => r.executed_commands[0].endsWith('shell pm clear com.facebook.katana')));

  const r = await s.executor.execute(await s.parser.parse('iphone 1 và 7 quay lại'));
  assert.deepEqual(r.results.map(x => [x.device_id, x.status, x.error]), [['ios_1', 'SUCCESS', undefined], ['ios_7', 'FAILED', 'DEVICE_NOT_FOUND']]);
});

test('iOS has no "clear app data": that device reports FAILED, Android succeeds', async () => {
  const s = await setup();
  const r = await s.executor.execute(await s.parser.parse('android 1 và ios 1 xóa dữ liệu zalo'), { confirmed: true });
  assert.deepEqual(r.results.map(x => [x.device_id, x.status]), [['android_1', 'SUCCESS'], ['ios_1', 'FAILED']]);
  assert.match(r.results[1].error!, /Not supported on iOS/);
});

test('STOP_ALL aborts in-flight work on every device', async () => {
  const s = await setup({ stepTimeoutMs: 5000 });
  s.runner.failDevice(A(1), 'timeout', 0); // android_1 hangs until aborted
  const running = s.executor.execute(await s.parser.parse('android 1 ios 1 về màn hình chính'));
  await new Promise(r => setTimeout(r, 30));
  const stop = await s.executor.execute(await s.parser.parse('dừng lại'));
  assert.equal(stop.status, 'STOPPED');
  const report = await running;
  assert.equal(report.status, 'STOPPED');
  assert.ok(report.total_ms < 1000, 'abort must not wait for the 5s timeout');
});
