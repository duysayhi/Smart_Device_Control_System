// Web app manifest for the customer app (/remote/phone). Served as a route rather than app/manifest.ts,
// because that file convention is linked from every page and would hide the operator app's manifest.
export function GET() {
  return Response.json({
    id: '/remote/phone',
    name: 'Phone Commander · Nhận hỗ trợ',
    short_name: 'PC Hỗ trợ',
    description: 'Ghép thiết bị, xác nhận và dừng phiên hỗ trợ.',
    lang: 'vi',
    start_url: '/remote/phone',
    scope: '/remote/',
    display: 'standalone',
    theme_color: '#090d16',
    background_color: '#090d16',
    icons: [192, 512].map(size => ({ src: '/remote/app-icon?size=' + size, sizes: size + 'x' + size, type: 'image/png' })),
  }, { headers: { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'public, max-age=3600' } });
}
