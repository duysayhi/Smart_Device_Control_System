import { isLocalSameOrigin } from '@/lib/android/agent/request-origin';
import { isValidWdaPort, listWdaPorts } from '@/lib/voice-controller/wda-registry';

export async function GET(request: Request, context: { params: Promise<{ port: string }> }) {
  if (!isLocalSameOrigin(request)) {
    return Response.json({ error: 'Origin không hợp lệ.' }, { status: 403 });
  }
  const port = Number((await context.params).port);
  if (!isValidWdaPort(port)) {
    return Response.json({ error: 'Cổng WDA không hợp lệ.' }, { status: 400 });
  }
  const registered = await listWdaPorts();
  if (!registered.includes(port)) {
    return Response.json({ error: `Cổng WDA :${port} chưa được đăng ký.` }, { status: 404 });
  }

  try {
    const res = await fetch(`http://127.0.0.1:${port}/screenshot`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      return Response.json({ error: `WDA trả HTTP ${res.status} khi chụp màn hình.` }, { status: 502 });
    }
    const payload = (await res.json()) as { value?: string };
    if (!payload.value) {
      return Response.json({ error: 'WDA không trả về dữ liệu ảnh PNG.' }, { status: 502 });
    }
    const png = Buffer.from(payload.value, 'base64');
    return new Response(png, {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : 'Không kết nối được tới WDA local.' },
      { status: 503 },
    );
  }
}
