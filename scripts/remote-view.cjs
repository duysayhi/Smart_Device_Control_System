/* eslint-disable @typescript-eslint/no-require-imports */
const { execFile, spawn } = require('node:child_process'), fs = require('node:fs'), ts = require('typescript');
const { createInterface } = require('node:readline');
const { promisify } = require('node:util');
const runFile = promisify(execFile);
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
  const adb = process.env.ADB_PATH ?? 'adb';
  const release = await acquireDeviceLock(serial, (args, timeout) => runFile(adb, args, { timeout, windowsHide: true }));
  if (cancelled) { await release(); return; }
  try {
    await new Promise((resolve, reject) => {
      remote = spawn(process.env.SCRCPY_PATH, [
        '--serial', serial, '--no-audio', '--video-codec=h264', '--max-size=960', '--max-fps=30',
        '--video-bit-rate=2M', '--window-title', `Phone Commander - ${serial}`,
      ],
        { shell: false, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ADB: adb } });
      let ready = false;
      for (const stream of [remote.stdout, remote.stderr]) {
        createInterface({ input: stream }).on('line', line => {
          // scrcpy logs the renderer after establishing the device and video connection.
          if (ready || cancelled || !/\bINFO:\s+Renderer:/.test(line)) return;
          ready = true;
          notify({ launched: true });
        });
      }
      remote.once('spawn', () => { if (cancelled) remote.kill(); });
      remote.once('error', reject);
      remote.once('close', () => {
        if (ready || cancelled) resolve();
        else reject(new Error('scrcpy closed before opening the Android screen.'));
      });
      process.once('SIGTERM', () => remote?.kill()); process.once('SIGINT', () => remote?.kill());
    });
  } finally { await release(); }
}
main().catch(() => { notify({ error: 'Remote control unavailable.' }); process.exitCode = 1; })
  .finally(() => { if (process.connected) process.disconnect(); });
