import { runAdb } from '@/lib/android/adb';
import { WirelessRequest, wirelessOperation } from '@/lib/android/wireless';
import { isLocalSameOrigin } from '@/lib/android/agent/request-origin';

export async function POST(request: Request) {
  if (!isLocalSameOrigin(request)) return Response.json({ error: 'Origin không hợp lệ.' }, { status: 403 });
  if (!request.headers.get('content-type')?.startsWith('application/json')) return Response.json({ error: 'Cần JSON.' }, { status: 415 });
  const text = await request.text();
  if (text.length > 2048) return Response.json({ error: 'Yêu cầu quá dài.' }, { status: 413 });
  const parsed = WirelessRequest.safeParse(await Promise.resolve().then(() => JSON.parse(text)).catch(() => null));
  if (!parsed.success) return Response.json({ error: 'Cần IPv4 mạng riêng, cổng hợp lệ và mã ghép đôi 6 chữ số.' }, { status: 400 });
  try { return Response.json(await wirelessOperation(parsed.data, runAdb), { headers: { 'Cache-Control': 'no-store' } }); }
  catch (error) { return Response.json({ error: error instanceof Error ? error.message : 'Kết nối thất bại.' }, { status: 502 }); }
}
