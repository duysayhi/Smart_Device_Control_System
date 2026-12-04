const assert = require('node:assert/strict');
const test = require('node:test');
const { createHash, generateKeyPairSync, sign } = require('node:crypto');
const { mkdir, mkdtemp, readFile, readdir, rm, writeFile } = require('node:fs/promises');
const { basename, dirname, join } = require('node:path');
const { tmpdir } = require('node:os');
const { EventEmitter } = require('node:events');
const Module = require('node:module');
const { downloadInstaller, isNewer, loadManifest, verifyManifest } = require('../desktop/agent-updater.cjs');
const { isAdminLaunch, localAdminUrl } = require('../desktop/agent-web-admin.cjs');

const installer = Buffer.from('MZ updater test fixture');
const digest = createHash('sha256').update(installer).digest('hex');
const release = { version: '0.1.12', bytes: installer.length, sha256: digest };

test('release version and manifest require the pinned Ed25519 key', async () => {
  const pair = generateKeyPairSync('ed25519');
  const publicKey = pair.publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
  const data = Buffer.from(JSON.stringify(release));
  const envelope = { payload: data.toString('base64url'), signature: sign(null, data, pair.privateKey).toString('base64url') };
  assert.deepEqual(verifyManifest(envelope, publicKey), release);
  assert.deepEqual(await loadManifest(publicKey, async () => Response.json(envelope)), release);
  assert.throws(() => verifyManifest({ ...envelope, payload: Buffer.from('{}').toString('base64url') }, publicKey), /Chữ ký/);
  const fakeKey = generateKeyPairSync('ed25519').publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
  assert.throws(() => verifyManifest(envelope, fakeKey), /Chữ ký/);
  assert.equal(isNewer('0.1.11', '0.1.12'), true);
  assert.equal(isNewer('0.1.10', '0.1.9'), false);
  assert.equal(isNewer('0.1.12', '0.1.12'), false);
  assert.equal(isNewer('0.1.12', '0.1.13-preview'), false);
});

test('downloads only from release hosts and accepts exact signed bytes', async t => {
  const parent = tmpdir();
  const dir = await mkdtemp(join(parent, 'pc-update-test-'));
  t.after(async () => {
    assert.equal(dirname(dir), parent);
    assert.ok(basename(dir).startsWith('pc-update-test-'));
    await rm(dir, { recursive: true, force: true });
  });
  const file = await downloadInstaller(release, dir, undefined, async (url, options) => {
    assert.equal(options.redirect, 'manual');
    if (url.hostname === 'github.com') {
      assert.match(url.pathname, /v0\.1\.12\/Phone-Commander-0\.1\.12-Setup\.exe$/);
      return Response.redirect('https://release-assets.githubusercontent.com/test-fixture');
    }
    assert.equal(url.hostname, 'release-assets.githubusercontent.com');
    return new Response(installer);
  });
  assert.deepEqual(await readFile(file), installer);
  const onlyVerified = (await readdir(dir)).length;
  await assert.rejects(downloadInstaller(release, dir, undefined, async () => new Response(Buffer.alloc(installer.length))), /SHA-256/);
  await assert.rejects(downloadInstaller(release, dir, undefined, async () => new Response(Buffer.alloc(installer.length + 1))), /kích thước/);
  await assert.rejects(downloadInstaller(release, dir, undefined, async () => Response.redirect('https://example.invalid/package.exe')), /Máy chủ/);
  assert.equal((await readdir(dir)).length, onlyVerified);
});

test('the browser handoff accepts only the Agent admin URI and local backend', () => {
  assert.equal(isAdminLaunch(['Phone Commander.exe', 'phone-commander://quan-tri-agent']), true);
  assert.equal(isAdminLaunch(['phone-commander://quan-tri-agent?target=https://example.invalid']), false);
  assert.equal(isAdminLaunch(['phone-commander://quan-tri-agent/devices']), false);
  assert.equal(isAdminLaunch(['phone-commander://user@quan-tri-agent']), false);
  assert.equal(localAdminUrl('http://127.0.0.1:51980'), 'http://127.0.0.1:51980/quan-tri-agent');
  assert.throws(() => localAdminUrl('https://example.invalid:51980'));
});

test('the in-app update confirms, then quits only after handing off a verified installer', { skip: process.platform !== 'win32' }, async t => {
  const parent = tmpdir();
  const profile = await mkdtemp(join(parent, 'pc-update-flow-'));
  const installDir = join(profile, 'Programs', 'Phone Commander');
  const executable = join(installDir, 'Phone Commander.exe');
  const fetchBefore = global.fetch;
  const localBefore = process.env.LOCALAPPDATA;
  t.after(async () => {
    global.fetch = fetchBefore;
    if (localBefore === undefined) delete process.env.LOCALAPPDATA;
    else process.env.LOCALAPPDATA = localBefore;
    assert.equal(dirname(profile), parent);
    assert.ok(basename(profile).startsWith('pc-update-flow-'));
    await rm(profile, { recursive: true, force: true });
  });
  await mkdir(installDir, { recursive: true });
  await writeFile(join(installDir, 'Uninstall.exe'), '');
  process.env.LOCALAPPDATA = profile;
  const pair = generateKeyPairSync('ed25519');
  const publicKey = pair.publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
  const [major, minor, patch] = require('../desktop/package.json').version.split('.').map(Number);
  const nextRelease = { ...release, version: `${major}.${minor}.${patch + 1}` };
  const payload = Buffer.from(JSON.stringify(nextRelease));
  const signed = { payload: payload.toString('base64url'), signature: sign(null, payload, pair.privateKey).toString('base64url') };
  global.fetch = async url => new URL(url).hostname === 'github.com' ? new Response(installer) : Response.json(signed);
  const sequence = [];
  let args;
  let handoff;
  const original = Module._load;
  Module._load = function (id, ...rest) {
    if (id === 'electron') return {
      app: { getPath: key => key === 'exe' ? executable : profile, quit: () => sequence.push('quit') },
      dialog: { showMessageBox: async () => { sequence.push('confirm'); return { response: 0 }; }, showErrorBox: (title, message) => assert.fail(title + ' · ' + message) },
    };
    if (id === './update-key.cjs') return publicKey;
    if (id === 'node:child_process') return {
      spawn: (_powershell, argv, options) => {
        args = argv;
        handoff = options.env;
        sequence.push('spawn');
        const child = new EventEmitter();
        child.unref = () => sequence.push('detach');
        process.nextTick(() => child.emit('spawn'));
        return child;
      },
    };
    return original.call(this, id, ...rest);
  };
  let updateNow;
  try { ({ updateNow } = require('../desktop/windows-update.cjs')); }
  finally { Module._load = original; }
  await updateNow({ isDestroyed: () => false, setProgressBar() {} });
  assert.deepEqual(sequence, ['confirm', 'spawn', 'detach', 'quit']);
  assert.equal(handoff.PC_UPDATER_APP, executable);
  assert.equal(handoff.PC_UPDATER_VERSION, nextRelease.version);
  assert.equal(handoff.PC_UPDATER_SHA, digest);
  assert.deepEqual(await readFile(handoff.PC_UPDATER_FILE), installer);
  const code = Buffer.from(args.at(-1), 'base64').toString('utf16le');
  assert.match(code, /Wait-Process/);
  assert.match(code, /ComputeHash/);
  assert.match(code, /Start-Process -FilePath \$env:PC_UPDATER_FILE/);
});
