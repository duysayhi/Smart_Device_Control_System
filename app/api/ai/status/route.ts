import { aiSettings } from '@/lib/ai/provider';
import { isLocalSameOrigin } from '@/lib/android/agent/request-origin';
import { getSpeechSettings } from '@/lib/voice-controller/speech';
export async function GET(request: Request) {
  if (!isLocalSameOrigin(request)) return Response.json({ error: 'Origin không hợp lệ.' }, { status: 403 });
  try {
    const settings = aiSettings();
    let localServiceReady = false, localModelReady = false;
    try {
      const base = new URL(process.env.OLLAMA_BASE_URL ?? 'http://127.0.0.1:11434');
      if (settings.provider === 'local' && ['http:', 'https:'].includes(base.protocol) && !base.username && !base.password) {
        const response = await fetch(new URL('/api/tags', base), { signal: AbortSignal.timeout(1500), cache: 'no-store' });
        if (response.ok) {
          const data: unknown = await response.json();
          const models = data && typeof data === 'object' && 'models' in data && Array.isArray(data.models) ? data.models : [];
          const names = models.flatMap((model: unknown) => model && typeof model === 'object' && 'name' in model && typeof model.name === 'string' ? [model.name] : []);
          localServiceReady = true;
          localModelReady = names.includes(settings.localModel) || names.includes(`${settings.localModel}:latest`);
        }
      }
    } catch { /* Report unavailable local inference in status; do not block the dashboard. */ }
    const speech = getSpeechSettings();
    return Response.json({ application: 'phone-commander', ...settings, localServiceReady, localModelReady, speechModel: speech?.model ?? null,
      speechConfigured: Boolean(speech), speechProvider: speech?.provider ?? null, ios: { ready: false, status: 'NEEDS_DEVICE_SETUP',
        message: 'iPhone cần kiểm tra iOS, ký/cài WebDriverAgent và transport tương thích; chưa được kiểm thử.' },
      qualityTarget: 0.95, measuredAccuracy: null }, { headers: { 'Cache-Control': 'no-store' } });
  } catch { return Response.json({ error: 'AI_PROVIDER phải là gemini, local, openai hoặc hybrid.' }, { status: 503 }); }
}
