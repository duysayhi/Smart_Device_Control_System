/* eslint-disable @typescript-eslint/no-require-imports */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true }, fileName: filename,
}).outputText, filename);
const load = modulePath => require(path.resolve(__dirname, '..', modulePath));
const { ActionPlanSchema } = load('lib/validators/action-plan.schema.ts');
const { planQuickCommand } = load('lib/commands/quick-command-templates.ts');

test('quick commands create valid deterministic plans for supported Vietnamese phrases', () => {
  const cases = [
    ['Mở YouTube!', 'OPEN_APP', 'youtube'],
    ['mở ứng dụng Chrome', 'OPEN_APP', 'chrome'],
    ['MỞ CÀI ĐẶT', 'OPEN_APP', 'settings'],
    ['Về màn hình chính', 'PRESS_KEY', 'HOME'],
    ['quay lại', 'PRESS_KEY', 'BACK'],
    ['Tăng âm lượng', 'PRESS_KEY', 'VOLUME_UP'],
    ['Giảm âm lượng.', 'PRESS_KEY', 'VOLUME_DOWN'],
  ];
  for (const [prompt, type, value] of cases) {
    const plan = ActionPlanSchema.parse(planQuickCommand(prompt));
    assert.equal(plan.isSensitive, false);
    assert.equal(plan.actions.length, 1);
    assert.equal(plan.actions[0].type, type);
    assert.equal(plan.actions[0].type === 'OPEN_APP' ? plan.actions[0].app : plan.actions[0].key, value);
  }
});

test('quick commands never guess a partial or multi-step request', () => {
  for (const prompt of ['Mở YouTube và tìm nhạc lofi', 'Mở Wi-Fi', 'Tắt Wi-Fi', 'Mở ứng dụng lạ']) {
    assert.equal(planQuickCommand(prompt), undefined);
  }
});
