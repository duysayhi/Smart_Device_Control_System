const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { createReadStream, createWriteStream } = require('node:fs');
const { access, copyFile, mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile } = require('node:fs/promises');
const { basename, dirname, join, relative } = require('node:path');
const { tmpdir } = require('node:os');
const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');

const root = dirname(__dirname);
const dist = join(root, 'dist');
const cache = join(dist, 'desktop-cache');
const { version } = require('../desktop/package.json');
const payloadVersion = process.argv.find(value => value.startsWith('--payload-version='))?.split('=')[1] ?? version;
if (!/^\d+\.\d+\.\d+$/.test(payloadVersion)) throw Error('Phiên bản gói Windows không hợp lệ.');
const nsisVersion = '3.13';
const nsisArchive = `nsis-${nsisVersion}.zip`;
const nsisHash = 'ba63dffc4410ee89193e1cb5a41989991bd77c61068da17e3156d136b7b0b3d8';

function run(command, args, cwd, options = {}) {
  const result = spawnSync(command, args, { cwd, stdio: 'inherit', windowsHide: true, ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error(`${command} exited with status ${result.status}.`);
}

async function sha256(file) {
  const hash = createHash('sha256');
  for await (const block of createReadStream(file)) hash.update(block);
  return hash.digest('hex');
}

async function getCompiler(workspace) {
  const archive = join(cache, nsisArchive);
  const cached = await access(archive).then(() => true, () => false);
  if (!cached) {
    const download = join(cache, `.${basename(workspace)}-${nsisArchive}`);
    const url = `https://downloads.sourceforge.net/project/nsis/NSIS%203/${nsisVersion}/${nsisArchive}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(120000) });
    if (!response.ok || !response.body) throw Error(`Không tải được NSIS (HTTP ${response.status}).`);
    await pipeline(Readable.fromWeb(response.body), createWriteStream(download));
    if (await sha256(download) !== nsisHash) throw Error('SHA-256 của NSIS không khớp.');
    await rename(download, archive);
  }
  if (await sha256(archive) !== nsisHash) throw Error('SHA-256 của NSIS trong cache không khớp.');
  run('tar.exe', ['-xf', archive], workspace);
  return join(workspace, `nsis-${nsisVersion}`, 'makensis.exe');
}

async function writeUninstallManifest(payload, workspace) {
  const entries = await readdir(payload, { recursive: true, withFileTypes: true });
  const files = [];
  const folders = [];
  for (const entry of entries) {
    const path = relative(payload, join(entry.parentPath, entry.name));
    if (/^(?:\.\.(?:\\|$)|\\)|["\r\n]/.test(path)) throw Error('Đường dẫn bất thường trong gói Windows.');
    if (entry.isDirectory()) folders.push(path);
    else if (entry.isFile() && path !== 'Phone Commander.exe') files.push(path);
  }
  const target = join(workspace, 'uninstall-files.nsh');
  const escape = path => path.replaceAll('$', () => '$LiteralDollar');
  const commands = [
    ...files.map(file => `Delete "$INSTDIR\\${escape(file)}"`),
    ...folders.sort((a, b) => b.length - a.length).map(folder => `RMDir "$INSTDIR\\${escape(folder)}"`),
  ];
  await writeFile(target, `\uFEFF${commands.join('\r\n')}\r\n`, 'utf8');
  return target;
}

async function main() {
  if (process.platform !== 'win32' || process.arch !== 'x64') throw Error('Cần Windows x64 để tạo bộ cài.');
  await mkdir(cache, { recursive: true });
  const archive = join(dist, `Phone-Commander-${payloadVersion}-Windows-x64.zip`);
  const [hash] = (await readFile(`${archive}.sha256`, 'utf8')).trim().split(/\s+/);
  if (await sha256(archive) !== hash) throw Error('SHA-256 của gói Windows không khớp.');
  // Keep the compiler's extraction path short for Next.js route-cache files.
  const workspace = await mkdtemp(join(tmpdir(), 'p-'));
  const compiler = await getCompiler(workspace);
  run('tar.exe', ['-xf', archive], workspace);
  const payload = join(workspace, 'Phone Commander');
  await access(join(payload, 'Phone Commander.exe'));
  await access(join(payload, 'resources', 'android-tools', 'scrcpy.exe'));
  if (process.argv.includes('--refresh-desktop-shell')) {
    const shell = join(payload, 'resources', 'app');
    for (const file of ['main.cjs', 'package.json', 'settings-preload.cjs', 'setup.css', 'setup.html', 'setup.js', 'startup.html']) {
      await access(join(shell, file));
      await copyFile(join(root, 'desktop', file), join(shell, file));
    }
    for (const file of ['agent-web-admin.cjs', 'agent-updater.cjs', 'windows-update.cjs', 'update-key.cjs']) {
      await copyFile(join(root, 'desktop', file), join(shell, file));
    }
    await copyFile(join(root, 'desktop', 'dashboard.css'), join(shell, 'dashboard.css'));
    const server = join(payload, 'resources', 'phone-commander-server');
    const data = join(server, 'data');
    const hadData = await access(data).then(() => true, () => false);
    await copyFile(join(root, 'public', 'fleet-demo.html'), join(server, 'public', 'fleet-demo.html'));
    let report = join(workspace, 'demo-smoke.json');
    const runSmoke = () => run(join(payload, 'Phone Commander.exe'), [], payload, {
      timeout: 240000, env: { ...process.env, PHONE_COMMANDER_DESKTOP_SMOKE: report },
    });
    try {
      runSmoke();
    } catch (error) {
      const failure = await readFile(report, 'utf8').then(JSON.parse).catch(() => null);
      if (!/timeout|quá thời gian/i.test(failure?.error ?? '')) throw error;
      console.log('Thử lại phần mở Agent sau khi kiểm tra khởi động hết thời gian.');
      report = join(workspace, 'demo-smoke-retry.json');
      runSmoke();
    }
    const smoke = JSON.parse(await readFile(report, 'utf8'));
    if (!smoke.demoReady) throw Error('Demo 100 máy chưa vượt qua lần mở thử trong Agent Windows.');
    if (!hadData) await rm(data, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
    console.log('Đã kiểm thử Agent Windows, ô USB bằng dữ liệu kiểm thử và thao tác đồng bộ 99 ô mô phỏng.');
  }
  await copyFile(join(root, 'docs', 'windows-app.md'), join(payload, 'Huong dan.md'));
  const uninstallFiles = await writeUninstallManifest(payload, workspace);
  const filename = `Phone-Commander-${version}-Setup.exe`;
  const staging = join(dist, `.${basename(workspace)}-${filename}`);
  console.log(`Đang tạo ${filename} từ gói Windows ${payloadVersion} đã kiểm tra.`);
  run(compiler, ['/V2', '/WX', '/INPUTCHARSET', 'UTF8', `/DVERSION=${version}`, `/DPAYLOAD=${payload}`, `/DSETUP=${staging}`,
    `/DUNINSTALL_FILES=${uninstallFiles}`, join(root, 'desktop', 'installer.nsi')], root);
  const digest = await sha256(staging);
  await rename(staging, join(dist, filename));
  await writeFile(join(dist, `${filename}.sha256`), `${digest}  ${filename}\n`);
  console.log(JSON.stringify({ installer: join(dist, filename), payloadVersion, sha256: digest }));
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
