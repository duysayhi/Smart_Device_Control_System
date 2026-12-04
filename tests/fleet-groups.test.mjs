import assert from 'node:assert/strict';
import { test } from 'node:test';
import { actionsFor } from '../lib/voice-controller/executor.ts';
import { deviceGroupKey, groupDevices, planFleetGoalGrouped } from '../lib/voice-controller/fleet-groups.ts';

// A planner stand-in that records every prompt and always plans "open Settings" for the targets it sees.
function fakeModel() {
  const prompts = [];
  return {
    prompts,
    model: {
      isConfigured: true,
      model: 'fake',
      async complete(_instructions, input) {
        prompts.push(JSON.parse(input));
        return JSON.stringify({
          intent_summary: 'Mở Cài đặt', assistant_reply: 'Dạ', target_platform: 'ALL', target_scope: 'ALL', target_ids: [],
          actions: [{ step: 1, action_type: 'OPEN_APP', params: { app_name: 'Cài đặt', android_package: 'com.android.settings' } }],
        });
      },
    },
  };
}

const phone = (id, name = 'SM A507FN') => ({ id, platform: 'ANDROID', name });
const home = { foreground_app: 'com.sec.android.app.launcher', visible_labels: ['Cài đặt', 'Máy ảnh', 'Tin nhắn'] };
const settingsApp = [{ packageName: 'com.android.settings', label: 'Cài đặt' }];

test('identical phones share one group; a different model or screen starts its own group', () => {
  const screens = { a1: home, a2: home, a3: { ...home, visible_labels: ['Tin nhắn', 'Cài đặt', 'Máy ảnh'] }, b1: home, c1: null };
  const devices = [phone('a1'), phone('a2'), phone('a3'), phone('b1', 'Redmi Note 12'), phone('c1')];
  const groups = groupDevices(devices, screens);
  assert.deepEqual(groups.map(g => g.members.map(d => d.id)), [['a1', 'a2', 'a3'], ['b1'], ['c1']]);
  assert.equal(deviceGroupKey(phone('c1'), screens), 'solo:c1', 'an unreadable screen never joins a group');
});

test('100 identical phones are planned with one LLM call and every phone gets the steps', async () => {
  const { model, prompts } = fakeModel();
  const devices = Array.from({ length: 100 }, (_, i) => phone('android_' + (i + 1)));
  const screens = Object.fromEntries(devices.map(d => [d.id, home]));
  const inventories = new Map(devices.map(d => [d.id, settingsApp]));
  const { intent, planning } = await planFleetGoalGrouped(model, 'Mở Cài đặt', devices, inventories, undefined, undefined, screens);
  assert.equal(planning.llmCalls, 1);
  assert.equal(planning.groups, 1);
  assert.equal(prompts[0].targets.length, 1, 'the model only sees the group representative');
  assert.equal(intent.target_ids.length, 100);
  for (const device of devices) assert.deepEqual(actionsFor(intent, device).map(a => a.action_type), ['OPEN_APP']);
});

test('a member missing the app is split off, re-planned, and skipped without stopping the others', async () => {
  const { model } = fakeModel();
  const devices = [phone('android_1'), phone('android_2'), phone('android_3')];
  const screens = Object.fromEntries(devices.map(d => [d.id, home]));
  const inventories = new Map([['android_1', settingsApp], ['android_2', settingsApp], ['android_3', []]]);
  const { intent, planning } = await planFleetGoalGrouped(model, 'Mở Cài đặt', devices, inventories, undefined, undefined, screens);
  assert.equal(planning.llmCalls, 2, 'one call for the group, one for the diverged phone');
  assert.deepEqual(planning.divergent, ['android_3']);
  assert.deepEqual(planning.skipped?.ids, ['android_3']);
  assert.deepEqual(intent.target_ids.sort(), ['android_1', 'android_2']);
});

test('phones that all differ are planned exactly as before (one call, no grouping)', async () => {
  const { model, prompts } = fakeModel();
  const devices = [phone('android_1'), phone('android_2', 'Redmi Note 12')];
  const screens = { android_1: home, android_2: home };
  const inventories = new Map(devices.map(d => [d.id, settingsApp]));
  const { planning } = await planFleetGoalGrouped(model, 'Mở Cài đặt', devices, inventories, undefined, undefined, screens);
  assert.deepEqual([planning.llmCalls, planning.groups, prompts[0].targets.length], [1, 2, 2]);
});
