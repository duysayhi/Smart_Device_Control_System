/* eslint-disable @typescript-eslint/no-require-imports */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), ts = require('typescript');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }, fileName: filename,
}).outputText, filename);
const { ollamaTimeoutMs } = require('../lib/android/agent/ollama-timeout.ts');

test('slow CPU model startup can use the configured timeout beyond three minutes', () => {
  assert.equal(ollamaTimeoutMs('600000'), 600000);
  assert.equal(ollamaTimeoutMs('300000'), 300000);
});
test('timeouts retain finite bounds and recover from invalid configuration', () => {
  assert.equal(ollamaTimeoutMs('invalid'), 180000);
  assert.equal(ollamaTimeoutMs('Infinity'), 180000);
  assert.equal(ollamaTimeoutMs('-1'), 1000);
  assert.equal(ollamaTimeoutMs('900000'), 600000);
});
