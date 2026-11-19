'use client';
import { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';

export function VoiceCommand({ onText, disabled = false }: { onText: (text: string) => void; disabled?: boolean }) {
  const [recording, setRecording] = useState(false), [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  const [configured, setConfigured] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null), timer = useRef<ReturnType<typeof setTimeout> | null>(null), alive = useRef(true);
  const source = useRef<MediaStream | null>(null), upload = useRef<AbortController | null>(null);
  useEffect(() => {
    alive.current = true;
    void fetch('/api/ai/status').then(response => response.json()).then(data => { if (alive.current) setConfigured(data.speechConfigured === true); }).catch(() => {});
    return () => { alive.current = false; upload.current?.abort(); if (timer.current) clearTimeout(timer.current); source.current?.getTracks().forEach(track => track.stop()); if (recorder.current?.state === 'recording') recorder.current.stop(); };
  }, []);
  async function record() {
    setBusy(true); setMessage('');
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') throw new Error('Trình duyệt cần hỗ trợ ghi âm và truy cập HTTPS hoặc localhost.');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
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
      capture.start(); setRecording(true); setBusy(false);
      timer.current = setTimeout(() => { if (capture.state === 'recording') capture.stop(); }, 30000);
    } catch (error) { source.current?.getTracks().forEach(track => track.stop()); if (alive.current) { setMessage(error instanceof Error ? error.message : 'Không thể mở micro.'); setBusy(false); } }
  }
  async function transcribe(audio: Blob) {
    setBusy(true);
    try {
      const data = new FormData(); data.set('audio', audio, 'command.webm');
      upload.current = new AbortController();
      const response = await fetch('/api/voice/transcribe', { method: 'POST', body: data, signal: upload.current.signal });
      const payload = await response.json();
      if (!response.ok || typeof payload.text !== 'string') throw new Error(payload.error || 'Không nhận dạng được câu lệnh.');
      if (alive.current) { onText(payload.text); setMessage('Đã điền câu lệnh. Kiểm tra nội dung và thiết bị trước khi bấm chạy.'); }
    } catch (error) { if (alive.current) setMessage(error instanceof Error ? error.message : 'Nhận dạng thất bại.'); }
    finally { if (alive.current) setBusy(false); }
  }
  return <div className="text-xs space-y-2">
    <button type="button" disabled={busy || (!recording && (disabled || !configured))} onClick={() => recording ? recorder.current?.stop() : void record()}
      className="inline-flex gap-2 items-center border border-slate-200 rounded-md px-3 py-2 disabled:opacity-50">
      {recording ? <Square size={14} /> : <Mic size={14} />}{recording ? 'Dừng ghi âm' : busy ? 'Đang nhận dạng…' : 'Nhập lệnh bằng giọng nói (cloud)'}
    </button>
    <p className="text-slate-500">{configured ? 'Bấm để gửi tối đa 30 giây âm thanh tới dịch vụ AI. Câu lệnh luôn cần bạn kiểm tra trước khi chạy.' : 'Giọng nói cloud cần cấu hình OPENAI_API_KEY trên server.'}</p>
    {message && <p role="status" className="text-slate-600">{message}</p>}
  </div>;
}
