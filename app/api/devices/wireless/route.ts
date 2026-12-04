import { runAdb } from '@/lib/android/adb';
import { WirelessRequest, wirelessOperation } from '@/lib/android/wireless';
import { isLocalSameOrigin } from '@/lib/android/agent/request-origin';
import { discoverWirelessEndpoints, manageWireless, WirelessCommand, wirelessSnapshot } from '@/lib/android/wireless-manager';

const rate = globalThis as typeof globalThis & { wirelessRequests?: number[] };

export async function GET(request: Request) {
  if (!isLocalSameOrigin(request)) return Response.json({ error: 'Invalid local origin.' }, { status: 403 });
  try {
    const result = new URL(request.url).searchParams.get('discover') === '1'
      ? { discovered: await discoverWirelessEndpoints() }
      : await wirelessSnapshot();
    return Response.json({ success: true, ...result }, { headers: { 'Cache-Control': 'no-store' } });
  }
  catch (error) { return Response.json({ success: false, error: error instanceof Error ? error.message : 'Cannot read wireless connections.' }, { status: 503 }); }
}

export async function POST(request: Request) {
  if (!isLocalSameOrigin(request)) return Response.json({ error: 'Origin không hợp lệ.' }, { status: 403 });
  if (!request.headers.get('content-type')?.startsWith('application/json')) return Response.json({ error: 'Cần JSON.' }, { status: 415 });
  const text = await request.text();
  if (text.length > 2048) return Response.json({ error: 'Yêu cầu quá dài.' }, { status: 413 });
  const body = await Promise.resolve().then(() => JSON.parse(text)).catch(() => null);

  const localParsed = WirelessRequest.safeParse(body);
  if (localParsed.success) {
    try { return Response.json(await wirelessOperation(localParsed.data, runAdb), { headers: { 'Cache-Control': 'no-store' } }); }
    catch (error) { return Response.json({ error: error instanceof Error ? error.message : 'Kết nối thất bại.' }, { status: 502 }); }
  }

  const remoteParsed = WirelessCommand.safeParse(body);
  if (remoteParsed.success) {
    rate.wirelessRequests = (rate.wirelessRequests ?? []).filter(at => at > Date.now() - 60000);
    if (rate.wirelessRequests.length >= 8) return Response.json({ error: 'Connection request limit reached; wait one minute.' }, { status: 429 });
    rate.wirelessRequests.push(Date.now());
    try { return Response.json({ success: true, ...await manageWireless(remoteParsed.data) }); }
    catch (error) { return Response.json({ success: false, error: error instanceof Error ? error.message : 'Wireless connection failed.' }, { status: 409 }); }
  }

  return Response.json({ error: 'Cần IPv4 mạng riêng, cổng hợp lệ và mã ghép đôi 6 chữ số.' }, { status: 400 });
}
