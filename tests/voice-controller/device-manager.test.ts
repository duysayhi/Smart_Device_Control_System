import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DeviceManager, parseAdbDevices, parseIosDevices } from '../../lib/voice-controller/index.ts';
import type { CommandRunner } from '../../lib/voice-controller/index.ts';

const ADB_OUT = `List of devices attached
* daemon started successfully
R5CT1234ABC            device usb:1-1 product:o1sxxx model:SM_G991B device:o1s transport_id:1
emulator-5554          offline transport_id:2
0123456789ABCDEF       unauthorized usb:1-3 transport_id:3
`;
const UDID1 = '00008030-001C195A0A38802E', UDID2 = '00008110-000A1D2E3F4A401E';

function scripted(map: Record<string, string | null>): CommandRunner {
  return { run: async (cmd, args) => {
    const out = map[`${cmd} ${args.join(' ')}`];
    return out === undefined || out === null ? { code: -1, stdout: '', stderr: 'ENOENT' } : { code: 0, stdout: out, stderr: '' };
  } };
}

test('parseAdbDevices reads serial, state, model and ignores noise', () => {
  assert.deepEqual(parseAdbDevices(ADB_OUT), [
    { serial: 'R5CT1234ABC', state: 'device', name: 'SM G991B' },
    { serial: 'emulator-5554', state: 'offline', name: 'emulator-5554' },
    { serial: '0123456789ABCDEF', state: 'unauthorized', name: '0123456789ABCDEF' },
  ]);
});

test('parseIosDevices: idevice_id, tidevice and pymobiledevice3 formats', () => {
  assert.deepEqual(parseIosDevices(`${UDID1}\nERROR: no device\n`, 'idevice_id'), [{ udid: UDID1, name: UDID1 }]);
  assert.deepEqual(parseIosDevices(`${UDID2} Nam's iPhone  14.2\n`, 'tidevice'), [{ udid: UDID2, name: "Nam's" }]);
  assert.deepEqual(parseIosDevices(JSON.stringify([{ Identifier: UDID1, DeviceName: 'iPhone A' }]), 'pymobiledevice3'), [{ udid: UDID1, name: 'iPhone A' }]);
});

test('MOCK_MODE=true env creates 3 Android + 3 iOS devices', async () => {
  process.env.MOCK_MODE = 'true';
  try {
    const dm = new DeviceManager();
    assert.equal(dm.isMock, true);
    const list = await dm.scan();
    assert.deepEqual(list.map(d => d.id), ['android_1', 'android_2', 'android_3', 'ios_1', 'ios_2', 'ios_3']);
    assert.deepEqual(list.filter(d => d.platform === 'IOS').map(d => d.wdaPort), [8101, 8102, 8103]);
  } finally { delete process.env.MOCK_MODE; }
});

test('real scan: friendly ids, iOS ports, fallback across tools, stable ids on re-scan', async () => {
  const outputs: Record<string, string | null> = {
    'adb devices -l': ADB_OUT, 'pymobiledevice3 usbmux list': null, 'tidevice list': null, 'idevice_id -l': `${UDID1}\n${UDID2}\n`,
  };
  const dm = new DeviceManager({ mock: false, adbPath: 'adb', resolveTool: n => n, runner: { run: (c, a) => scripted(outputs).run(c, a) } });
  const list = await dm.scan();
  assert.deepEqual(list.map(d => `${d.id}:${d.state}`), ['android_1:device', 'android_2:offline', 'android_3:unauthorized', 'ios_1:ready', 'ios_2:ready']);
  assert.equal(list.find(d => d.id === 'ios_2')!.wdaPort, 8102);
  assert.ok(dm.warnings.some(w => w.includes('pymobiledevice3')));

  outputs['adb devices -l'] = 'List of devices attached\n0123456789ABCDEF device\n'; // first phone unplugged, third now authorized
  const again = await dm.scan();
  assert.equal(again.find(d => d.serial === '0123456789ABCDEF')!.id, 'android_3'); // keeps its number
});

test('real scan with no adb installed: no crash, a warning instead', async () => {
  const dm = new DeviceManager({ mock: false, adbPath: 'adb', resolveTool: n => n, runner: scripted({}) });
  assert.deepEqual(await dm.scan(), []); assert.ok(dm.warnings.length >= 2);
});

test('select(): platform filter, SUBSET ids, missing ids', async () => {
  const dm = new DeviceManager({ mock: true }); await dm.scan();
  const ids = (s: ReturnType<typeof dm.select>) => s.targets.map(d => d.id);
  assert.equal(dm.select({ target_platform: 'ALL', target_scope: 'ALL', target_ids: [] }).targets.length, 6);
  assert.deepEqual(ids(dm.select({ target_platform: 'IOS', target_scope: 'ALL', target_ids: [] })), ['ios_1', 'ios_2', 'ios_3']);
  const sub = dm.select({ target_platform: 'ALL', target_scope: 'SUBSET', target_ids: ['ios_1', 'ANDROID_2', 'ios_9'] });
  assert.deepEqual(ids(sub), ['ios_1', 'android_2']); assert.deepEqual(sub.missing, ['ios_9']);
});
