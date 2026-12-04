import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CrossPlatformExecutor, createVoiceController, IosDriver } from '../../lib/voice-controller/index.ts';
import { foregroundAndroid, readScreenTree, runVerifiedStep } from '../../lib/voice-controller/step-verification.ts';
import type { Device, DriverContext, PlatformDriver } from '../../lib/voice-controller/types.ts';
import { parseWirelessSuggestions } from '../../lib/android/wireless-discovery.ts';

test('verification isolates an unchanged screen and never sends its next action', async () => {
  const controller = createVoiceController({ mock: true });
  await controller.deviceManager.scan();
  const app = new Map<string, string>();
  const swiped = new Set<string>();
  const driver: PlatformDriver = {
    async observe(device, kind) {
      if (kind === 'app') return { app: app.get(device.id) };
      return { screen: swiped.has(device.id) ? 'scrolled' : 'initial' };
    },
    async run(device, action) {
      if (action.action_type === 'OPEN_APP') {
        app.set(device.id, 'com.zhiliaoapp.musically');
      } else if (action.action_type === 'SWIPE' && device.platform === 'IOS') {
        swiped.add(device.id);
      } else {
        throw new Error('Unexpected action');
      }
    },
  };
  const executor = new CrossPlatformExecutor(controller.deviceManager, { drivers: { ANDROID: driver, IOS: driver } });
  const intent = await controller.parser.parse('android 1 và ios 1 mở TikTok rồi lướt lên');
  // A third step succeeds without redispatch on iOS; Android must not reach it.
  intent.actions.push({ ...intent.actions[0], step: 3 });
  const steps: string[] = [];
  const report = await executor.execute(intent, { verifySteps: true, onVerification: (id, step) => steps.push(`${id}:${step.step}`) });
  const android = report.results.find(device => device.device_id === 'android_1');
  const ios = report.results.find(device => device.device_id === 'ios_1');
  assert.deepEqual(android?.step_verifications?.map(step => step.status), ['VERIFIED', 'UNVERIFIED']);
  assert.equal(android?.status, 'FAILED');
  assert.equal(ios?.status, 'SUCCESS');
  assert.equal(steps.includes('android_1:3'), false);
});

test('mismatched text is sent once and prevents Enter', async () => {
  const actions: string[] = [];
  const ctx: DriverContext = { signal: AbortSignal.timeout(4000), timeoutMs: 4000, log: () => {} };
  const driver: PlatformDriver = {
    async observe() { return { screen: 'field', focusedField: 'id', focusedText: actions.length ? 'Pho' : '' }; },
    async run(_device, action) { if (action.action_type === 'INPUT_TEXT') actions.push(action.params.press_enter ? 'Enter' : 'Text'); },
  };
  const device: Device = { id: 'android_1', name: 'Android', serial: 'test', platform: 'ANDROID', state: 'device' };
  await assert.rejects(runVerifiedStep(driver, device, { step: 1, action_type: 'INPUT_TEXT', params: { text: 'Phở', press_enter: true } }, ctx), /đúng nội dung/);
  assert.deepEqual(actions, ['Text']);
});

test('focused app takes priority and editable values stay out of model labels', () => {
  const hierarchy = (value: string) => `<node class="android.widget.EditText" text="${value}" focused="true" clickable="true" resource-id="query" bounds="[0,0][80,50]"/><node class="android.widget.Button" text="Tìm" clickable="true" bounds="[80,0][100,50]"/>`;
  const before = readScreenTree(hierarchy('draft'), 'ANDROID');
  const after = readScreenTree(hierarchy('private text'), 'ANDROID');
  assert.deepEqual(after.labels, ['Tìm']);
  assert.equal(after.focusedText, 'private text');
  assert.equal(after.screen, before.screen);
  assert.equal(foregroundAndroid('mFocusedApp=com.example.other/.Main\nmCurrentFocus=com.example.visible/.Main'), 'com.example.visible');
});

test('iPhone Home checks both SpringBoard and lock state through WDA', async () => {
  const requests: string[] = [];
  let locked = true;
  const driver = new IosDriver({
    async request(method, url) {
      const path = new URL(url).pathname;
      requests.push(`${method} ${path}`);
      if (path === '/wda/homescreen') locked = false;
      const value = path === '/wda/locked' ? locked : { bundleId: 'com.apple.springboard' };
      return { status: 200, json: { value } };
    },
  });
  const device: Device = { id: 'ios_1', name: 'iPhone', serial: 'test', platform: 'IOS', state: 'ready', wdaPort: 8191 };
  const ctx: DriverContext = { signal: AbortSignal.timeout(4000), timeoutMs: 4000, log: () => {} };
  await runVerifiedStep(driver, device, { step: 1, action_type: 'SYSTEM_NAV', params: { nav: 'HOME' } }, ctx);
  assert.deepEqual(requests, ['GET /wda/activeAppInfo', 'GET /wda/locked', 'POST /wda/homescreen', 'GET /wda/activeAppInfo', 'GET /wda/locked']);
});

test('LAN suggestions distinguish pairing from connection and skip foreign or malformed addresses', () => {
  const output = [
    'adb-A _adb-tls-connect._tcp 192.168.1.23:37123',
    'adb-A _adb-tls-pairing._tcp. 192.168.1.23:45123',
    'adb-A _adb-tls-pairing._tcp. 192.168.1.23:45123',
    'adb-B _adb-tls-connect._tcp 192.168.2.23:37123',
    'adb-C _adb-tls-connect._tcp 192.168.1.24:71',
    'adb-D _adb._tcp 192.168.1.24:5555',
  ].join('\n');
  assert.deepEqual(parseWirelessSuggestions(output, ['192.168.1.0/24']).map(row => [row.kind, row.ip, row.port]), [
    ['connect', '192.168.1.23', 37123], ['pair', '192.168.1.23', 45123],
  ]);
});
