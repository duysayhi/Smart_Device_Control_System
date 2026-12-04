const appId = 'app.phonecommander.companion';
const releaseStore = 'gogujignnfempl3f.public.blob.vercel-storage.com';

export type AndroidReleasePlatform = 'apk' | 'limited' | 'play';

export function androidCompanionRelease(
  raw = process.env.ANDROID_COMPANION_RELEASE_URL,
  limited = process.env.ANDROID_COMPANION_LIMITED_DISTRIBUTION === '1',
): { url: URL; platform: AndroidReleasePlatform } | null {
  if (!raw) return null;
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash) return null;
    const play = url.hostname === 'play.google.com' && url.pathname === '/store/apps/details' &&
      url.searchParams.getAll('id').length === 1 && url.searchParams.get('id') === appId;
    if (play) return { url, platform: 'play' };
    if (url.hostname === releaseStore && !url.search &&
        /^\/releases\/Phone-Commander-Android-\d+\.\d+\.\d+-Full\.apk$/.test(url.pathname)) {
      return { url, platform: limited ? 'limited' : 'apk' };
    }
  } catch { /* A malformed release URL keeps the browser receiver link available. */ }
  return null;
}
