const { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, sign } = require('node:crypto');
const { createReadStream } = require('node:fs');
const { stat, writeFile } = require('node:fs/promises');
const { join } = require('node:path');

async function main() {
  if (process.argv.includes('--generate')) {
    const pair = generateKeyPairSync('ed25519');
    process.stdout.write(JSON.stringify({
      privateKey: pair.privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64'),
      publicKey: pair.publicKey.export({ type: 'spki', format: 'der' }).toString('base64'),
    }));
    return;
  }
  process.stdin.setEncoding('utf8');
  let input = '';
  for await (const chunk of process.stdin) input += chunk;
  const key = createPrivateKey({ key: Buffer.from(input.trim(), 'base64'), type: 'pkcs8', format: 'der' });
  const publicKey = createPublicKey(key).export({ type: 'spki', format: 'der' }).toString('base64');
  if (publicKey !== require('../desktop/update-key.cjs')) throw Error('Khóa ký không khớp với khóa đã đóng gói trong Agent.');
  const { version } = require('../desktop/package.json');
  const file = join(__dirname, '../dist', `Phone-Commander-${version}-Setup.exe`);
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  const sha256 = hash.digest('hex');
  const payload = Buffer.from(JSON.stringify({ version, bytes: (await stat(file)).size, sha256 }));
  const manifest = { payload: payload.toString('base64url'), signature: sign(null, payload, key).toString('base64url') };
  await writeFile(join(__dirname, '../public/agent-update.json'), JSON.stringify(manifest) + '\n', 'utf8');
  console.log(JSON.stringify({ version, sha256, manifest: 'public/agent-update.json' }));
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
