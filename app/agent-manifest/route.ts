// Web app manifest for the operator app: the Agent dashboard ("/") plus the console (/quan-tri).
// Installed, it opens in its own window like a desktop/phone app. The customer app keeps its own
// manifest (app/manifest.ts, scope /remote/).
export function GET() {
  return Response.json({
    id: '/',
    name: 'Phone Commander Agent',
    short_name: 'PC Agent',
    description: 'Điều khiển điện thoại bằng AI, quản lý thiết bị và phiên hỗ trợ.',
    lang: 'vi',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    display_override: ['window-controls-overlay', 'standalone'],
    orientation: 'any',
    theme_color: '#0b0c0f',
    background_color: '#0b0c0f',
    icons: [192, 512].map(size => ({ src: '/remote/app-icon?size=' + size, sizes: `${size}x${size}`, type: 'image/png', purpose: 'any' })),
    shortcuts: [
      { name: 'Điều phối AI', url: '/' },
      { name: 'Bảng quản trị', url: '/quan-tri' },
      { name: 'Thiết bị', url: '/remote#thiet-bi' },
    ],
  }, { headers: { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'public, max-age=3600' } });
}
