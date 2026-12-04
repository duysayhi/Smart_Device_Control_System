import { isLocalSameOrigin } from '@/lib/android/agent/request-origin';
import { GeminiHttpError } from '@/lib/voice-controller/cloud';
import { getSpeechSettings, InvalidSpeechRecording, transcribeGemini } from '@/lib/voice-controller/speech';

const MAX_AUDIO = 8 * 1024 * 1024;
const supported = new Map([['audio/webm', 'webm'], ['audio/mp4', 'mp4'], ['audio/wav', 'wav'], ['audio/mpeg', 'mp3']]);
let active = false;

async function transcribeOpenAi(file: File, extension: string, settings: { key: string; model: string }, signal: AbortSignal) {
  const upload = new FormData();
  upload.set('file', file, 'command.' + extension);
  upload.set('model', settings.model);
  upload.set('language', 'vi');
  const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST', headers: { Authorization: `Bearer ${settings.key}` }, body: upload,
    signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
  });
  if (!response.ok) { await response.body?.cancel(); throw Error('Dịch vụ nhận dạng giọng nói tạm thời không phản hồi.'); }
  const payload: { text?: unknown } = await response.json();
  return typeof payload.text === 'string' ? payload.text.trim() : '';
}

export async function POST(request: Request) {
  if (!isLocalSameOrigin(request)) return Response.json({ error: 'Origin không hợp lệ.' }, { status: 403 });
  const settings = getSpeechSettings();
  if (!settings) return Response.json({ error: 'Thêm khóa Gemini trong Cài đặt để bật nhận dạng giọng nói.' }, { status: 503 });
  if (!request.headers.get('content-type')?.startsWith('multipart/form-data')) return Response.json({ error: 'Cần file ghi âm.' }, { status: 415 });
  if (Number(request.headers.get('content-length') ?? 0) > MAX_AUDIO + 65536) return Response.json({ error: 'File ghi âm quá lớn.' }, { status: 413 });
  if (active) return Response.json({ error: 'Đang xử lý bản ghi khác. Thử lại sau.' }, { status: 429 });
  active = true;
  try {
    const form = await request.formData(), file = form.get('audio');
    if (!(file instanceof File) || !file.size || file.size > MAX_AUDIO) {
      return Response.json({ error: 'Cần bản ghi webm, mp4, wav hoặc mp3, tối đa 8 MB.' }, { status: 400 });
    }
    const extension = supported.get(file.type.split(';')[0]);
    if (!extension || (settings.provider === 'gemini' && extension !== 'wav')) {
      return Response.json({ error: 'Định dạng âm thanh không hợp lệ. Hãy ghi âm lại trong Agent.' }, { status: 415 });
    }
    const text = settings.provider === 'gemini'
      ? await transcribeGemini(file, settings, request.signal)
      : await transcribeOpenAi(file, extension, settings, request.signal);
    if (!text || text.length > 1600) return Response.json({ error: 'Không nhận được câu lệnh rõ ràng. Ghi âm lại.' }, { status: 422 });
    return Response.json({ text, model: settings.model, requiresReview: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (cause) {
    if (cause instanceof InvalidSpeechRecording) return Response.json({ error: cause.message }, { status: 400 });
    if (cause instanceof GeminiHttpError && cause.status === 429) return Response.json({ error: cause.message }, { status: 429 });
    return Response.json({ error: cause instanceof GeminiHttpError ? cause.message : 'Không thể nhận dạng giọng nói. Kiểm tra kết nối hoặc ghi âm lại.' }, { status: 502 });
  }
  finally { active = false; }
}
