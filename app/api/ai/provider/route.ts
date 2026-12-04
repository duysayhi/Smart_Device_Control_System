import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { isLocalMutation, isLocalSameOrigin } from '@/lib/android/agent/request-origin';
import { getSessionUser } from '@/lib/app-db/auth';
import {
  createActiveLlmClient,
  getActiveLlmConfig,
  LLM_PROVIDER_CATALOG,
  maskApiKey,
  resetActiveLlmConfig,
  resolveModelCapabilities,
  saveActiveLlmConfig,
  type LlmProviderId,
} from '@/lib/voice-controller/llm-providers';
import { readSecret } from '@/lib/voice-controller/cloud';

const saveSchema = z.object({
  action: z.enum(['save', 'test', 'reset']),
  provider: z.enum(['gemini', 'openai', 'anthropic', 'openrouter', 'groq', 'custom']).optional(),
  model: z.string().trim().max(120).optional(),
  apiKey: z.string().max(300).optional(),
  baseUrl: z.string().trim().max(300).optional(),
});

function isAllowedOrigin(request: NextRequest, mutation: boolean): boolean {
  if (process.env.VERCEL === '1') {
    const host = request.headers.get('host');
    const origin = request.headers.get('origin');
    if (!origin) return !mutation;
    try {
      const parsed = new URL(origin);
      return parsed.protocol === 'https:' && parsed.host === host;
    } catch {
      return false;
    }
  }
  return mutation ? isLocalMutation(request) : isLocalSameOrigin(request);
}

export async function GET(request: NextRequest) {
  if (!isAllowedOrigin(request, false)) {
    return Response.json({ error: 'Origin không hợp lệ.' }, { status: 403 });
  }
  const session = await getSessionUser(request).catch(() => null);
  if (process.env.VERCEL === '1' && !session) {
    return Response.json({ error: 'Vui lòng đăng nhập để xem cấu hình mô hình AI.' }, { status: 401 });
  }

  const active = getActiveLlmConfig();
  const client = createActiveLlmClient();
  const caps = resolveModelCapabilities(active.provider, active.model);
  const serverGeminiAvailable = Boolean(readSecret('GEMINI_API_KEY') || readSecret('GOOGLE_API_KEY'));

  return Response.json(
    {
      active: {
        provider: active.provider,
        model: active.model,
        baseUrl: active.baseUrl,
        hasCustomKey: Boolean(active.apiKey),
        maskedKey: maskApiKey(active.apiKey),
        isConfigured: client.isConfigured,
        supportsVision: caps.supportsVision,
        supportsJson: caps.supportsJson,
        usingServerDefaultGemini: active.provider === 'gemini' && !active.apiKey && serverGeminiAvailable,
      },
      authenticated: Boolean(session),
      serverGeminiAvailable,
      providers: LLM_PROVIDER_CATALOG,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

export async function POST(request: NextRequest) {
  if (!isAllowedOrigin(request, true)) {
    return Response.json({ error: 'Origin không hợp lệ.' }, { status: 403 });
  }

  const session = await getSessionUser(request).catch(() => null);
  if (!session) {
    return Response.json(
      { error: 'Cần đăng nhập tài khoản trước khi thay đổi hoặc kiểm tra cấu hình mô hình AI (BYOK).' },
      { status: 401 },
    );
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return Response.json({ error: 'JSON không hợp lệ.' }, { status: 400 });
  }

  const parsed = saveSchema.safeParse(raw);
  if (!parsed.success) {
    return Response.json({ error: 'Tham số cấu hình LLM không hợp lệ.' }, { status: 400 });
  }

  const { action, provider, model, apiKey, baseUrl } = parsed.data;

  if (action === 'reset') {
    const fresh = resetActiveLlmConfig();
    const caps = resolveModelCapabilities(fresh.provider, fresh.model);
    return Response.json({
      ok: true,
      message: 'Đã khôi phục về Google Gemini mặc định của hệ thống.',
      active: {
        provider: fresh.provider,
        model: fresh.model,
        baseUrl: fresh.baseUrl,
        hasCustomKey: false,
        maskedKey: null,
        supportsVision: caps.supportsVision,
        supportsJson: caps.supportsJson,
      },
    });
  }

  if (action === 'save') {
    try {
      const targetProvider = (provider ?? getActiveLlmConfig().provider) as LlmProviderId;
      const saved = saveActiveLlmConfig({
        provider: targetProvider,
        model: model ?? '',
        apiKey,
        baseUrl,
      });
      const client = createActiveLlmClient();
      const caps = resolveModelCapabilities(saved.provider, saved.model);
      return Response.json({
        ok: true,
        message: `Đã chuyển bộ não AI sang ${saved.provider.toUpperCase()} · ${saved.model}.`,
        active: {
          provider: saved.provider,
          model: saved.model,
          baseUrl: saved.baseUrl,
          hasCustomKey: Boolean(saved.apiKey),
          maskedKey: maskApiKey(saved.apiKey),
          isConfigured: client.isConfigured,
          supportsVision: caps.supportsVision,
          supportsJson: caps.supportsJson,
        },
      });
    } catch (err) {
      return Response.json(
        { error: err instanceof Error ? err.message : 'Cấu hình endpoint không hợp lệ.' },
        { status: 400 },
      );
    }
  }

  // action === 'test' — reuses saved key automatically when provider unchanged and apiKey blank
  const startedAt = Date.now();
  try {
    const testClient = createActiveLlmClient(
      provider
        ? {
            provider,
            model: model || undefined,
            apiKey: apiKey !== undefined && apiKey.trim() ? apiKey.trim() : undefined,
            baseUrl: baseUrl || undefined,
          }
        : undefined,
    );
    const out = await testClient.complete(
      'You are a connectivity probe. Return JSON {"ok": true, "pong": "ready"}.',
      'Ping',
      { numPredict: 64 },
    );
    const latencyMs = Date.now() - startedAt;
    return Response.json({
      ok: true,
      latencyMs,
      model: testClient.model,
      supportsVision: testClient.supportsVision,
      supportsJson: testClient.supportsJson,
      preview: out.slice(0, 120),
      message: `Kết nối thành công tới ${testClient.model} (${latencyMs} ms).`,
    });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        latencyMs: Date.now() - startedAt,
        error: err instanceof Error ? err.message : 'Kiểm tra kết nối LLM thất bại.',
      },
      { status: 502 },
    );
  }
}
