import { ImageResponse } from 'next/og';

export function GET(request: Request) {
  const size = new URL(request.url).searchParams.get('size') === '192' ? 192 : 512;
  return new ImageResponse(
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%', background: '#070a13' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '58%', height: '68%', background: '#4a68fa',
        border: `${size / 24}px solid #ffe063`, color: '#070a13' }}>
        <div style={{ display: 'flex', color: '#ffe063', fontSize: size / 4, fontWeight: 800 }}>PC</div>
      </div>
    </div>,
    { width: size, height: size, headers: { 'Cache-Control': 'public, max-age=86400' } },
  );
}
