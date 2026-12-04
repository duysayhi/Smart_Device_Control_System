const { createHash, createPublicKey, verify } = require('node:crypto');
const { createWriteStream } = require('node:fs');
const { mkdir, mkdtemp, rm, rmdir } = require('node:fs/promises');
const { join } = require('node:path');
const { Readable, Transform } = require('node:stream');
const { pipeline } = require('node:stream/promises');

const channel = 'https://phone-commander-uat.vercel.app/agent-update.json';
const releaseBase = 'https://github.com/thanhhandsome-max/phone-commander-downloads/releases/download';
const assetHosts = new Set(['github.com', 'release-assets.githubusercontent.com', 'objects.githubusercontent.com']);
const versionPattern = /^(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,3})$/;
const limit = 900_000_000;

function isNewer(current, available) {
  if (!versionPattern.test(current) || !versionPattern.test(available)) return false;
  const left = current.split('.').map(Number), right = available.split('.').map(Number);
  const difference = right.map((part, index) => part - left[index]).find(value => value !== 0);
  return (difference ?? 0) > 0;
}

function verifyManifest(envelope, publicKeyDer) {
  const { payload, signature } = envelope ?? {};
  if (typeof payload !== 'string' || !/^[\w-]{1,2048}$/.test(payload) ||
      typeof signature !== 'string' || !/^[\w-]{86}$/.test(signature)) {
    throw Error('Thông tin bản cập nhật không hợp lệ.');
  }
  const data = Buffer.from(payload, 'base64url');
  const key = createPublicKey({ key: Buffer.from(publicKeyDer, 'base64'), type: 'spki', format: 'der' });
  if (!verify(null, data, key, Buffer.from(signature, 'base64url'))) {
    throw Error('Chữ ký bản cập nhật không khớp.');
  }
  const update = JSON.parse(data.toString('utf8'));
  if (typeof update?.version !== 'string' || !versionPattern.test(update.version) ||
      typeof update.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(update.sha256) ||
      !Number.isSafeInteger(update.bytes) || update.bytes < 1 || update.bytes > limit) {
    throw Error('Thông tin bộ cài đã ký không hợp lệ.');
  }
  return { version: update.version, sha256: update.sha256, bytes: update.bytes };
}

async function loadManifest(publicKeyDer, fetcher = fetch) {
  const response = await fetcher(channel, {
    signal: AbortSignal.timeout(12000), redirect: 'error', cache: 'no-store',
  });
  if (!response.ok || !response.body) throw Error('Không tải được thông tin cập nhật của Agent.');
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > 4096) throw Error('Thông tin cập nhật vượt giới hạn.');
    chunks.push(chunk);
  }
  return verifyManifest(JSON.parse(Buffer.concat(chunks).toString('utf8')), publicKeyDer);
}

async function readInstaller(version, signal, fetcher) {
  let url = new URL(`${releaseBase}/v${version}/Phone-Commander-${version}-Setup.exe`);
  for (let hop = 0; hop < 5; hop++) {
    if (url.protocol !== 'https:' || url.port || url.username || url.password || !assetHosts.has(url.hostname)) {
      throw Error('Máy chủ tải bộ cài không hợp lệ.');
    }
    const response = await fetcher(url, { redirect: 'manual', signal });
    if (response.status === 200 && response.body) return response.body;
    await response.body?.cancel();
    const location = response.headers.get('location');
    if (response.status < 300 || response.status >= 400 || !location) break;
    url = new URL(location, url);
  }
  throw Error('Không tải được bộ cài cập nhật.');
}

async function downloadInstaller(update, destinationRoot, progress, fetcher = fetch) {
  await mkdir(destinationRoot, { recursive: true });
  const directory = await mkdtemp(join(destinationRoot, 'download-'));
  const file = join(directory, 'Phone-Commander-Setup.exe');
  try {
    const signal = AbortSignal.timeout(15 * 60_000);
    const body = await readInstaller(update.version, signal, fetcher);
    const sha = createHash('sha256');
    let bytes = 0;
    const measured = new Transform({
      transform(chunk, _encoding, done) {
        bytes += chunk.length;
        if (bytes > update.bytes) return done(Error('Bộ cài vượt kích thước đã ký.'));
        sha.update(chunk);
        progress?.(bytes / update.bytes);
        done(null, chunk);
      },
    });
    await pipeline(Readable.fromWeb(body), measured, createWriteStream(file, { flags: 'wx' }), { signal });
    if (bytes !== update.bytes || sha.digest('hex') !== update.sha256) {
      throw Error('Mã SHA-256 của bộ cài không khớp.');
    }
    return file;
  } catch (cause) {
    await rm(file, { force: true });
    await rmdir(directory).catch(() => undefined);
    throw cause;
  }
}

module.exports = { isNewer, verifyManifest, loadManifest, downloadInstaller };
