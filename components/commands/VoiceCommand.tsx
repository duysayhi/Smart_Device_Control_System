'use client';
import { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { recordingToWav } from '@/lib/voice-controller/wav';

export function VoiceCommand({ onText, disabled = false }: { onText: (text: string) => void; disabled?: boolean }) {
  const [recording, setRecording] = useState(false), [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  const [provider, setProvider] = useState<'gemini' | 'openai' | null>();
  const recorder = useRef<MediaRecorder | null>(null), timer = useRef<ReturnType<typeof setTimeout> | null>(null), alive = useRef(true);
  const source = useRef<MediaStream | null>(null), upload = useRef<AbortController | null>(null);
  useEffect(() => {
    alive.current = true;
    const pending = new AbortController();
    void fetch('/api/ai/status', { signal: pending.signal, cache: 'no-store' })
      .then(response => response.json()).then(data => {
        if (!pending.signal.aborted) setProvider(data.speechConfigured && (data.speechProvider === 'gemini' || data.speechProvider === 'openai') ? data.speechProvider : null);
      }).catch(() => { if (!pending.signal.aborted) setProvider(null); });
    return () => {
      alive.current = false;
      pending.abort();
      upload.current?.abort();
      if (timer.current) clearTimeout(timer.current);
      if (recorder.current) {
        recorder.current.onstop = null;
        if (recorder.current.state !== 'inactive') recorder.current.stop();
      }
      source.current?.getTracks().forEach(track => track.stop());
    };
  }, []);
  async function record() {
    setBusy(true); setMessage('');
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') throw new Error('Trình duyệt cần hỗ trợ ghi âm và truy cập HTTPS hoặc localhost.');
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
      });
      source.current = stream;
      if (!alive.current) { stream.getTracks().forEach(track => track.stop()); return; }
      const mime = ['audio/webm;codecs=opus', 'audio/mp4'].find(type => MediaRecorder.isTypeSupported(type));
      const capture = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined), chunks: Blob[] = [];
      recorder.current = capture;
      capture.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      capture.onstop = () => {
        if (timer.current) clearTimeout(timer.current); stream.getTracks().forEach(track => track.stop());
        if (alive.current) { setRecording(false); void transcribe(new Blob(chunks, { type: capture.mimeType })); }
      };
      capture.onerror = () => {
        if (timer.current) clearTimeout(timer.current);
        capture.onstop = null;
        stream.getTracks().forEach(track => track.stop());
        if (alive.current) { setRecording(false); setBusy(false); setMessage('Micro ngừng ghi âm. Thử lại.'); }
      };
      capture.start(); setRecording(true); setBusy(false);
      timer.current = setTimeout(() => { if (capture.state === 'recording') capture.stop(); }, 30000);
    } catch (error) {
      source.current?.getTracks().forEach(track => track.stop());
      if (alive.current) {
        setMessage(error instanceof Error && error.name === 'NotAllowedError'
          ? 'Hãy cho phép Agent dùng micro trong cài đặt quyền của Windows.'
          : error instanceof Error ? error.message : 'Không thể mở micro.');
        setBusy(false);
      }
    }
  }
  async function transcribe(audio: Blob) {
    setBusy(true);
    try {
      const controller = new AbortController();
      upload.current = controller;
      const wav = await recordingToWav(audio);
      if (controller.signal.aborted || !alive.current) return;
      const data = new FormData(); data.set('audio', wav, 'command.wav');
      const response = await fetch('/api/voice/transcribe', { method: 'POST', body: data, signal: controller.signal });
      const payload = await response.json();
      if (!response.ok || typeof payload.text !== 'string') throw new Error(payload.error || 'Không nhận dạng được câu lệnh.');
      if (alive.current) { onText(payload.text); setMessage('Đã điền câu lệnh. Kiểm tra nội dung và thiết bị trước khi bấm chạy.'); }
    } catch (error) { if (alive.current) setMessage(error instanceof Error ? error.message : 'Nhận dạng thất bại.'); }
    finally { if (alive.current) setBusy(false); }
  }
  return <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
    <button type="button" aria-pressed={recording} disabled={busy || (!recording && (disabled || !provider))} onClick={() => recording ? recorder.current?.stop() : void record()}
      className={`tac-btn inline-flex items-center gap-2 rounded-md border px-3 py-2 font-semibold disabled:opacity-50 ${recording ? 'border-rose-300 bg-rose-50 text-rose-800' : 'border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-100'}`}>
      {recording ? <Square size={14} aria-hidden="true" /> : <Mic size={14} aria-hidden="true" />}{recording ? 'Dừng ghi âm' : busy ? 'Đang nhận dạng…' : 'Nói lệnh'}
    </button>
    <p role="status" className="text-zinc-600">{message || (recording ? 'Đang nghe · tối đa 30 giây' :
      provider ? `Nhận tiếng Việt bằng ${provider === 'gemini' ? 'Gemini' : 'OpenAI'}` :
      provider === null ? 'Cần cấu hình Gemini để bật micro.' : 'Đang kiểm tra micro…')}</p>
  </div>;
}
