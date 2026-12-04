const { app, dialog } = require('electron');
const { spawn } = require('node:child_process');
const { existsSync } = require('node:fs');
const { readFile, rm } = require('node:fs/promises');
const { dirname, isAbsolute, join } = require('node:path');
const { once } = require('node:events');
const { downloadInstaller, isNewer, loadManifest } = require('./agent-updater.cjs');
const publicKey = require('./update-key.cjs');

const version = require('./package.json').version;
let busy = false;

const statusPath = () => join(app.getPath('userData'), 'update-result.txt');
const program = String.raw`
$ErrorActionPreference = 'Stop'
$result = 'failed'
try {
  $controller = Get-Process -Id $env:PC_UPDATER_PID -ErrorAction SilentlyContinue
  if ($controller) { $controller | Wait-Process -Timeout 50 }
  $file = [IO.File]::OpenRead($env:PC_UPDATER_FILE)
  $sha = [Security.Cryptography.SHA256]::Create()
  try { $digest = [BitConverter]::ToString($sha.ComputeHash($file)).Replace('-', '').ToLowerInvariant() }
  finally { $file.Dispose(); $sha.Dispose() }
  if ($digest -ne $env:PC_UPDATER_SHA) { throw 'Hash mismatch.' }
  $result = 'running'
  $install = Start-Process -FilePath $env:PC_UPDATER_FILE -ArgumentList '/S' -WindowStyle Hidden -Wait -PassThru
  $metadata = Join-Path (Split-Path -Parent $env:PC_UPDATER_APP) 'resources/app/package.json'
  $installed = [IO.File]::ReadAllText($metadata)
  $expected = '"version"\s*:\s*"' + [regex]::Escape($env:PC_UPDATER_VERSION) + '"'
  if ($install.ExitCode -ne 0 -or ![regex]::IsMatch($installed, $expected)) { throw 'Installation failed.' }
  $result = 'ok'
} catch { $result = 'failed' } finally {
  try { [IO.File]::WriteAllText($env:PC_UPDATER_STATUS, $result) } catch {}
  try {
    [IO.File]::Delete($env:PC_UPDATER_FILE)
    [IO.Directory]::Delete([IO.Path]::GetDirectoryName($env:PC_UPDATER_FILE))
  } catch {}
  if (Test-Path -LiteralPath $env:PC_UPDATER_APP) {
    Start-Process -FilePath $env:PC_UPDATER_APP -WorkingDirectory (Split-Path -Parent $env:PC_UPDATER_APP) -WindowStyle Normal
  }
}
`;

async function updateNow(window) {
  if (busy || !window || window.isDestroyed()) return;
  busy = true;
  let installer;
  let handedOff = false;
  try {
    const exe = app.getPath('exe');
    const localData = process.env.LOCALAPPDATA ?? '';
    const expectedDir = join(localData, 'Programs', 'Phone Commander');
    if (process.platform !== 'win32' || !isAbsolute(localData) || dirname(exe).toLowerCase() !== expectedDir.toLowerCase() ||
        !existsSync(join(expectedDir, 'Uninstall.exe'))) {
      throw Error('Hãy mở bản Agent đã cài bằng bộ cài Windows để cập nhật ngay trong ứng dụng.');
    }
    window.setProgressBar(2);
    const update = await loadManifest(publicKey);
    if (!isNewer(version, update.version)) {
      await dialog.showMessageBox(window, { message: `Agent ${version} đang là bản mới nhất.`, buttons: ['Đóng'] });
      return;
    }
    const approval = await dialog.showMessageBox(window, {
      type: 'info', title: 'Cập nhật Phone Commander',
      message: `Cài bản Agent ${update.version}`,
      detail: `Agent sẽ tải ${Math.round(update.bytes / 1048576)} MiB rồi đóng, cài và mở lại. Hoàn thành phiên điều khiển đang chạy trước khi tiếp tục.`,
      buttons: ['Tải và cập nhật', 'Để sau'], defaultId: 1, cancelId: 1,
    });
    if (approval.response !== 0) return;
    installer = await downloadInstaller(update, join(app.getPath('userData'), 'updates'), fraction => {
      if (!window.isDestroyed()) window.setProgressBar(fraction);
    });
    const systemRoot = process.env.SystemRoot || process.env.WINDIR;
    if (!systemRoot) throw Error('Không tìm được PowerShell của Windows.');
    const helper = spawn(join(systemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'), [
      '-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden',
      '-EncodedCommand', Buffer.from(program, 'utf16le').toString('base64'),
    ], {
      detached: true, windowsHide: true, stdio: 'ignore',
      env: { ...process.env, PC_UPDATER_PID: String(process.pid), PC_UPDATER_FILE: installer,
        PC_UPDATER_SHA: update.sha256, PC_UPDATER_APP: exe, PC_UPDATER_VERSION: update.version, PC_UPDATER_STATUS: statusPath() },
    });
    await once(helper, 'spawn');
    helper.unref();
    handedOff = true;
    app.quit();
  } catch (cause) {
    if (installer && !handedOff) await rm(installer, { force: true }).catch(() => undefined);
    dialog.showErrorBox('Cập nhật Phone Commander', cause instanceof Error ? cause.message : 'Chưa cập nhật được Agent.');
  } finally {
    if (!window.isDestroyed()) window.setProgressBar(-1);
    if (!handedOff) busy = false;
  }
}

async function showUpdateResult(window) {
  const outcome = await readFile(statusPath(), 'utf8').catch(() => '');
  if (!outcome) return;
  await rm(statusPath(), { force: true }).catch(() => undefined);
  if (outcome.trim() === 'failed') {
    await dialog.showMessageBox(window, { type: 'error', message: 'Chưa cập nhật được Agent. Thử lại sau khi đóng các cửa sổ Agent khác.' });
  }
}

module.exports = { updateNow, showUpdateResult };
