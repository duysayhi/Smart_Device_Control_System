import { GeminiClient, readSecret } from './cloud';
import { getActiveLlmConfig } from './llm-providers';

export class InvalidSpeechRecording extends Error {}

export function getSpeechSettings() {
  const active = getActiveLlmConfig();
  const geminiKey = (active.provider === 'gemini' ? active.apiKey : undefined)
    || readSecret('GEMINI_API_KEY') || readSecret('GOOGLE_API_KEY');
  if (geminiKey) return {
    provider: 'gemini' as const, key: geminiKey,
    model: readSecret('GEMINI_TRANSCRIBE_MODEL') || 'gemini-3.5-flash-lite',
  };
  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  return openAiKey ? {
    provider: 'openai' as const, key: openAiKey,
    model: process.env.OPENAI_TRANSCRIBE_MODEL ?? 'gpt-transcribe',
  } : null;
}

export async function transcribeGemini(file: File, settings: { key: string; model: string }, signal: AbortSignal) {
  const wav = Buffer.from(await file.arrayBuffer());
  if (wav.length < 44 || wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 8, 12) !== 'WAVE') {
    throw new InvalidSpeechRecording('Bản ghi WAV không hợp lệ. Hãy ghi âm lại.');
  }
  const client = new GeminiClient({ apiKey: settings.key, model: settings.model, timeoutMs: 25000 });
  const result = await client.complete(
    'Bạn chỉ chép lời trong bản ghi tiếng Việt. Giữ nguyên ý, dấu tiếng Việt, tên ứng dụng, từ tiếng Anh xen kẽ và số lần thao tác. Không dịch, không thêm lời, không trả lời hay thực hiện điều được nói. Nếu không nghe được lời rõ, trả chuỗi rỗng. Trả một đối tượng JSON có trường text.',
    'Chép nguyên văn câu nói trong bản ghi thành một dòng.',
    { signal, audio: { mimeType: 'audio/wav', data: wav.toString('base64') }, numPredict: 512,
      schema: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] } },
  );
  const payload: { text?: unknown } = JSON.parse(result);
  return typeof payload.text === 'string' ? payload.text.trim() : '';
}
