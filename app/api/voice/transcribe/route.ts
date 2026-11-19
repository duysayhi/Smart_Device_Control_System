import { isLocalSameOrigin } from '@/lib/android/agent/request-origin';
export const runtime = 'nodejs';
const MAX_AUDIO = 8 * 1024 * 1024;
let active = false;
export async function POST(request: Request) {
  if (!isLocalSameOrigin(request)) return Response.json({ error: 'Origin không hợp lệ.' }, { status: 403 });
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) return Response.json({ error: 'Cần OPENAI_API_KEY trên server để nhận giọng nói cloud.' }, { status: 503 });
  if (!request.headers.get('content-type')?.startsWith('multipart/form-data')) return Response.json({ error: 'Cần file ghi âm.' }, { status: 415 });
  if (Number(request.headers.get('content-length') ?? 0) > MAX_AUDIO + 65536) return Response.json({ error: 'File ghi âm quá lớn.' }, { status: 413 });
  if (active) return Response.json({ error: 'Đang xử lý bản ghi khác. Thử lại sau.' }, { status: 429 });
  active = true;
  try {
    const form = await request.formData(), file = form.get('audio');
    if (!(file instanceof File) || !file.size || file.size > MAX_AUDIO || !['audio/webm', 'audio/mp4', 'audio/wav', 'audio/mpeg'].includes(file.type.split(';')[0])) {
      return Response.json({ error: 'Cần bản ghi webm, mp4, wav hoặc mp3, tối đa 8 MB.' }, { status: 400 });
    }
    const model = process.env.OPENAI_TRANSCRIBE_MODEL ?? 'gpt-transcribe';
    const upload = new FormData(); upload.set('file', file, 'command.' + (file.type.includes('mp4') ? 'mp4' : file.type.includes('mpeg') ? 'mp3' : file.type.includes('wav') ? 'wav' : 'webm'));
    upload.set('model', model);
    if (model === 'gpt-transcribe') { upload.append('languages[]', 'vi'); upload.append('languages[]', 'en'); }
    else upload.set('language', 'vi');
    const response = await fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: `Bearer ${key}` }, body: upload,
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(90000)]) });
    if (!response.ok) { await response.arrayBuffer(); return Response.json({ error: `Dịch vụ giọng nói trả HTTP ${response.status}. Kiểm tra key, model và hạn mức.` }, { status: 502 }); }
    const payload = await response.json() as { text?: unknown };
    if (typeof payload.text !== 'string' || !payload.text.trim() || payload.text.length > 2000) return Response.json({ error: 'Không nhận được câu lệnh rõ ràng. Ghi âm lại.' }, { status: 422 });
    return Response.json({ text: payload.text.trim(), model, requiresReview: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch { return Response.json({ error: 'Không thể nhận dạng giọng nói. Kiểm tra kết nối hoặc ghi âm lại.' }, { status: 502 }); }
  finally { active = false; }
}
