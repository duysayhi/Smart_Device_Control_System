import assert from 'node:assert/strict';
import { test } from 'node:test';
import { planFleetGoal } from '../../lib/voice-controller/fleet-planner.ts';
import { findNodeByLabel } from '../../lib/voice-controller/drivers.ts';
import type { LlmClient } from '../../lib/voice-controller/voice-intent-parser.ts';

const targets = [{ id: 'android_1', platform: 'ANDROID' }, { id: 'ios_1', platform: 'IOS' }] as const;
const android = new Map([['android_1', [{ packageName: 'com.example.library', label: 'Thư Viện' }]]]);
const model = (result: unknown): LlmClient => ({ async complete() { return JSON.stringify(result); } });
const openPlan = { intent_summary: 'Mở thư viện', target_platform: 'ANDROID', target_scope: 'ALL',
  actions: [{ step: 1, action_type: 'OPEN_APP', params: { app_name: 'Thư Viện', android_package: 'com.example.library' } }] };

test('distinct visible labels can produce completely different paths for two devices', async () => {
  const screens = {
    android_1: { foreground_app: 'com.example.library', visible_labels: ['Tìm sách'] },
    ios_1: { foreground_app: 'com.example.library.ios', visible_labels: ['Search'] },
  };
  const draft = { ...openPlan, target_platform: 'ALL', actions: [], device_overrides: Object.entries(screens).map(([id, screen]) => ({
    target_ids: [id], actions: [{ step: 1, action_type: 'TAP', params: { label: screen.visible_labels[0] } }],
  })) };
  const llm: LlmClient = { async complete(_system, user) {
    assert.deepEqual(JSON.parse(user).screens_by_device, screens);
    return JSON.stringify(draft);
  } };
  const plan = await planFleetGoal(llm, 'Chọn tìm kiếm trên cả hai máy', targets, android, undefined, undefined, screens);
  assert.equal(plan.device_overrides.length, 2);
  await assert.rejects(planFleetGoal(model({ ...draft, device_overrides: draft.device_overrides.slice(0, 1) }),
    'Chọn tìm kiếm trên cả hai máy', targets, android), /thiếu thao tác cho ios_1/);
});

test('model receives selected devices and the observed app, then returns launch and exact label actions', async () => {
  const llm: LlmClient = { async complete(_system, user, options) {
    const input = JSON.parse(user);
    assert.deepEqual(input.targets, targets);
    assert.deepEqual(input.android_apps, [['com.example.library', 'Thư Viện', '*']]);
    assert.match(JSON.stringify(options?.schema), /"target_scope":\{"type":"string","enum":\["ALL","SUBSET"\]\}/);
    return JSON.stringify({ ...openPlan, actions: [...openPlan.actions, { step: 8, action_type: 'TAP', params: { label: ' Tìm sách ' } }] });
  } };
  const plan = await planFleetGoal(llm, 'Tìm sách trên Thư Viện Android', targets, android);
  assert.deepEqual(plan.target_ids, ['android_1']);
  assert.deepEqual(plan.actions[1], { step: 2, action_type: 'TAP', params: { label: 'Tìm sách', exact_unique: true } });
});

test('rejects an app missing from one intended Android device and an empty explicit scope', async () => {
  const devices = [...targets, { id: 'android_2', platform: 'ANDROID' as const }];
  await assert.rejects(planFleetGoal(model(openPlan), 'Mở Thư Viện', devices, android), /android_2/);
  await assert.rejects(planFleetGoal(model({ ...openPlan, target_scope: 'SUBSET' }), 'Mở Thư Viện', devices, android), /không khớp/);
});

test('uses the correct platform for steps that apply to just one device', async () => {
  const draft = { ...openPlan, target_platform: 'ALL', actions: [{ step: 1, action_type: 'SYSTEM_NAV', params: { nav: 'HOME' } }],
    device_overrides: [{ target_ids: ['android_1'], actions: openPlan.actions }] };
  const plan = await planFleetGoal(model(draft), 'Về Home, riêng Android 1 mở Thư Viện', targets, android);
  assert.deepEqual(plan.target_ids, ['android_1', 'ios_1']);
  assert.deepEqual(plan.device_overrides[0].target_ids, ['android_1']);
});

test('rejects coordinates and invented iOS bundles and forwards a clarification from the model', async () => {
  const actions = [{ step: 1, action_type: 'TAP', params: { x_pct: 0.5, y_pct: 0.5 } }];
  await assert.rejects(planFleetGoal(model({ ...openPlan, actions }), 'Bấm Tìm', targets, android), /tên nút/);
  const iosPlan = { ...openPlan, target_platform: 'IOS', actions: [{ step: 1, action_type: 'OPEN_APP', params: { app_name: 'Thư Viện', ios_bundle_id: 'com.example.library' } }] };
  await assert.rejects(planFleetGoal(model(iosPlan), 'Mở Thư Viện trên iPhone', targets, android), /bundle ID/);
  assert.deepEqual((await planFleetGoal(model(iosPlan), 'Mở com.example.library trên iPhone', targets, android)).target_ids, ['ios_1']);
  await assert.rejects(planFleetGoal(model({ clarification: 'Tên ứng dụng là gì?' }), 'Mở cái app này', targets, android), /Tên ứng dụng là gì\?/);
});

test('exact label lookup refuses duplicates and ignores partial matches or disabled controls', () => {
  const node = '<node text="Tìm &amp; mở" enabled="true" bounds="[0,0][40,20]" />';
  const disabled = '<node text="Tìm &amp; mở" enabled="false" bounds="[40,0][80,20]" />';
  assert.deepEqual(findNodeByLabel(node + disabled, 'Tìm & mở', true), { x: 20, y: 10, exact: true });
  assert.equal(findNodeByLabel(node, 'Tìm', true), undefined);
  assert.throws(() => findNodeByLabel(node + node, 'Tìm & mở', true), /nhiều phần tử/);
});
