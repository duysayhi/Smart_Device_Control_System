import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OllamaClient, VoiceIntentParser, VoiceIntentSchema, VoiceParseError } from '../../lib/voice-controller/index.ts';

const rules = new VoiceIntentParser();
const kinds = (i: { actions: { action_type: string }[] }) => i.actions.map(a => a.action_type);

test('"mở tíc tóc trên cả dàn" -> OPEN_APP TikTok on ALL', async () => {
  const i = await rules.parse('mở tíc tóc trên cả dàn');
  assert.equal(i.target_platform, 'ALL'); assert.equal(i.target_scope, 'ALL'); assert.deepEqual(i.target_ids, []);
  assert.equal(i.execution_mode, 'PARALLEL'); assert.equal(i.need_confirmation, false);
  assert.deepEqual(i.actions[0].params, { app_name: 'TikTok', android_package: 'com.zhiliaoapp.musically', ios_bundle_id: 'com.zhiliaoapp.musically' });
});

test('"ai phôn 1 và 3 bấm đăng nhập rồi gõ admin" -> IOS subset, TAP then INPUT_TEXT', async () => {
  const i = await rules.parse('ai phôn 1 và 3 bấm đăng nhập rồi gõ admin');
  assert.equal(i.target_platform, 'IOS'); assert.equal(i.target_scope, 'SUBSET');
  assert.deepEqual(i.target_ids, ['ios_1', 'ios_3']);
  assert.deepEqual(kinds(i), ['TAP', 'INPUT_TEXT']);
  assert.deepEqual(i.actions[0].params, { label: 'đăng nhập' });
  assert.deepEqual(i.actions[1].params, { text: 'admin', press_enter: false });
  assert.equal(i.need_confirmation, false);
});

test('"xóa hết dữ liệu facebook trên android" -> need_confirmation === true', async () => {
  const i = await rules.parse('xóa hết dữ liệu facebook trên android');
  assert.equal(i.need_confirmation, true); assert.equal(i.target_platform, 'ANDROID');
  assert.equal(i.target_scope, 'ALL');
  assert.deepEqual(i.actions[0].params, { android_adb_shell: 'pm clear com.facebook.katana', ios_wda_endpoint: 'UNSUPPORTED clear_app_data' });
});

test('ASR noise: "an đờ roi 2 lướt lên" (the "roi" inside the platform alias is not a separator)', async () => {
  const i = await rules.parse('an đờ roi 2 lướt lên');
  assert.equal(i.target_platform, 'ANDROID'); assert.deepEqual(i.target_ids, ['android_2']);
  assert.deepEqual(i.actions.map(a => [a.action_type, a.params]), [['SWIPE', { direction: 'UP', duration_ms: 300 }]]);
});

test('no diacritics + chained actions', async () => {
  const i = await rules.parse('mo tic toc tren ca dan roi luot xuong roi ve man hinh chinh');
  assert.deepEqual(kinds(i), ['OPEN_APP', 'SWIPE', 'SYSTEM_NAV']);
  assert.deepEqual(i.actions.map(a => a.step), [1, 2, 3]);
  assert.equal((i.actions[1].params as any).direction, 'DOWN'); assert.equal((i.actions[2].params as any).nav, 'HOME');
});

test('mixed platforms with ids: "ios 1 va android 2 ve man hinh chinh"', async () => {
  const i = await rules.parse('ios 1 va android 2 về màn hình chính');
  assert.equal(i.target_platform, 'ALL'); assert.equal(i.target_scope, 'SUBSET');
  assert.deepEqual(i.target_ids, ['ios_1', 'android_2']);
});

test('system navigation vocabulary', async () => {
  const cases: [string, string][] = [
    ['quay lại', 'BACK'], ['khóa màn hình', 'LOCK'], ['mở khóa', 'UNLOCK'], ['mở đa nhiệm', 'APP_SWITCHER'],
    ['tăng âm lượng', 'VOLUME_UP'], ['giảm âm lượng', 'VOLUME_DOWN'],
  ];
  for (const [text, nav] of cases) assert.equal(((await rules.parse(text)).actions[0].params as any).nav, nav, text);
});

test('typing + Enter, and STOP_ALL', async () => {
  const i = await rules.parse('gõ hello world rồi enter');
  assert.deepEqual(i.actions.map(a => a.params), [{ text: 'hello world', press_enter: true }]);
  assert.deepEqual(kinds(await rules.parse('dừng lại ngay')), ['STOP_ALL']);
});

test('dangerous commands always need confirmation', async () => {
  for (const t of ['tắt nguồn tất cả android', 'khởi động lại cả dàn', 'reset ai phôn 2', 'xóa dữ liệu zalo'])
    assert.equal((await rules.parse(t)).need_confirmation, true, t);
  for (const t of ['mở zalo', 'khóa màn hình']) assert.equal((await rules.parse(t)).need_confirmation, false, t);
});

test('every parse result satisfies the strict schema; gibberish is rejected', async () => {
  for (const t of ['mở youtube trên iphone 2', 'bấm vào giữa màn hình', 'vuốt trái', 'mở instagram rồi bấm tìm kiếm rồi gõ mèo']) {
    const i = await rules.parse(t); assert.doesNotThrow(() => VoiceIntentSchema.parse(i), t);
  }
  await assert.rejects(rules.parse('blah blah xyz'), VoiceParseError);
  await assert.rejects(rules.parse('   '), VoiceParseError);
});

test('LLM path: valid JSON is used and normalized', async () => {
  const llm = { complete: async () => 'Đây:\n```json\n' + JSON.stringify({
    intent_summary: 'Mở TikTok', target_platform: 'IOS', target_scope: 'SUBSET', target_ids: ['IOS_2'],
    actions: [{ step: 7, action_type: 'OPEN_APP', params: { app_name: 'TikTok', ios_bundle_id: 'com.zhiliaoapp.musically' } }] }) + '\n```' };
  const p = new VoiceIntentParser({ llm });
  const i = await p.parse('mở tiktok');
  assert.equal(p.lastSource, 'llm'); assert.deepEqual(i.target_ids, ['ios_2']);
  assert.equal(i.execution_mode, 'PARALLEL'); assert.equal(i.actions[0].step, 1);
});

test('LLM path: a model that forgets need_confirmation is overridden', async () => {
  const llm = { complete: async () => JSON.stringify({ intent_summary: 'x', target_platform: 'ANDROID', target_scope: 'ALL', target_ids: [],
    execution_mode: 'PARALLEL', need_confirmation: false,
    actions: [{ step: 1, action_type: 'CUSTOM_CMD', params: { android_adb_shell: 'pm clear com.facebook.katana' } }] }) };
  assert.equal((await new VoiceIntentParser({ llm }).parse('dọn facebook')).need_confirmation, true);
});

test('LLM path: garbage / invalid JSON falls back to rules (auto) or throws (llm mode)', async () => {
  const bad = { complete: async () => 'xin lỗi tôi không biết' };
  const auto = new VoiceIntentParser({ llm: bad });
  assert.equal((await auto.parse('mở tic toc')).actions[0].action_type, 'OPEN_APP'); assert.equal(auto.lastSource, 'rules');
  await assert.rejects(new VoiceIntentParser({ llm: bad, mode: 'llm' }).parse('mở tic toc'));
  const wrongSchema = { complete: async () => '{"target_platform":"WINDOWS"}' };
  assert.equal(((await new VoiceIntentParser({ llm: wrongSchema }).parse('quay lại')).actions[0].params as any).nav, 'BACK');
});

test('LIVE Ollama (runs only when the server is up and the model is pulled)', async t => {
  const client = new OllamaClient({ timeoutMs: 240000 });
  if (!(await client.isAvailable())) return t.skip(`Ollama model "${client.model}" not available on ${client.baseUrl}`);
  const p = new VoiceIntentParser({ llm: client, mode: 'llm' });
  const i = await p.parse('xóa hết dữ liệu facebook trên android');
  assert.equal(i.need_confirmation, true);
});
