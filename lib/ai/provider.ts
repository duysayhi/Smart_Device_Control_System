import { z } from 'zod';
import type { ActionPlan } from '../validators/action-plan.schema';
import { GeminiClient, GeminiHttpError } from '../voice-controller/cloud.ts';

export type AIProvider = 'local' | 'openai' | 'hybrid' | 'gemini';
export function aiSettings() {
  const provider = z.enum(['local', 'openai', 'hybrid', 'gemini']).parse(process.env.AI_PROVIDER ?? 'local');
  const gemini = provider === 'gemini' ? new GeminiClient() : undefined;
  return { provider, localModel: process.env.OLLAMA_MODEL ?? 'phone-commander',
    cloudModel: gemini?.model ?? process.env.OPENAI_REASONING_MODEL ?? 'gpt-6.1-sol',
    cloudConfigured: gemini?.isConfigured ?? Boolean(process.env.OPENAI_API_KEY?.trim()) };
}
export function reasoningModel() {
  const config = aiSettings(); return config.provider === 'local' ? config.localModel : config.cloudModel;
}
type Schema = Record<string, unknown>;
const asSchema = (value: unknown): Schema => value && typeof value === 'object' && !Array.isArray(value) ? value as Schema : {};

// OpenAI strict outputs require every property; optional Zod properties become nullable.
export function cloudSchema(source: Schema): Schema {
  const result = { ...source }; delete result.$schema; delete result.default;
  for (const keyword of ['anyOf', 'oneOf', 'allOf'] as const) if (Array.isArray(source[keyword])) {
    result[keyword === 'oneOf' ? 'anyOf' : keyword] = source[keyword].map(item => cloudSchema(asSchema(item)));
    if (keyword === 'oneOf') delete result.oneOf;
  }
  if (source.$defs) result.$defs = Object.fromEntries(Object.entries(asSchema(source.$defs)).map(([key, value]) => [key, cloudSchema(asSchema(value))]));
  if (source.items) result.items = cloudSchema(asSchema(source.items));
  if (source.properties) {
    const required = new Set(Array.isArray(source.required) ? source.required : []);
    result.properties = Object.fromEntries(Object.entries(asSchema(source.properties)).map(([key, value]) => {
      const converted = cloudSchema(asSchema(value));
      return [key, required.has(key) ? converted : { anyOf: [converted, { type: 'null' }] }];
    }));
    result.required = Object.keys(asSchema(source.properties)); result.additionalProperties = false;
  }
  return result;
}
function branchFor(value: unknown, schema: Schema): Schema {
  const variants = schema.anyOf ?? schema.oneOf;
  if (!Array.isArray(variants)) return schema;
  return asSchema(variants.find(variant => {
    const option = asSchema(variant);
    if (option.type === 'null') return value === null;
    if (option.type === 'object' && value && typeof value === 'object' && !Array.isArray(value)) {
      return Object.entries(asSchema(option.properties)).every(([key, definition]) =>
        !('const' in asSchema(definition)) || asSchema(value)[key] === asSchema(definition).const);
    }
    return option.type === typeof value || (option.type === 'array' && Array.isArray(value));
  }) ?? variants[0]);
}
export function restoreOptionals(value: unknown, source: Schema, root = source): unknown {
  const resolved = typeof source.$ref === 'string' && source.$ref.startsWith('#/$defs/') ? asSchema(asSchema(root.$defs)[source.$ref.slice(8)]) : source;
  const schema = branchFor(value, resolved);
  if (Array.isArray(value)) return value.map(item => restoreOptionals(item, asSchema(schema.items), root));
  if (!value || typeof value !== 'object') return value;
  const required = new Set(Array.isArray(schema.required) ? schema.required : []), properties = asSchema(schema.properties);
  return Object.fromEntries(Object.entries(value).filter(([key, entry]) => entry !== null || required.has(key))
    .map(([key, entry]) => [key, restoreOptionals(entry, asSchema(properties[key]), root)]));
}
export interface ChatRequest {
  model: string; stream: false; format: Schema;
  keep_alive?: string; think?: boolean;
  messages: { role: string; content: string }[];
  options?: { temperature?: number; num_predict?: number; num_ctx?: number };
}
export async function reasoningFetch(body: ChatRequest, signal?: AbortSignal, fetcher: typeof fetch = fetch): Promise<Response> {
  const config = aiSettings();
  if (config.provider === 'gemini') {
    if (!config.cloudConfigured) return Response.json({ error: 'Chưa cấu hình GEMINI_API_KEY trên máy chủ.' }, { status: 503 });
    const gemini = new GeminiClient({ fetcher });
    const { $schema: _dialect, ...schema } = body.format;
    try {
      const content = await gemini.complete(body.messages.find(message => message.role === 'system')?.content ?? '',
        body.messages.find(message => message.role === 'user')?.content ?? '', { schema, signal, numPredict: body.options?.num_predict ?? 1024 });
      return Response.json({ message: { content }, provider: 'gemini', model: gemini.model });
    } catch (error) {
      if (error instanceof GeminiHttpError) return Response.json({ error: error.message }, { status: error.status });
      throw error;
    }
  }
  if (config.provider === 'local') {
    const base = new URL(process.env.OLLAMA_BASE_URL ?? 'http://127.0.0.1:11434');
    if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password) throw new Error('Invalid Ollama URL.');
    return fetcher(new URL('/api/chat', base), { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, options: { num_ctx: 4096, num_predict: 1024, ...body.options } }), signal });
  }
  if (!config.cloudConfigured) return Response.json({ error: 'Chưa cấu hình OPENAI_API_KEY trên server. Lệnh đơn giản dùng chế độ hybrid hoặc chọn AI_PROVIDER=local.' }, { status: 503 });
  const outputSchema = cloudSchema(body.format), definitions = outputSchema.$defs;
  delete outputSchema.$defs;
  const response = await fetcher('https://api.openai.com/v1/responses', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, signal,
    body: JSON.stringify({ model: config.cloudModel, store: false, max_output_tokens: 4096,
      input: body.messages.map(message => ({ role: message.role, content: [{ type: 'input_text', text: message.content }] })),
      text: { format: { type: 'json_schema', name: 'device_decision', strict: true,
        schema: { type: 'object', properties: { result: outputSchema }, required: ['result'], additionalProperties: false, ...(definitions ? { $defs: definitions } : {}) } } } }),
  });
  if (!response.ok) { await response.arrayBuffer(); return Response.json({ error: `Cloud AI trả HTTP ${response.status}. Kiểm tra model, quyền truy cập và hạn mức API.` }, { status: response.status }); }
  const data = z.object({ status: z.string().optional(), output: z.array(z.object({ type: z.string(), content: z.array(z.object({ type: z.string(), text: z.string().optional() })).optional() })) }).parse(await response.json());
  if (data.status && data.status !== 'completed') return Response.json({ error: 'Cloud AI chưa hoàn tất câu trả lời.' }, { status: 502 });
  const text = data.output.filter(item => item.type === 'message').flatMap(item => item.content ?? []).filter(item => item.type === 'output_text').map(item => item.text ?? '').join('');
  if (!text) return Response.json({ error: 'Cloud AI từ chối hoặc không trả quyết định.' }, { status: 422 });
  const wrapped = JSON.parse(text);
  return Response.json({ message: { content: JSON.stringify(restoreOptionals(wrapped.result, body.format)) }, provider: 'openai', model: config.cloudModel });
}

export function simpleLocalPlan(prompt: string): ActionPlan | undefined {
  // A deliberately narrow grammar: never drop a trailing action to force a match.
  const search = /^mở\s+youtube\s*(?:,\s*|rồi\s+|và\s+)?tìm(?:\s+kiếm)?\s+(.{1,200}?)\s*$/iu.exec(prompt.normalize('NFC').trim());
  if (search && !/(?:(?:^|\s)(?:rồi|và|sau đó|tiếp theo)(?=\s|$)|[,;\n])/iu.test(search[1])) {
    return { intent: 'search_youtube', isSensitive: false, actions: [
      { type: 'OPEN_APP', app: 'youtube' },
      { type: 'WAIT_FOR', target: 'search_button', timeoutMs: 20000 },
      { type: 'CLICK', target: 'search_button' },
      { type: 'INPUT_TEXT', text: search[1] },
      { type: 'PRESS_KEY', key: 'ENTER' },
      { type: 'WAIT_FOR', target: 'video_list', timeoutMs: 20000 },
    ] };
  }
  const normalized = prompt.normalize('NFC').trim().toLocaleLowerCase('vi').replace(/\s+/gu, ' ').replace(/[.!?]$/u, '');
  const keys = { 'về màn hình chính': 'HOME', 'về trang chủ': 'HOME', 'nhấn home': 'HOME', 'quay lại': 'BACK', 'nhấn back': 'BACK', 'tăng âm lượng': 'VOLUME_UP', 'giảm âm lượng': 'VOLUME_DOWN' } as const;
  const key = keys[normalized as keyof typeof keys];
  if (key) return { intent: 'press_key', isSensitive: false, actions: [{ type: 'PRESS_KEY' as const, key }] };
  const swipe = /^vuốt (lên|xuống|trái|phải)$/u.exec(normalized);
  if (swipe) {
    const directions = { 'lên': 'up', 'xuống': 'down', 'trái': 'left', 'phải': 'right' } as const;
    return { intent: 'swipe', isSensitive: false, actions: [{ type: 'SWIPE' as const, direction: directions[swipe[1] as keyof typeof directions] }] };
  }
  const match = /^(mở|khởi động|open|đóng|close)\s+(youtube|chrome|cài đặt|settings)$/u.exec(normalized);
  if (!match) return undefined;
  const type = ['đóng', 'close'].includes(match[1]) ? 'CLOSE_APP' as const : 'OPEN_APP' as const;
  const app = ['cài đặt', 'settings'].includes(match[2]) ? 'settings' : match[2];
  return { intent: type.toLowerCase(), isSensitive: false, actions: [{ type, app }] };
}
