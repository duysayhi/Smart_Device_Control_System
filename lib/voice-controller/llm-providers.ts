import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { LlmClient, LlmOptions } from './voice-intent-parser.ts';
import { GeminiClient, readSecret } from './cloud.ts';

export type LlmProviderId = 'gemini' | 'openai' | 'anthropic' | 'openrouter' | 'groq' | 'custom';

export interface LlmModelSpec {
  id: string;
  supportsVision: boolean;
  supportsJson: boolean;
}

export interface LlmProviderConfig {
  provider: LlmProviderId;
  model: string;
  apiKey?: string;
  baseUrl?: string;
}

export interface LlmProviderPreset {
  id: LlmProviderId;
  name: string;
  badge: string;
  defaultModel: string;
  officialBaseUrl: string;
  defaultBaseUrl: string;
  supportsVision: boolean;
  requiresKey: boolean;
  models: string[];
  modelSpecs: LlmModelSpec[];
  note: string;
}

const CATALOG_SPECS: Record<LlmProviderId, LlmModelSpec[]> = {
  gemini: [
    { id: 'gemini-3.5-flash-lite', supportsVision: true, supportsJson: true },
    { id: 'gemini-2.5-flash', supportsVision: true, supportsJson: true },
    { id: 'gemini-2.5-pro', supportsVision: true, supportsJson: true },
    { id: 'gemini-3.8-flash', supportsVision: true, supportsJson: true },
  ],
  openai: [
    { id: 'gpt-4o-mini', supportsVision: true, supportsJson: true },
    { id: 'gpt-4o', supportsVision: true, supportsJson: true },
    { id: 'gpt-4.1-mini', supportsVision: true, supportsJson: true },
    { id: 'gpt-4.1', supportsVision: true, supportsJson: true },
    { id: 'o4-mini', supportsVision: true, supportsJson: true },
  ],
  anthropic: [
    { id: 'claude-sonnet-4-20250514', supportsVision: true, supportsJson: true },
    { id: 'claude-3-7-sonnet-latest', supportsVision: true, supportsJson: true },
    { id: 'claude-3-5-haiku-latest', supportsVision: false, supportsJson: true },
  ],
  openrouter: [
    { id: 'openai/gpt-4o-mini', supportsVision: true, supportsJson: true },
    { id: 'anthropic/claude-3.5-sonnet', supportsVision: true, supportsJson: true },
    { id: 'google/gemini-2.5-flash', supportsVision: true, supportsJson: true },
    { id: 'deepseek/deepseek-chat-v3-0324', supportsVision: false, supportsJson: true },
    { id: 'qwen/qwen-2.5-vl-72b-instruct', supportsVision: true, supportsJson: true },
  ],
  groq: [
    { id: 'meta-llama/llama-4-scout-17b-16e-instruct', supportsVision: true, supportsJson: true },
    { id: 'llama-3.3-70b-versatile', supportsVision: false, supportsJson: true },
  ],
  custom: [
    { id: 'qwen2.5vl:7b', supportsVision: true, supportsJson: true },
    { id: 'llama3.2-vision', supportsVision: true, supportsJson: true },
    { id: 'qwen2.5:7b', supportsVision: false, supportsJson: true },
    { id: 'deepseek-r1:8b', supportsVision: false, supportsJson: false },
  ],
};

export const LLM_PROVIDER_CATALOG: readonly LlmProviderPreset[] = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    badge: 'Mặc định',
    defaultModel: 'gemini-3.5-flash-lite',
    officialBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    supportsVision: true,
    requiresKey: false,
    models: CATALOG_SPECS.gemini.map((m) => m.id),
    modelSpecs: CATALOG_SPECS.gemini,
    note: 'Để trống API Key sẽ dùng tự động khóa Gemini mặc định của hệ thống. Endpoint chính thức được cố định.',
  },
  {
    id: 'openai',
    name: 'OpenAI (GPT)',
    badge: 'Cloud',
    defaultModel: 'gpt-4o-mini',
    officialBaseUrl: 'https://api.openai.com/v1',
    defaultBaseUrl: 'https://api.openai.com/v1',
    supportsVision: true,
    requiresKey: true,
    models: CATALOG_SPECS.openai.map((m) => m.id),
    modelSpecs: CATALOG_SPECS.openai,
    note: 'Hỗ trợ JSON mode & Vision đa phương thức trực tiếp. Endpoint chính thức được cố định.',
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude',
    badge: 'Cloud',
    defaultModel: 'claude-sonnet-4-20250514',
    officialBaseUrl: 'https://api.anthropic.com/v1',
    defaultBaseUrl: 'https://api.anthropic.com/v1',
    supportsVision: true,
    requiresKey: true,
    models: CATALOG_SPECS.anthropic.map((m) => m.id),
    modelSpecs: CATALOG_SPECS.anthropic,
    note: 'Claude Sonnet hỗ trợ Vision + JSON; Haiku 3.5 chỉ nhận văn bản (XML).',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter (300+ Models)',
    badge: 'Aggregator',
    defaultModel: 'openai/gpt-4o-mini',
    officialBaseUrl: 'https://openrouter.ai/api/v1',
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    supportsVision: true,
    requiresKey: true,
    models: CATALOG_SPECS.openrouter.map((m) => m.id),
    modelSpecs: CATALOG_SPECS.openrouter,
    note: '1 khóa để đổi qua GPT, Claude, DeepSeek (text-only), Qwen-VL… Endpoint chính thức được cố định.',
  },
  {
    id: 'groq',
    name: 'Groq (Ultra-Fast)',
    badge: 'Fast',
    defaultModel: 'meta-llama/llama-4-scout-17b-16e-instruct',
    officialBaseUrl: 'https://api.groq.com/openai/v1',
    defaultBaseUrl: 'https://api.groq.com/openai/v1',
    supportsVision: true,
    requiresKey: true,
    models: CATALOG_SPECS.groq.map((m) => m.id),
    modelSpecs: CATALOG_SPECS.groq,
    note: 'Llama 4 Scout hỗ trợ Vision + JSON; Llama 3.3 70B chỉ nhận văn bản (dùng XML khi recovery).',
  },
  {
    id: 'custom',
    name: 'Ollama / Local / Custom OpenAI',
    badge: 'Self-Host',
    defaultModel: 'qwen2.5vl:7b',
    officialBaseUrl: 'http://127.0.0.1:11434/v1',
    defaultBaseUrl: 'http://127.0.0.1:11434/v1',
    supportsVision: true,
    requiresKey: false,
    models: CATALOG_SPECS.custom.map((m) => m.id),
    modelSpecs: CATALOG_SPECS.custom,
    note: 'Chỉ cho phép endpoint cục bộ (127.0.0.1 / localhost) hoặc host HTTPS đã duyệt trong ALLOWED_CUSTOM_LLM_HOSTS.',
  },
];

export function resolveModelCapabilities(provider: LlmProviderId, model: string): { supportsVision: boolean; supportsJson: boolean } {
  const specs = CATALOG_SPECS[provider] ?? [];
  const exact = specs.find((m) => m.id === model);
  if (exact) return { supportsVision: exact.supportsVision, supportsJson: exact.supportsJson };
  const lower = model.toLowerCase();
  const inferredVision =
    provider === 'gemini' ||
    /(vision|-vl|vl:|gpt-4o|gpt-4\.1|o4-mini|claude-3-7|claude-sonnet-4|claude-3\.5-sonnet|llama-4-scout|llava)/i.test(lower);
  return { supportsVision: inferredVision, supportsJson: true };
}

export function validateCustomBaseUrl(rawUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Custom Base URL không hợp lệ.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Custom Base URL không được chứa thông tin đăng nhập trong URL.');
  }
  const host = parsed.hostname.toLowerCase();
  const isLoopback = host === '127.0.0.1' || host === 'localhost' || host === '::1';
  if (isLoopback) {
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('Endpoint cục bộ chỉ hỗ trợ HTTP hoặc HTTPS.');
    }
    return parsed.toString().replace(/\/+$/, '');
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('Custom Base URL ngoài máy cục bộ bắt buộc dùng HTTPS và nằm trong ALLOWED_CUSTOM_LLM_HOSTS.');
  }
  const approvedHosts = (process.env.ALLOWED_CUSTOM_LLM_HOSTS || '')
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  if (!approvedHosts.includes(host)) {
    throw new Error(`Host '${host}' chưa được duyệt trong ALLOWED_CUSTOM_LLM_HOSTS.`);
  }
  return parsed.toString().replace(/\/+$/, '');
}

export function resolveSafeBaseUrl(provider: LlmProviderId, requested?: string): string {
  const preset = LLM_PROVIDER_CATALOG.find((p) => p.id === provider) ?? LLM_PROVIDER_CATALOG[0];
  if (provider !== 'custom') {
    // Built-in providers ALWAYS pin to official HTTPS endpoints to prevent API key exfiltration
    return preset.officialBaseUrl;
  }
  return validateCustomBaseUrl(requested?.trim() || preset.officialBaseUrl);
}

// --- Encrypted Secret Store (AES-256-GCM) with transparent plaintext migration ---

const ENC_PREFIX = 'enc:v1:';

function getStorageDir(): string {
  if (process.env.LLM_CONFIG_DIR?.trim()) return process.env.LLM_CONFIG_DIR.trim();
  return process.env.VERCEL ? '/tmp' : path.join(process.cwd(), 'data');
}

function configFilePath(): string {
  return path.join(getStorageDir(), 'llm-provider-config.json');
}

function getMasterKey(): Buffer {
  const fromEnv = process.env.LLM_SECRET_ENCRYPTION_KEY?.trim() || process.env.AUTH_SECRET?.trim();
  if (fromEnv) {
    return crypto.createHash('sha256').update(fromEnv, 'utf8').digest();
  }
  const keyFile = path.join(getStorageDir(), '.llm-master.key');
  try {
    const existing = fs.readFileSync(keyFile, 'utf8').trim();
    if (existing.length >= 32) {
      return crypto.createHash('sha256').update(existing, 'utf8').digest();
    }
  } catch {
    // create new local master key
  }
  const generated = crypto.randomBytes(32).toString('hex');
  try {
    fs.mkdirSync(path.dirname(keyFile), { recursive: true });
    fs.writeFileSync(keyFile, generated, { encoding: 'utf8', mode: 0o600 });
  } catch {
    // ignore read-only fs
  }
  return crypto.createHash('sha256').update(generated, 'utf8').digest();
}

export function encryptSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getMasterKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ENC_PREFIX + Buffer.concat([iv, tag, enc]).toString('base64');
}

export function decryptSecret(stored?: string): string | undefined {
  if (!stored) return undefined;
  if (!stored.startsWith(ENC_PREFIX)) {
    // Legacy plaintext value — caller will re-save encrypted
    return stored.trim() || undefined;
  }
  try {
    const buf = Buffer.from(stored.slice(ENC_PREFIX.length), 'base64');
    if (buf.length < 29) return undefined;
    const iv = buf.subarray(0, 12);
    const tag = buf.subarray(12, 28);
    const ciphertext = buf.subarray(28);
    const decipher = crypto.createDecipheriv('aes-256-gcm', getMasterKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  } catch {
    return undefined;
  }
}

const globalStore = globalThis as typeof globalThis & {
  __phoneCommanderLlmConfig?: LlmProviderConfig;
  __phoneCommanderLlmConfigDir?: string;
};

function writePersistedConfig(cfg: LlmProviderConfig): void {
  try {
    const fp = configFilePath();
    fs.mkdirSync(path.dirname(fp), { recursive: true });
    const toDisk = {
      provider: cfg.provider,
      model: cfg.model,
      baseUrl: cfg.baseUrl,
      apiKey: cfg.apiKey ? encryptSecret(cfg.apiKey) : undefined,
    };
    fs.writeFileSync(fp, JSON.stringify(toDisk, null, 2), { encoding: 'utf8', mode: 0o600 });
  } catch {
    // ignore read-only fs errors
  }
}

export function getActiveLlmConfig(): LlmProviderConfig {
  const currentDir = getStorageDir();
  if (globalStore.__phoneCommanderLlmConfig && globalStore.__phoneCommanderLlmConfigDir === currentDir) {
    return globalStore.__phoneCommanderLlmConfig;
  }
  try {
    const raw = fs.readFileSync(configFilePath(), 'utf8');
    const parsed = JSON.parse(raw) as Partial<LlmProviderConfig>;
    if (parsed.provider && LLM_PROVIDER_CATALOG.some((p) => p.id === parsed.provider)) {
      const preset = LLM_PROVIDER_CATALOG.find((p) => p.id === parsed.provider)!;
      const hadPlaintextKey = Boolean(parsed.apiKey && !parsed.apiKey.startsWith(ENC_PREFIX));
      const cfg: LlmProviderConfig = {
        provider: parsed.provider,
        model: parsed.model?.trim() || preset.defaultModel,
        apiKey: decryptSecret(parsed.apiKey),
        baseUrl: resolveSafeBaseUrl(parsed.provider, parsed.baseUrl),
      };
      globalStore.__phoneCommanderLlmConfig = cfg;
      globalStore.__phoneCommanderLlmConfigDir = currentDir;
      if (hadPlaintextKey && cfg.apiKey) {
        // Transparent migration from plaintext to encrypted at rest
        writePersistedConfig(cfg);
      }
      return cfg;
    }
  } catch {
    // no persisted config yet
  }
  const fallback: LlmProviderConfig = {
    provider: 'gemini',
    model: readSecret('GEMINI_MODEL') || 'gemini-3.5-flash-lite',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
  };
  globalStore.__phoneCommanderLlmConfig = fallback;
  globalStore.__phoneCommanderLlmConfigDir = currentDir;
  return fallback;
}

export function saveActiveLlmConfig(next: LlmProviderConfig): LlmProviderConfig {
  const preset = LLM_PROVIDER_CATALOG.find((p) => p.id === next.provider) ?? LLM_PROVIDER_CATALOG[0];
  const prev = getActiveLlmConfig();
  const safeBaseUrl = resolveSafeBaseUrl(preset.id, next.baseUrl);
  const normalized: LlmProviderConfig = {
    provider: preset.id,
    model: next.model.trim() || preset.defaultModel,
    baseUrl: safeBaseUrl,
    apiKey:
      next.apiKey === ''
        ? undefined
        : (next.apiKey?.trim() ?? (prev.provider === preset.id ? prev.apiKey : undefined)),
  };
  globalStore.__phoneCommanderLlmConfig = normalized;
  globalStore.__phoneCommanderLlmConfigDir = getStorageDir();
  writePersistedConfig(normalized);
  return normalized;
}

export function resetActiveLlmConfig(): LlmProviderConfig {
  const fresh: LlmProviderConfig = {
    provider: 'gemini',
    model: readSecret('GEMINI_MODEL') || 'gemini-3.5-flash-lite',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
  };
  globalStore.__phoneCommanderLlmConfig = fresh;
  globalStore.__phoneCommanderLlmConfigDir = getStorageDir();
  try {
    fs.rmSync(configFilePath(), { force: true });
  } catch {
    // ignore
  }
  return fresh;
}

export function maskApiKey(key?: string): string | null {
  if (!key || key.length < 8) return key ? '••••••••' : null;
  return `${key.slice(0, 4)}••••${key.slice(-4)}`;
}

function stripJsonFence(text: string): string {
  const trimmed = text.trim();
  const m = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return m ? m[1].trim() : trimmed;
}

export class OpenAiCompatibleClient implements LlmClient {
  readonly model: string;
  readonly supportsVision: boolean;
  readonly supportsJson: boolean;
  private readonly apiKey?: string;
  private readonly baseUrl: string;
  private readonly providerLabel: string;
  private readonly timeoutMs: number;
  private readonly fetcher: typeof fetch;

  constructor(opts: {
    apiKey?: string;
    model: string;
    baseUrl: string;
    providerLabel: string;
    supportsVision?: boolean;
    supportsJson?: boolean;
    timeoutMs?: number;
    fetcher?: typeof fetch;
  }) {
    this.apiKey = opts.apiKey;
    this.model = opts.model;
    this.baseUrl = opts.baseUrl.replace(/\/+$/, '');
    this.providerLabel = opts.providerLabel;
    this.supportsVision = opts.supportsVision ?? true;
    this.supportsJson = opts.supportsJson ?? true;
    this.timeoutMs = opts.timeoutMs ?? 35000;
    this.fetcher = opts.fetcher ?? fetch;
  }

  get isConfigured(): boolean {
    if (this.baseUrl.startsWith('http://127.0.0.1') || this.baseUrl.startsWith('http://localhost')) return true;
    return Boolean(this.apiKey);
  }

  async complete(system: string, user: string, options?: LlmOptions): Promise<string> {
    if (!this.isConfigured) {
      throw new Error(`Chưa nhập API Key cho ${this.providerLabel}. Mở Cài đặt → Mô hình AI (LLM) để cấu hình.`);
    }
    if (options?.image && !this.supportsVision) {
      throw new Error(`Model ${this.model} (${this.providerLabel}) chỉ hỗ trợ văn bản, không hỗ trợ Vision.`);
    }
    const timeout = AbortSignal.timeout(this.timeoutMs);
    const signal = options?.signal ? AbortSignal.any([timeout, options.signal]) : timeout;

    const userContent:
      | string
      | Array<{ type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }> = options?.image
      ? [
          { type: 'text', text: user },
          {
            type: 'image_url',
            image_url: { url: `data:${options.image.mimeType};base64,${options.image.data}` },
          },
        ]
      : user;

    const headers: Record<string, string> = { 'content-type': 'application/json' };
    if (this.apiKey) headers.authorization = `Bearer ${this.apiKey}`;
    if (this.baseUrl.includes('openrouter.ai')) {
      headers['HTTP-Referer'] = 'https://phone-commander-uat.vercel.app';
      headers['X-Title'] = 'Phone Commander';
    }

    const bodyPayload: Record<string, unknown> = {
      model: this.model,
      temperature: 0.1,
      max_tokens: Math.max(512, options?.numPredict ?? 1024),
      messages: [
        { role: 'system', content: `${system}\n\nIMPORTANT: Return valid JSON only without markdown fences.` },
        { role: 'user', content: userContent },
      ],
    };
    if (this.supportsJson && !this.baseUrl.includes('11434')) {
      bodyPayload.response_format = { type: 'json_object' };
    }

    const res = await this.fetcher(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      signal,
      redirect: 'error',
      body: JSON.stringify(bodyPayload),
    });

    if (!res.ok) {
      await res.body?.cancel();
      if (res.status === 401 || res.status === 403) {
        throw new Error(`${this.providerLabel} từ chối API Key (HTTP ${res.status}). Kiểm tra lại khóa trong Cài đặt.`);
      }
      if (res.status === 429) {
        throw new Error(`${this.providerLabel} đang giới hạn lượt gọi (HTTP 429).`);
      }
      throw new Error(`${this.providerLabel} trả HTTP ${res.status}.`);
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string | Array<{ text?: string }> } }>;
    };
    const rawContent = data.choices?.[0]?.message?.content;
    const text = Array.isArray(rawContent)
      ? rawContent.map((p) => p.text ?? '').join('')
      : (rawContent ?? '');
    const cleaned = stripJsonFence(text);
    if (!cleaned) throw new Error(`${this.providerLabel} không trả về nội dung JSON.`);
    return cleaned;
  }
}

export class AnthropicClient implements LlmClient {
  readonly model: string;
  readonly supportsVision: boolean;
  readonly supportsJson: boolean;
  private readonly apiKey?: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly fetcher: typeof fetch;

  constructor(opts: {
    apiKey?: string;
    model: string;
    baseUrl?: string;
    supportsVision?: boolean;
    supportsJson?: boolean;
    timeoutMs?: number;
    fetcher?: typeof fetch;
  }) {
    this.apiKey = opts.apiKey;
    this.model = opts.model;
    this.baseUrl = (opts.baseUrl || 'https://api.anthropic.com/v1').replace(/\/+$/, '');
    this.supportsVision = opts.supportsVision ?? true;
    this.supportsJson = opts.supportsJson ?? true;
    this.timeoutMs = opts.timeoutMs ?? 35000;
    this.fetcher = opts.fetcher ?? fetch;
  }

  get isConfigured(): boolean {
    return Boolean(this.apiKey);
  }

  async complete(system: string, user: string, options?: LlmOptions): Promise<string> {
    if (!this.apiKey) {
      throw new Error('Chưa nhập API Key cho Anthropic Claude. Mở Cài đặt → Mô hình AI (LLM) để cấu hình.');
    }
    if (options?.image && !this.supportsVision) {
      throw new Error(`Model ${this.model} (Anthropic Claude) chỉ hỗ trợ văn bản, không hỗ trợ Vision.`);
    }
    const timeout = AbortSignal.timeout(this.timeoutMs);
    const signal = options?.signal ? AbortSignal.any([timeout, options.signal]) : timeout;

    const content: Array<
      | { type: 'text'; text: string }
      | { type: 'image'; source: { type: 'base64'; media_type: string; data: string } }
    > = [{ type: 'text', text: user }];

    if (options?.image) {
      content.push({
        type: 'image',
        source: { type: 'base64', media_type: options.image.mimeType, data: options.image.data },
      });
    }

    const res = await this.fetcher(`${this.baseUrl}/messages`, {
      method: 'POST',
      signal,
      redirect: 'error',
      headers: {
        'content-type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: this.model,
        max_tokens: Math.max(512, options?.numPredict ?? 1024),
        system: `${system}\n\nIMPORTANT: Return valid JSON only without markdown fences.`,
        messages: [{ role: 'user', content }],
      }),
    });

    if (!res.ok) {
      await res.body?.cancel();
      if (res.status === 401 || res.status === 403) {
        throw new Error(`Anthropic Claude từ chối API Key (HTTP ${res.status}).`);
      }
      if (res.status === 429) {
        throw new Error('Anthropic Claude đang giới hạn lượt gọi (HTTP 429).');
      }
      throw new Error(`Anthropic trả HTTP ${res.status}.`);
    }

    const data = (await res.json()) as { content?: Array<{ type?: string; text?: string }> };
    const text = (data.content ?? [])
      .filter((c) => c.type === 'text')
      .map((c) => c.text ?? '')
      .join('');
    const cleaned = stripJsonFence(text);
    if (!cleaned) throw new Error('Anthropic Claude không trả về nội dung JSON.');
    return cleaned;
  }
}

export type ActiveLlmClient = LlmClient & {
  readonly model: string;
  readonly isConfigured: boolean;
  readonly supportsVision: boolean;
  readonly supportsJson: boolean;
};

export function createActiveLlmClient(
  override?: Partial<LlmProviderConfig>,
  fetcher?: typeof fetch,
): ActiveLlmClient {
  const active = getActiveLlmConfig();
  const targetProvider = (override?.provider ?? active.provider) as LlmProviderId;
  const preset = LLM_PROVIDER_CATALOG.find((p) => p.id === targetProvider) ?? LLM_PROVIDER_CATALOG[0];
  const sameProvider = targetProvider === active.provider;

  const model = override?.model?.trim() || (sameProvider ? active.model : preset.defaultModel);
  const baseUrl = resolveSafeBaseUrl(
    targetProvider,
    override?.baseUrl?.trim() || (sameProvider ? active.baseUrl : preset.officialBaseUrl),
  );
  // Reuse saved key ONLY when staying on the same provider and no new key was supplied
  const resolvedCustomKey =
    override?.apiKey !== undefined
      ? override.apiKey.trim() || (sameProvider ? active.apiKey : undefined)
      : sameProvider
        ? active.apiKey
        : undefined;

  const caps = resolveModelCapabilities(targetProvider, model);

  if (targetProvider === 'gemini') {
    const client = new GeminiClient({
      apiKey: resolvedCustomKey || readSecret('GEMINI_API_KEY') || readSecret('GOOGLE_API_KEY'),
      model,
      fetcher,
    });
    return Object.assign(client, { supportsVision: caps.supportsVision, supportsJson: caps.supportsJson });
  }

  if (targetProvider === 'anthropic') {
    return new AnthropicClient({
      apiKey: resolvedCustomKey || readSecret('ANTHROPIC_API_KEY'),
      model,
      baseUrl,
      supportsVision: caps.supportsVision,
      supportsJson: caps.supportsJson,
      fetcher,
    });
  }

  const envFallback =
    targetProvider === 'openai'
      ? readSecret('OPENAI_API_KEY')
      : targetProvider === 'openrouter'
        ? readSecret('OPENROUTER_API_KEY')
        : targetProvider === 'groq'
          ? readSecret('GROQ_API_KEY')
          : readSecret('CUSTOM_LLM_API_KEY');

  return new OpenAiCompatibleClient({
    apiKey: resolvedCustomKey || envFallback,
    model,
    baseUrl,
    providerLabel: preset.name,
    supportsVision: caps.supportsVision,
    supportsJson: caps.supportsJson,
    fetcher,
  });
}
