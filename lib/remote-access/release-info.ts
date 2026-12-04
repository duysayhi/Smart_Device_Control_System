import { createPublicKey, verify } from 'node:crypto';
import updateManifest from '@/public/agent-update.json';
import { androidCompanionRelease } from './android-release';

// Public half of the update-signing key, as bundled in the Agent (desktop/update-key.cjs; that
// folder is not deployed, so the value is repeated here and a test keeps the two equal).
export const updatePublicKey = 'MCowBQYDK2VwAyEAnyXU/YRoyfJ92zFRwz8xDOOBtUwEDhfO/65Em6LdjNY=';
const releaseBase = 'https://github.com/thanhhandsome-max/phone-commander-downloads/releases/download';

/** What customers can download now: the signed Windows update channel and the Android release config. */
export function releaseInfo() {
  let windows: { version: string; bytes: number; sha256: string; url: string; signed: boolean } | null = null;
  try {
    const payload = Buffer.from(updateManifest.payload, 'base64url');
    const { version, bytes, sha256 } = JSON.parse(payload.toString('utf8')) as { version: string; bytes: number; sha256: string };
    const key = createPublicKey({ key: Buffer.from(updatePublicKey, 'base64'), type: 'spki', format: 'der' });
    const signed = verify(null, payload, key, Buffer.from(updateManifest.signature, 'base64url'));
    windows = { version, bytes, sha256, signed, url: `${releaseBase}/v${version}/Phone-Commander-${version}-Setup.exe` };
  } catch { /* shown as unreadable in the admin page */ }
  const android = androidCompanionRelease();
  return { windows, android: android ? { url: android.url.href, platform: android.platform } : null };
}
