// Cloud providers: Gemini (intent JSON) and Groq whisper-large-v3-turbo (speech -> text).
// Keys are read from the environment or the project's .env.local; they are never written to code or logs,
// and are sent as HTTP headers only (never in URLs).
import fs from 'node:fs';
import path from 'node:path';
import type { LlmClient, LlmOptions } from './voice-intent-parser.ts';

export function readSecret(name: string): string | undefined {
  const fromEnv = process.env[name]?.trim();
  if (fromEnv) return fromEnv;
  try {
    for (const line of fs.readFileSync(path.join(process.cwd(), '.env.local'), 'utf8').split(/\r?\n/)) {
      const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
      if (m && m[1] === name && m[2] && !m[2].startsWith('#')) return m[2].replace(/^["']|["']$/g, '');
    }
  } catch { /* no .env.local */ }
}

export class GeminiHttpError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(status === 429 ? 'Gemini đang giới hạn lượt gọi. Thử lại sau hoặc kiểm tra hạn mức API.' :
      status === 401 || status === 403 ? 'Gemini từ chối khóa API. Kiểm tra quyền của GEMINI_API_KEY trên máy chủ.' :
      status === 404 ? 'Model Gemini không khả dụng với khóa này. Kiểm tra GEMINI_MODEL.' : `Gemini trả HTTP ${status}.`);
    this.status = status;
  }
}

export class GeminiClient implements LlmClient {
  readonly model: string; private readonly key?: string; private readonly timeoutMs: number;
  private readonly fetcher: typeof fetch;
  constructor(o: { apiKey?: string; model?: string; timeoutMs?: number; fetcher?: typeof fetch } = {}) {
    this.key = o.apiKey ?? readSecret('GEMINI_API_KEY') ?? readSecret('GOOGLE_API_KEY');
    this.model = o.model ?? readSecret('GEMINI_MODEL') ?? 'gemini-3.5-flash-lite';
    // Multi-step plans with screen context can take Gemini longer than 30 s; GEMINI_TIMEOUT_MS raises it.
    const configured = Number(process.env.GEMINI_TIMEOUT_MS);
    this.timeoutMs = o.timeoutMs ?? (Number.isFinite(configured) && configured >= 5000 ? Math.min(configured, 180000) : 30000);
    this.fetcher = o.fetcher ?? fetch;
  }
  get isConfigured() { return !!this.key; }
  async complete(system: string, user: string, options?: LlmOptions): Promise<string> {
    if (!this.key) throw new Error('Chưa cấu hình GEMINI_API_KEY trên máy chủ.');
    if (!/^[A-Za-z0-9][A-Za-z0-9.-]*$/.test(this.model)) throw new Error('GEMINI_MODEL không hợp lệ.');
    const timeout = AbortSignal.timeout(this.timeoutMs);
    const signal = options?.signal ? AbortSignal.any([timeout, options.signal]) : timeout;
    const thinkingConfig = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'].includes(this.model) ? { thinkingLevel: 'minimal' } :
      this.model === 'gemini-3.8-flash' ? { thinkingLevel: 'low' } : undefined;
    const userParts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [{ text: user }];
    if (options?.image) {
      userParts.push({ inlineData: { mimeType: options.image.mimeType, data: options.image.data } });
    }
    if (options?.audio) userParts.push({ inlineData: options.audio });
    const payload = JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: userParts }],
      generationConfig: { responseMimeType: 'application/json', thinkingConfig, responseJsonSchema: options?.schema,
        temperature: options?.audio ? 0 : undefined,
        maxOutputTokens: Math.max(512, options?.numPredict ?? 1024) },
    });
    let res!: Response;
    for (let attempt = 0; attempt < 3; attempt++) {
      res = await this.fetcher(`https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent`, {
        method: 'POST', signal,
        headers: { 'content-type': 'application/json', 'x-goog-api-key': this.key },
        body: payload,
      });
      if (res.ok || (res.status !== 502 && res.status !== 503) || attempt === 2) break;
      await res.body?.cancel();
      await new Promise((r) => setTimeout(r, attempt === 0 ? 900 : 1800));
    }
    if (!res.ok) { await res.body?.cancel(); throw new GeminiHttpError(res.status); }
    const data = await res.json() as { candidates?: Array<{ finishReason?: string; content?: { parts?: Array<{ text?: string; thought?: boolean }> } }> };
    const candidate = data.candidates?.[0];
    const output = candidate?.content?.parts?.filter(part => !part.thought).map(part => part.text ?? '').join('') ?? '';
    if (!output || candidate?.finishReason && candidate.finishReason !== 'STOP') throw new Error('Gemini chưa trả về kế hoạch hoàn chỉnh.');
    return output;
  }
}

export class GroqWhisperClient {
  readonly model: string; private readonly key?: string; private readonly timeoutMs: number;
  constructor(o: { apiKey?: string; model?: string; timeoutMs?: number } = {}) {
    this.key = o.apiKey ?? readSecret('GROQ_API_KEY');
    this.model = o.model ?? 'whisper-large-v3-turbo';
    this.timeoutMs = o.timeoutMs ?? 30000;
  }
  get isConfigured() { return !!this.key; }
  /** Transcribe an audio file (wav/mp3/m4a/webm/ogg/flac). Vietnamese by default. */
  async transcribe(audio: Uint8Array, filename = 'speech.wav', language = 'vi'): Promise<string> {
    if (!this.key) throw new Error('GROQ_API_KEY is not set (put it in .env.local)');
    const form = new FormData();
    form.append('file', new Blob([audio as BlobPart]), filename);
    form.append('model', this.model);
    form.append('language', language);
    form.append('response_format', 'json');
    form.append('temperature', '0');
    const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST', body: form, signal: AbortSignal.timeout(this.timeoutMs), headers: { authorization: `Bearer ${this.key}` },
    });
    if (!res.ok) throw new Error(`Groq HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return String(((await res.json()) as any).text ?? '').trim();
  }
}
