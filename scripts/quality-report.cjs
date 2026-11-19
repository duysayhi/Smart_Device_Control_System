/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('node:fs'), ts = require('typescript');
require.extensions['.ts'] = (module, file) => module._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true }, fileName: file,
}).outputText, file);
const { qualityReport } = require('../lib/quality/control-quality.ts');
try {
  const runs = process.argv[2] ? fs.readFileSync(process.argv[2], 'utf8').split(/\r?\n/).filter(line => line.trim()).map(line => JSON.parse(line)) : [];
  const report = qualityReport(runs); console.log(JSON.stringify(report, null, 2));
  process.exitCode = report.every(row => row.status === 'PASS') ? 0 : 2;
} catch (error) { console.error(error.message); process.exitCode = 1; }
