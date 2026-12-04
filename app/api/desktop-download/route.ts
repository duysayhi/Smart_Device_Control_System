import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { NextResponse } from 'next/server';
import { windowsStoreProductUrl } from '@/lib/remote-access/windows-store';
import updateManifest from '@/public/agent-update.json';

// One source of truth: the installer offered for download is the version named in the signed
// update channel (public/agent-update.json, written by scripts/sign-desktop-update.cjs). A version
// typed here separately drifted to an unpublished release (GitHub 404) while the channel stayed on
// an older, published one.
function publishedVersion(): string {
  try {
    const { version } = JSON.parse(Buffer.from(updateManifest.payload, 'base64url').toString('utf8')) as { version?: unknown };
    if (typeof version === 'string' && /^\d+\.\d+\.\d+$/.test(version)) return version;
  } catch { /* fall through */ }
  throw new Error('agent-update.json has no valid version');
}

const INSTALLER_VERSION = publishedVersion();
const INSTALLER_FILE = `Phone-Commander-${INSTALLER_VERSION}-Setup.exe`;
const UAT_INSTALLER_URL =
  `https://github.com/thanhhandsome-max/phone-commander-downloads/releases/download/v${INSTALLER_VERSION}/${INSTALLER_FILE}`;

export async function GET() {
  const storeUrl = windowsStoreProductUrl();
  if (storeUrl) return NextResponse.redirect(storeUrl, { status: 302, headers: { 'Cache-Control': 'no-store' } });

  const isUat = process.env.VERCEL === '1' &&
    process.env.REMOTE_APP_ORIGIN === 'https://phone-commander-uat.vercel.app';
  const remoteUrl = isUat ? UAT_INSTALLER_URL : process.env.DESKTOP_INSTALLER_URL?.trim();
  if (remoteUrl && /^https:\/\//i.test(remoteUrl)) {
    return NextResponse.redirect(remoteUrl, { status: 302, headers: { 'Cache-Control': 'no-store' } });
  }

  const localPath = join(/*turbopackIgnore: true*/ process.cwd(), 'dist', INSTALLER_FILE);
  try {
    const info = await stat(localPath);
    const stream = Readable.toWeb(createReadStream(localPath)) as ReadableStream;
    return new NextResponse(stream, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.microsoft.portable-executable',
        'Content-Length': String(info.size),
        'Content-Disposition': `attachment; filename="${INSTALLER_FILE}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return NextResponse.json(
      {
        error:
          'Chưa cấu hình DESKTOP_INSTALLER_URL trên bản cloud. Bạn có thể cài trực tiếp dưới dạng App từ trình duyệt (Cài app) hoặc tải từ máy cục bộ.',
      },
      { status: 404 },
    );
  }
}
