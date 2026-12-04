const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { createReadStream, createWriteStream } = require('node:fs');
const { cp, mkdir, mkdtemp, readdir, readFile, rename, rm, stat, writeFile } = require('node:fs/promises');
const { createRequire } = require('node:module');
const { basename, dirname, join } = require('node:path');
const { tmpdir } = require('node:os');
const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');

const electronVersion = '45.4.1';
const appVersion = require('../desktop/package.json').version;
const releaseUrl = `https://github.com/electron/electron/releases/download/v${electronVersion}`;
const electronZip = `electron-v${electronVersion}-win32-x64.zip`;
const scrcpyVersion = '5.0.1';
const scrcpyDirectory = `scrcpy-win64-v${scrcpyVersion}`;
const scrcpyZip = `${scrcpyDirectory}.zip`;
// Published in Genymobile/scrcpy's Windows installation guide.
const scrcpySha256 = 'b12a2c4ee8be317422451fc7dcf8ee20a71b5ea7ef9ad73ddd825a25316227a5';
const root = dirname(__dirname);
const output = join(root, 'dist');
const cache = join(output, 'desktop-cache');
const reuseBuild = process.argv.includes('--reuse-build');
const buildName = process.env.PHONE_COMMANDER_DIST_DIR || (reuseBuild ? '.next-desktop' : `.next-desktop-${process.pid}`);
if (!/^\.next(?:-pc|-desktop(?:-[A-Za-z0-9-]+)?)?$/.test(buildName)) {
  throw Error('Tên thư mục build desktop không hợp lệ.');
}
const build = join(root, buildName);
const runtimeBuildName = '.next';

function run(program, args, options = {}) {
  const result = spawnSync(program, args, { cwd: root, stdio: 'inherit', windowsHide: true, ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error(`${basename(program)} exited with status ${result.status}.`);
}

async function getArchive(name, url = `${releaseUrl}/${name}`) {
  const target = join(cache, name);
  try { if ((await stat(target)).size > 0) return target; }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  const response = await fetch(url, { signal: AbortSignal.timeout(240000) });
  if (!response.ok || !response.body) throw Error(`Không tải được ${name} (HTTP ${response.status}).`);
  await pipeline(Readable.fromWeb(response.body), createWriteStream(target + '.partial'));
  await rename(target + '.partial', target);
  return target;
}

async function sha256(path) {
  const digest = createHash('sha256');
  for await (const chunk of createReadStream(path)) digest.update(chunk);
  return digest.digest('hex');
}

async function copy(source, target) {
  await cp(source, target, { recursive: true, dereference: true,
    filter: path => !/^(?:\.env(?:\.|$)|\.git$)/i.test(basename(path)) });
}

async function copyRuntimePackages(server) {
  const packages = new Set(['typescript', '@next/env', 'zod', 'fast-xml-parser', 'pg', '@electric-sql/pglite']);
  for (const module of packages) {
    const installed = join(root, 'node_modules', module);
    const metadata = JSON.parse(await readFile(join(installed, 'package.json'), 'utf8'));
    for (const dependency of Object.keys(metadata.dependencies ?? {})) packages.add(dependency);
    await copy(installed, join(server, 'node_modules', module));
  }
  // Turbopack imports PGlite through a hashed alias. Its Windows standalone
  // trace can preserve package.json while omitting the module and WASM files.
  const scope = join(server, runtimeBuildName, 'node_modules', '@electric-sql');
  const aliases = await readdir(scope).catch(error => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  for (const alias of aliases) {
    if (/^pglite-[a-f0-9]+$/.test(alias)) {
      await copy(join(root, 'node_modules', '@electric-sql', 'pglite'), join(scope, alias));
    }
  }
}

async function assertNoCredentials(directory) {
  const local = await readFile(join(root, '.env.local'), 'utf8').catch(() => '');
  const keys = [...new Set([process.env.GEMINI_API_KEY, process.env.GOOGLE_API_KEY,
    ...Array.from(local.matchAll(/^\s*(?:GEMINI_API_KEY|GOOGLE_API_KEY)\s*=\s*["']?([A-Za-z0-9._-]+)["']?\s*$/gm), match => match[1])])]
    .filter(key => key && key.length >= 20).map(key => Buffer.from(key));
  for (const item of await readdir(directory, { recursive: true, withFileTypes: true })) {
    if (!item.isFile()) continue;
    if (/^\.env(?:\.|$)/i.test(item.name)) throw Error('Tìm thấy tệp cấu hình riêng trong gói.');
    if (!keys.length) continue;
    const bytes = await readFile(join(item.parentPath, item.name));
    if (keys.some(key => bytes.includes(key))) throw Error('Tìm thấy khóa riêng trong gói. Hủy phát hành.');
  }
}

async function main() {
  if (process.platform !== 'win32' || process.arch !== 'x64') throw Error('Đóng gói bản Windows x64 trên máy Windows x64.');
  await mkdir(cache, { recursive: true });
  if (!reuseBuild) {
    run(process.execPath, ['node_modules/next/dist/bin/next', 'build', '--turbopack'], { env: { ...process.env,
      PHONE_COMMANDER_DESKTOP_BUILD: '1', PHONE_COMMANDER_DIST_DIR: buildName,
      NEXT_TELEMETRY_DISABLED: '1', GEMINI_API_KEY: '', GOOGLE_API_KEY: '' } });
  }
  const [archive, manifest, androidArchive] = await Promise.all([
    getArchive(electronZip),
    getArchive('SHASUMS256.txt'),
    getArchive(scrcpyZip, `https://github.com/Genymobile/scrcpy/releases/download/v${scrcpyVersion}/${scrcpyZip}`),
  ]);
  const releaseHashes = (await readFile(manifest, 'utf8')).split(/\r?\n/).map(line => line.trim().split(/\s+/));
  const expected = releaseHashes.find(([, file]) => file?.replace(/^\*/, '') === electronZip)?.[0];
  if (!expected || await sha256(archive) !== expected.toLowerCase()) throw Error('SHA-256 của Electron không khớp.');
  if (await sha256(androidArchive) !== scrcpySha256) throw Error('SHA-256 của scrcpy không khớp.');

  const workspace = await mkdtemp(join(tmpdir(), 'phone-commander-package-'));
  const packaged = join(workspace, 'Phone Commander');
  await mkdir(packaged);
  run('tar.exe', ['-xf', archive, '-C', packaged]);
  await rename(join(packaged, 'electron.exe'), join(packaged, 'Phone Commander.exe'));
  const appDir = join(packaged, 'resources', 'app');
  const server = join(packaged, 'resources', 'phone-commander-server');
  const androidTools = join(packaged, 'resources', 'android-tools');
  run('tar.exe', ['-xf', androidArchive, '-C', workspace]);
  await rename(join(workspace, scrcpyDirectory), androidTools);
  await writeFile(join(androidTools, 'UPSTREAM.txt'), [
    `Original scrcpy Windows distribution: https://github.com/Genymobile/scrcpy/releases/tag/v${scrcpyVersion}`,
    `scrcpy source and Windows build instructions: https://github.com/Genymobile/scrcpy/tree/v${scrcpyVersion}`,
    'Bundled libraries: https://ffmpeg.org/legal.html | https://github.com/libsdl-org/SDL | https://github.com/libusb/libusb',
    'ADB source: https://android.googlesource.com/platform/packages/modules/adb/',
  ].join('\n') + '\n');
  run(join(androidTools, 'adb.exe'), ['version'], { cwd: androidTools });
  run(join(androidTools, 'scrcpy.exe'), ['--version'], { cwd: androidTools });
  await copy(join(root, 'desktop'), appDir);
  for (const entry of ['package.json', 'node_modules']) {
    await copy(join(build, 'standalone', entry), join(server, entry));
  }
  const serverStartup = await readFile(join(build, 'standalone', 'server.js'), 'utf8');
  const configuredBuildName = /"distDir"\s*:\s*"([^"]+)"/.exec(serverStartup)?.[1];
  if (runtimeBuildName !== buildName && ![buildName, `./${buildName}`].includes(configuredBuildName)) {
    throw Error('Không xác định được đường dẫn build trong máy chủ Agent.');
  }
  const startup = serverStartup
    .replaceAll(JSON.stringify(buildName), JSON.stringify(runtimeBuildName))
    .replaceAll(JSON.stringify(`./${buildName}`), JSON.stringify(`./${runtimeBuildName}`));
  await writeFile(join(server, 'server.js'), startup);
  await copy(join(build, 'standalone', buildName), join(server, runtimeBuildName));
  // Turbopack's Windows standalone trace can omit framework route runtimes.
  const nextRuntimes = join('node_modules', 'next', 'dist', 'compiled', 'next-server');
  await copy(join(root, nextRuntimes), join(server, nextRuntimes));
  await copy(join(build, 'static'), join(server, runtimeBuildName, 'static'));
  await copy(join(root, 'public'), join(server, 'public'));
  await copy(join(root, 'db'), join(server, 'db'));
  await copy(join(root, 'lib'), join(server, 'lib'));
  await copy(join(root, 'types'), join(server, 'types'));
  for (const entry of ['agent-worker.cjs', 'remote-view.cjs']) {
    await copy(join(root, 'scripts', entry), join(server, 'scripts', entry));
  }
  await copyRuntimePackages(server);
  createRequire(join(server, 'server.js'))('fast-xml-parser');
  await assertNoCredentials(appDir);
  await assertNoCredentials(server);
  await copy(join(root, 'docs', 'windows-app.md'), join(packaged, 'Huong dan.md'));
  const report = join(workspace, 'smoke.json');
  run(join(packaged, 'Phone Commander.exe'), [], { timeout: 240000, env: { ...process.env, PHONE_COMMANDER_DESKTOP_SMOKE: report } });
  const health = JSON.parse(await readFile(report, 'utf8'));
  if (!health.currentDashboard || !health.fleetReady || !health.workspaceReady) throw Error('Gói Windows thiếu bảng điều khiển hiện tại hoặc API điều phối, tài khoản cục bộ không sẵn sàng.');
  if (!health.opened || !health.workerReady || !health.androidReady || !health.encryptionReady || !health.demoReady || health.provider !== 'gemini' || health.keyConfigured) throw Error('Bản đóng gói chưa vượt qua lần mở thử sạch.');

  // Exclude the local databases and settings created by the smoke test inside this temporary payload.
  await rm(join(server, 'data'), { recursive: true, force: true });

  const fileName = `Phone-Commander-${appVersion}-Windows-x64.zip`;
  const stagedArchive = join(output, `.${basename(workspace)}-${fileName}`);
  run('tar.exe', ['-a', '-cf', stagedArchive, '-C', workspace, 'Phone Commander']);
  const hash = await sha256(stagedArchive);
  await rename(stagedArchive, join(output, fileName));
  await writeFile(join(output, `${fileName}.sha256`), `${hash}  ${fileName}\n`);
  console.log(JSON.stringify({ smoke: health, archive: join(output, fileName), sha256: hash }));
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
