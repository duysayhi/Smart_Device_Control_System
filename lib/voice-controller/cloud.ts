// Cloud providers: Gemini (intent JSON) and Groq whisper-large-v3-turbo (speech -> text).
// Keys are read from the environment or the project's .env.local; they are never written to code or logs,
// and are sent as HTTP headers only (never in URLs).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { LlmClient } from './voice-intent-parser.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export function readSecret(name: string): string | undefined {
  const fromEnv = process.env[name]?.trim();
  if (fromEnv) return fromEnv;
  try {
    for (const line of fs.readFileSync(path.join(root, '.env.local'), 'utf8').split(/\r?\n/)) {
      const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
      if (m && m[1] === name && m[2] && !m[2].startsWith('#')) return m[2].replace(/^["']|["']$/g, '');
    }
  } catch { /* no .env.local */ }
}

export class GeminiClient implements LlmClient {
  readonly model: string; private readonly key?: string; private readonly timeoutMs: number;
  constructor(o: { apiKey?: string; model?: string; timeoutMs?: number } = {}) {
    this.key = o.apiKey ?? readSecret('GEMINI_API_KEY') ?? readSecret('GOOGLE_API_KEY');
    this.model = o.model ?? readSecret('GEMINI_MODEL') ?? 'gemini-2.5-flash';
    this.timeoutMs = o.timeoutMs ?? 30000;
  }
  get isConfigured() { return !!this.key; }
  async complete(system: string, user: string): Promise<string> {
    if (!this.key) throw new Error('GEMINI_API_KEY is not set (put it in .env.local)');
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent`, {
      method: 'POST', signal: AbortSignal.timeout(this.timeoutMs),
      headers: { 'content-type': 'application/json', 'x-goog-api-key': this.key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: { temperature: 0.1, responseMimeType: 'application/json', thinkingConfig: { thinkingBudget: 0 } },
      }),
    });
    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const json: any = await res.json();
    return String(json.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? '').join('') ?? '');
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
