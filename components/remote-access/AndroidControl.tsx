'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';

type Point = { x: number; y: number };
type Gesture = { action: 'snapshot' } | { action: 'tap'; frameId: string; xPct: number; yPct: number } |
  { action: 'swipe'; frameId: string; x1Pct: number; y1Pct: number; x2Pct: number; y2Pct: number };
type Frame = { id: string; jpeg: string };
type Proposal = ({ action: 'wait' } | Exclude<Gesture, { action: 'snapshot' }>) & { reason: string };

async function commandRequest(body: object, signal: AbortSignal) {
  const response = await fetch('/api/remote-access', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? 'Không kết nối được với Companion.');
  return data;
}

export function AndroidControl({ sessionId, allowAgent, busy, onEnd }: {
  sessionId: string; allowAgent: boolean; busy: boolean; onEnd: () => void;
}) {
  const [frame, setFrame] = useState<Frame | null>(null);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('Mở khóa điện thoại rồi bấm Lấy ảnh màn hình.');
  const [goal, setGoal] = useState('');
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const pending = useRef<AbortController | null>(null);
  const start = useRef<{ pointer: number; point: Point } | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  async function send(gesture: Gesture) {
    if (busy || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]);
    setSending(true);
    setProposal(null);
    setMessage(gesture.action === 'snapshot' ? 'Đang lấy ảnh…' : 'Đang gửi thao tác…');
    try {
      const { commandId } = await commandRequest({ type: 'android-command', sessionId, gesture }, signal);
      while (!signal.aborted) {
        const { result } = await commandRequest({ type: 'android-result', sessionId, commandId }, signal);
        if (result) {
          setFrame(result.jpeg ? { id: commandId, jpeg: result.jpeg } : null);
          setMessage(result.jpeg
            ? (result.performed ? 'Bấm để chạm, kéo để vuốt.' : 'Thao tác chưa được thực hiện. Hãy thử trên ảnh mới.')
            : 'Điện thoại chưa gửi được ảnh. Kiểm tra màn hình đã mở khóa và bấm lấy ảnh lại.');
          return;
        }
        await new Promise(resolve => setTimeout(resolve, 650));
      }
      signal.throwIfAborted();
    } catch (error) {
      if (!controller.signal.aborted) {
        setFrame(null);
        setMessage(signal.aborted ? 'Điện thoại không phản hồi đúng hạn. Hãy thử lấy lại ảnh.' :
          error instanceof Error ? error.message : 'Gửi thao tác thất bại.');
      }
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setSending(false);
    }
  }

  async function propose() {
    if (!allowAgent || !goal.trim() || !frame || busy || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setSending(true);
    setProposal(null);
    setMessage('Agent đang xem ảnh…');
    try {
      const { suggestion } = await commandRequest({ type: 'android-agent', sessionId, frameId: frame.id, goal },
        AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]));
      setProposal(suggestion);
      setMessage(suggestion.action === 'wait' ? 'Agent đề nghị chờ.' : 'Kiểm tra đề xuất trên ảnh trước khi thực hiện.');
    } catch (error) {
      if (!controller.signal.aborted) setMessage(error instanceof Error ? error.message : 'Agent chưa phản hồi.');
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setSending(false);
    }
  }

  function point(event: PointerEvent<HTMLImageElement>): Point {
    const box = event.currentTarget.getBoundingClientRect();
    const clamp = (value: number) => Math.max(0, Math.min(1, value));
    return { x: clamp((event.clientX - box.left) / box.width), y: clamp((event.clientY - box.top) / box.height) };
  }

  function release(event: PointerEvent<HTMLImageElement>) {
    const initial = start.current;
    if (!initial || initial.pointer !== event.pointerId || !frame) return;
    start.current = null;
    const end = point(event);
    const first = initial.point;
    if (Math.hypot(end.x - first.x, end.y - first.y) < 0.025) {
      void send({ action: 'tap', frameId: frame.id, xPct: end.x, yPct: end.y });
    } else {
      void send({ action: 'swipe', frameId: frame.id, x1Pct: first.x, y1Pct: first.y, x2Pct: end.x, y2Pct: end.y });
    }
  }

  const proposedPoint = proposal?.action === 'tap' ? { x: proposal.xPct, y: proposal.yPct }
    : proposal?.action === 'swipe' ? { x: proposal.x1Pct, y: proposal.y1Pct } : null;

  return <div className="remote-screen-share">
    <p role="status" className="remote-hint">{message}</p>
    {frame && <div style={{ position: 'relative', display: 'inline-block', maxWidth: '100%' }}>
      <img src={'data:image/jpeg;base64,' + frame.jpeg} alt="Ảnh màn hình từ Android Companion"
      draggable={false} style={{ display: 'block', maxWidth: '100%', maxHeight: '65vh', width: 'auto', height: 'auto', touchAction: 'none',
        cursor: busy || sending ? 'wait' : 'crosshair', borderRadius: 8 }}
      onPointerDown={event => {
        if (busy || sending || !event.isPrimary || event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        start.current = { pointer: event.pointerId, point: point(event) };
      }} onPointerUp={release} onPointerCancel={() => { start.current = null; }}
      onLostPointerCapture={() => { start.current = null; }} />
      {proposedPoint && <span aria-hidden="true" style={{ position: 'absolute', left: proposedPoint.x * 100 + '%',
        top: proposedPoint.y * 100 + '%', width: 18, height: 18, transform: 'translate(-50%, -50%)',
        border: '3px solid white', borderRadius: '50%', background: '#8b30db', boxShadow: '0 0 0 2px #571ba3', pointerEvents: 'none' }} />}
    </div>}
    <div className="device-actions">
      <button type="button" className="remote-btn" disabled={busy || sending} onClick={() => void send({ action: 'snapshot' })}>Lấy ảnh màn hình</button>
      <button type="button" className="remote-btn remote-btn-danger" disabled={busy} onClick={onEnd}>Dừng phiên</button>
    </div>
    {allowAgent && <form onSubmit={event => { event.preventDefault(); void propose(); }}>
      <label>Yêu cầu cho Agent
        <input className="remote-field" value={goal} maxLength={350} placeholder="Ví dụ: mở ứng dụng Máy tính"
          onChange={event => { setGoal(event.target.value); setProposal(null); }} />
      </label>
      <button type="submit" className="remote-btn" disabled={!frame || !goal.trim() || busy || sending}>Đề xuất thao tác</button>
      {proposal && <p>{proposal.reason}</p>}
      {proposal && proposal.action !== 'wait' && <button type="button" className="remote-btn"
        disabled={busy || sending} onClick={() => {
          const { reason: _reason, ...gesture } = proposal;
          void send(gesture);
        }}>{proposal.action === 'tap' ? 'Xác nhận chạm' : 'Xác nhận vuốt'}</button>}
    </form>}
  </div>;
}
