import { aiSettings } from '@/lib/ai/provider';
import { isLocalSameOrigin } from '@/lib/android/agent/request-origin';
export async function GET(request: Request) {
  if (!isLocalSameOrigin(request)) return Response.json({ error: 'Origin không hợp lệ.' }, { status: 403 });
  try {
    return Response.json({ application: 'phone-commander', ...aiSettings(), speechModel: process.env.OPENAI_TRANSCRIBE_MODEL ?? 'gpt-transcribe',
      speechConfigured: Boolean(process.env.OPENAI_API_KEY), ios: { ready: false, status: 'NEEDS_DEVICE_SETUP',
        message: 'iPhone cần kiểm tra iOS, ký/cài WebDriverAgent và transport tương thích; chưa được kiểm thử.' },
      qualityTarget: 0.95, measuredAccuracy: null }, { headers: { 'Cache-Control': 'no-store' } });
  } catch { return Response.json({ error: 'AI_PROVIDER phải là local, openai hoặc hybrid.' }, { status: 503 }); }
}
