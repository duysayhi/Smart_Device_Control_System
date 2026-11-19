/* eslint-disable @typescript-eslint/no-require-imports */
const { spawn } = require('node:child_process'), fs = require('node:fs'), ts = require('typescript');
let cancelled = false, remote;
process.on('message', message => { if (message?.cancel) { cancelled = true; remote?.kill(); } });
const notify = message => { if (process.connected) process.send(message); };
require.extensions['.ts'] = (module, file) => module._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true }, fileName: file,
}).outputText, file);
const { acquireDeviceLock } = require('../lib/android/appium/session-manager.ts');
async function main() {
  const serial = process.argv[2];
  if (!serial || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(serial) || !process.env.SCRCPY_PATH || cancelled) return;
  const release = await acquireDeviceLock(serial);
  if (cancelled) { await release(); return; }
  try {
    await new Promise((resolve, reject) => {
      remote = spawn(process.env.SCRCPY_PATH, ['--serial', serial, '--no-audio', '--max-size=1280', '--max-fps=30', '--window-title', `Phone Commander - ${serial}`],
        { shell: false, windowsHide: false, stdio: 'ignore', env: { ...process.env, ADB: process.env.ADB_PATH ?? 'adb' } });
      remote.once('spawn', () => { if (cancelled) remote.kill(); else notify({ launched: true }); });
      remote.once('error', reject); remote.once('exit', resolve);
      process.once('SIGTERM', () => remote?.kill()); process.once('SIGINT', () => remote?.kill());
    });
  } finally { await release(); }
}
main().catch(() => { notify({ error: 'Remote control unavailable.' }); process.exitCode = 1; })
  .finally(() => { if (process.connected) process.disconnect(); });
