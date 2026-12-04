'use client';

import { useEffect, useRef, useState } from 'react';

async function signal(body: object, abort: AbortSignal) {
  const response = await fetch('/api/remote-access', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body), signal: AbortSignal.any([abort, AbortSignal.timeout(8000)]),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? 'Không kết nối được phiên.');
  return result.description as string | null;
}

function gather(peer: RTCPeerConnection, stop: AbortSignal) {
  if (peer.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise<void>(resolve => {
    const finish = () => {
      clearTimeout(timer);
      stop.removeEventListener('abort', finish);
      peer.removeEventListener('icegatheringstatechange', check);
      resolve();
    };
    const check = () => { if (peer.iceGatheringState === 'complete') finish(); };
    const timer = setTimeout(finish, 6000);
    peer.addEventListener('icegatheringstatechange', check);
    stop.addEventListener('abort', finish, { once: true });
    if (stop.aborted) finish();
  });
}

export function ScreenShare({ sessionId, expiresAt, phone, busy, onEnd }: {
  sessionId: string; expiresAt: string; phone: boolean; busy: boolean; onEnd: () => void;
}) {
  const active = useRef<{ stop: AbortController; dispose: () => void } | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState('idle');
  const [message, setMessage] = useState('');
  const [canStart, setCanStart] = useState(false);

  useEffect(() => {
    const dispose = () => active.current?.dispose();
    window.addEventListener('pagehide', dispose);
    return () => { window.removeEventListener('pagehide', dispose); dispose(); };
  }, []);
  useEffect(() => {
    queueMicrotask(() => setCanStart(typeof RTCPeerConnection !== 'undefined' &&
      (!phone || typeof navigator.mediaDevices?.getDisplayMedia === 'function')));
  }, [phone]);

  async function start() {
    if (active.current) return;
    const stop = new AbortController();
    let stream: MediaStream | undefined;
    let peer: RTCPeerConnection | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const deadline = setTimeout(() => {
      dispose();
      setState('ended');
      setMessage('Phiên chia sẻ đã hết hạn.');
    }, Math.max(0, new Date(expiresAt).getTime() - Date.now()));
    function dispose() {
      stop.abort();
      clearTimeout(timer);
      clearTimeout(deadline);
      peer?.close();
      stream?.getTracks().forEach(track => track.stop());
      if (video.current) video.current.srcObject = null;
      if (active.current?.stop === stop) active.current = null;
    }
    active.current = { stop, dispose };
    setState('connecting');
    setMessage('');
    const failed = (error: unknown, retry = false) => {
      if (stop.signal.aborted) return;
      dispose();
      setState(retry ? 'idle' : 'ended');
      setMessage(error instanceof Error ? error.message : 'Kết nối màn hình bị gián đoạn.');
    };

    try {
      if (phone) {
        try {
          stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
        } catch {
          failed(new Error('Chưa cấp quyền chia sẻ màn hình.'), true);
          return;
        }
        if (stop.signal.aborted) { stream.getTracks().forEach(track => track.stop()); return; }
        stream.getVideoTracks()[0]?.addEventListener('ended', () => {
          if (stop.signal.aborted) return;
          dispose();
          onEnd();
          setState('ended');
        }, { once: true });
      }
      const stun = process.env.NEXT_PUBLIC_REMOTE_STUN_URL;
      const connection = new RTCPeerConnection({ iceServers: stun ? [{ urls: stun }] : [] });
      peer = connection;
      connection.onconnectionstatechange = () => {
        if (connection.connectionState === 'connected') setState('connected');
        if (connection.connectionState === 'failed') failed(new Error('Không kết nối được video giữa hai mạng.'));
      };
      connection.ontrack = ({ track, streams }) => {
        if (track.kind === 'video' && video.current) video.current.srcObject = streams[0] ?? new MediaStream([track]);
      };

      async function publish(type: 'screen-offer' | 'screen-answer', sdp: RTCSessionDescriptionInit) {
        await connection.setLocalDescription(sdp);
        await gather(connection, stop.signal);
        if (!stop.signal.aborted) await signal({ type, sessionId, description: connection.localDescription?.sdp }, stop.signal);
      }
      if (stream) {
        for (const track of stream.getVideoTracks()) connection.addTrack(track, stream);
        await publish('screen-offer', await connection.createOffer());
      }
      let processed = false;
      const poll = async () => {
        if (stop.signal.aborted) return;
        try {
          const description = await signal({ type: 'screen-state', sessionId, side: phone ? 'device' : 'owner' }, stop.signal);
          if (stop.signal.aborted) return;
          if (description && !processed) {
            processed = true;
            await connection.setRemoteDescription({ type: phone ? 'answer' : 'offer', sdp: description });
            if (!phone) await publish('screen-answer', await connection.createAnswer());
          }
          if (!stop.signal.aborted) timer = setTimeout(poll, 2500);
        } catch (error) { failed(error); }
      };
      await poll();
    } catch (error) { failed(error); }
  }

  return <div className="remote-screen">
    {!phone && <video ref={video} muted playsInline autoPlay aria-label="Màn hình đang chia sẻ" hidden={state !== 'connected'} />}
    {state === 'idle' && (canStart
      ? <button type="button" className="remote-btn remote-btn-primary" disabled={busy} onClick={() => void start()}>
        {phone ? 'Chọn màn hình để chia sẻ' : 'Xem màn hình'}</button>
      : <p className="text-sm">{phone
        ? 'Bạn đã đồng ý phiên hỗ trợ. Trình duyệt này chưa hỗ trợ chia sẻ màn hình thiết bị.'
        : 'Trình duyệt này chưa hỗ trợ nhận video trực tiếp.'}</p>)}
    {state === 'connecting' && <p role="status">{phone ? 'Đang chờ người điều khiển mở màn hình xem…' : 'Đang chờ người nhận chia sẻ màn hình…'}</p>}
    {state === 'connected' && <p role="status">{phone ? 'Đang chia sẻ màn hình' : 'Đang xem màn hình'}</p>}
    {message && <p role="status">{message}</p>}
    <button type="button" className="remote-btn remote-btn-danger" disabled={busy} onClick={() => {
      active.current?.dispose();
      setState('ended');
      onEnd();
    }}>{phone ? 'Dừng phiên hỗ trợ' : 'Kết thúc phiên'}</button>
  </div>;
}
