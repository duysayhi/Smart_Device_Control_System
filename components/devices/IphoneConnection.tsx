'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react';
import { computeContainedImageCoords } from '@/lib/devices/control-schema';
import {
  ArrowLeft,
  CheckCircle2,
  Home,
  Link2,
  MousePointerClick,
  Power,
  RefreshCw,
  Send,
  Smartphone,
  Sun,
  Trash2,
  TriangleAlert,
  Volume2,
  VolumeX,
} from 'lucide-react';

type IosDevice = { id: string; name: string; serial: string; state: string; wdaPort?: number; usable: boolean };
type FleetInventory = {
  success: boolean;
  devices: Array<IosDevice & { platform: 'ANDROID' | 'IOS' }>;
  warnings: string[];
  wdaPorts?: number[];
  error?: string;
};

export function IphoneConnection({ receiverHref = 'https://phone-commander-uat.vercel.app/remote/phone' }: { receiverHref?: string }) {
  const [data, setData] = useState<FleetInventory>();
  const [loading, setLoading] = useState(false);
  const [port, setPort] = useState('8100');
  const [message, setMessage] = useState<string>();
  const [activeControlPort, setActiveControlPort] = useState<number | null>(null);
  const [screenTick, setScreenTick] = useState(0);
  const [textInput, setTextInput] = useState('');
  const [controlMsg, setControlMsg] = useState('');
  const [marker, setMarker] = useState<{ xPct: number; yPct: number; id: number } | null>(null);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragStartRef = useRef<{ xPct: number; yPct: number; clientX: number; clientY: number } | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/fleet', { cache: 'no-store' });
      const value = (await response.json().catch(() => null)) as FleetInventory | null;
      setData(
        value && typeof value === 'object'
          ? value
          : { success: false, devices: [], warnings: [], error: 'Không đọc được trạng thái iPhone.' },
      );
    } catch {
      setData({ success: false, devices: [], warnings: [], error: 'Không thể quét iPhone. Hãy thử lại.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void refresh());
  }, [refresh]);

  useEffect(() => {
    if (!activeControlPort) return;
    setScreenTick(Date.now());
    const timer = setInterval(() => {
      if (!document.hidden) setScreenTick(Date.now());
    }, 1800);
    return () => clearInterval(timer);
  }, [activeControlPort]);

  const changeBridge = async (type: 'REGISTER_WDA' | 'REMOVE_WDA', portToChange: number) => {
    setLoading(true);
    setMessage(undefined);
    try {
      const response = await fetch('/api/fleet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, port: portToChange }),
      });
      const value = (await response.json().catch(() => null)) as FleetInventory | { error?: string } | null;
      if (!response.ok || !value || !('success' in value) || !value.success) {
        setMessage(
          value && typeof value === 'object' && 'error' in value && typeof value.error === 'string'
            ? value.error
            : 'Không thể cập nhật cầu nối WDA.',
        );
      } else {
        setData(value);
        if (type === 'REMOVE_WDA' && activeControlPort === portToChange) {
          setActiveControlPort(null);
        }
        setMessage(
          type === 'REGISTER_WDA' ? `Đã kết nối WDA local :${portToChange}.` : `Đã gỡ WDA local :${portToChange}.`,
        );
      }
    } catch {
      setMessage('Không thể gọi dịch vụ điều phối. Hãy thử lại.');
    } finally {
      setLoading(false);
    }
  };

  const sendIosControl = async (payload: Record<string, unknown>, label: string) => {
    if (!activeControlPort) return;
    setControlMsg('');
    try {
      const res = await fetch(`/api/ios/${activeControlPort}/control`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Lỗi điều khiển iPhone.');
      setControlMsg(`WDA :${activeControlPort} → ${label}`);
      setTimeout(() => setScreenTick(Date.now()), 380);
    } catch (err) {
      setControlMsg(err instanceof Error ? err.message : 'Lỗi gửi lệnh WDA.');
    }
  };

  const getRel = (event: PointerEvent<HTMLImageElement>) => {
    const img = imgRef.current;
    const rect = img?.getBoundingClientRect();
    if (!img || !rect || !rect.width || !rect.height) return null;
    const coords = computeContainedImageCoords(
      event.clientX,
      event.clientY,
      rect,
      img.naturalWidth,
      img.naturalHeight,
    );
    if (!coords) return null;
    return {
      xPct: coords.xPct,
      yPct: coords.yPct,
      clientX: event.clientX,
      clientY: event.clientY,
    };
  };

  const onPointerDown = (event: PointerEvent<HTMLImageElement>) => {
    const rel = getRel(event);
    if (rel) dragStartRef.current = rel;
  };

  const onPointerUp = (event: PointerEvent<HTMLImageElement>) => {
    const start = dragStartRef.current;
    dragStartRef.current = null;
    if (!start) return;
    const end = getRel(event);
    if (!end) return;
    const dist = Math.hypot(end.clientX - start.clientX, end.clientY - start.clientY);
    if (dist < 14) {
      setMarker({ xPct: end.xPct, yPct: end.yPct, id: Date.now() });
      void sendIosControl(
        { action: 'tap', xPct: end.xPct, yPct: end.yPct },
        `Chạm (${Math.round(end.xPct * 100)}%, ${Math.round(end.yPct * 100)}%)`,
      );
    } else {
      void sendIosControl(
        {
          action: 'swipe',
          x1Pct: start.xPct,
          y1Pct: start.yPct,
          x2Pct: end.xPct,
          y2Pct: end.yPct,
          durationMs: 280,
        },
        'Vuốt màn hình iPhone',
      );
    }
  };

  const handleSendText = (e: FormEvent) => {
    e.preventDefault();
    const val = textInput.trim();
    if (!val) return;
    void sendIosControl({ action: 'text', text: val, submit: true }, `Gõ "${val}"`);
    setTextInput('');
  };

  const iphones = data?.devices.filter((device) => device.platform === 'IOS') ?? [];
  const ready = iphones.filter((device) => device.usable);

  return (
    <section aria-label="Kết nối iPhone" className="border border-zinc-950 bg-white p-4 text-sm space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 font-display text-sm font-bold uppercase text-zinc-950">
            <Smartphone className="h-4 w-4 text-zinc-950" /> Kết nối iPhone
          </h3>
          <p className="mt-1 text-xs text-zinc-600">
            Để thử chạm, vuốt trên iPhone đã cấp quyền phát triển, chạy WebDriverAgent đã ký và thêm cổng cầu nối trên máy này.
          </p>
          <p className="mt-2 text-xs text-zinc-600">
            Để ghép yêu cầu hỗ trợ, tạo mã trong Hỗ trợ từ xa rồi mở{' '}
            <a href={receiverHref} target="_blank" rel="noreferrer" className="underline">
              trang nhập mã trên iPhone
            </a>{' '}
            và chọn iPhone.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={loading}
          className="inline-flex items-center gap-2 border border-zinc-950 bg-white px-3 py-1.5 text-xs font-bold uppercase text-zinc-950 hover:bg-zinc-950 hover:text-white disabled:opacity-50 transition"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Quét iPhone
        </button>
      </div>

      <form
        className="border border-zinc-300 bg-zinc-50 p-3"
        onSubmit={(event) => {
          event.preventDefault();
          const parsed = Number(port);
          if (!Number.isInteger(parsed) || parsed < 1024 || parsed > 65535) {
            setMessage('Cổng WDA phải từ 1024 đến 65535.');
            return;
          }
          void changeBridge('REGISTER_WDA', parsed);
        }}
      >
        <p className="flex items-center gap-2 text-xs font-bold uppercase text-zinc-950">
          <Link2 className="h-3.5 w-3.5" /> Cầu nối WDA local (127.0.0.1)
        </p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          <label className="sr-only" htmlFor="wda-port">
            Cổng WDA local
          </label>
          <input
            id="wda-port"
            value={port}
            onChange={(event) => setPort(event.target.value.replace(/\D/g, ''))}
            inputMode="numeric"
            className="w-28 border border-zinc-950 bg-white px-3 py-1.5 font-mono text-xs text-zinc-950"
          />
          <button
            type="submit"
            disabled={loading}
            className="border border-zinc-950 bg-zinc-950 px-3 py-1.5 text-xs font-bold uppercase text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            + Thêm cổng WDA
          </button>
        </div>

        {!!data?.wdaPorts?.length && (
          <ul className="mt-3 flex flex-wrap gap-2">
            {data.wdaPorts.map((savedPort) => (
              <li
                key={savedPort}
                className="inline-flex items-center gap-2 border border-zinc-950 bg-white px-2.5 py-1 text-xs text-zinc-950"
              >
                <span className="font-mono font-bold">WDA :{savedPort}</span>
                <button
                  type="button"
                  onClick={() => setActiveControlPort(activeControlPort === savedPort ? null : savedPort)}
                  className="bg-zinc-950 px-2 py-0.5 text-[10px] font-bold uppercase text-white hover:bg-zinc-800"
                >
                  {activeControlPort === savedPort ? 'Đóng điều khiển' : 'Điều khiển chuột'}
                </button>
                <button
                  type="button"
                  onClick={() => void changeBridge('REMOVE_WDA', savedPort)}
                  disabled={loading}
                  aria-label={`Gỡ WDA cổng ${savedPort}`}
                  className="text-zinc-600 hover:text-zinc-950 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </form>

      {/* Interactive iPhone WDA Mouse Control Station */}
      {activeControlPort && (
        <div className="border-2 border-zinc-950 bg-white p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          <div className="md:col-span-5 flex flex-col items-center">
            <div className="relative w-full max-w-[230px] aspect-[9/19.5] bg-black border-4 border-zinc-950 overflow-hidden select-none">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                ref={imgRef}
                src={`/api/ios/${activeControlPort}/screenshot?t=${screenTick}`}
                alt={`Màn hình iPhone WDA :${activeControlPort}`}
                draggable={false}
                onPointerDown={onPointerDown}
                onPointerUp={onPointerUp}
                className="h-full w-full object-contain cursor-crosshair touch-none"
              />
              {marker && (
                <span
                  key={marker.id}
                  style={{ left: `${marker.xPct * 100}%`, top: `${marker.yPct * 100}%` }}
                  className="pointer-events-none absolute -ml-2.5 -mt-2.5 h-5 w-5 border-2 border-white outline-2 outline-black"
                />
              )}
            </div>
            <p className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-zinc-700">
              <MousePointerClick className="h-3.5 w-3.5" /> Bấm để Chạm · Kéo để Vuốt (WDA :{activeControlPort})
            </p>
          </div>

          <div className="md:col-span-7 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-display text-xs font-extrabold uppercase text-zinc-950">
                Điều khiển đơn lẻ iPhone (WDA :{activeControlPort})
              </h4>
              <button
                type="button"
                onClick={() => setScreenTick(Date.now())}
                className="inline-flex items-center gap-1 border border-zinc-950 px-2 py-1 text-[10px] font-bold uppercase"
              >
                <RefreshCw className="h-3 w-3" /> Làm mới
              </button>
            </div>

            {controlMsg && (
              <p className="border border-zinc-950 bg-zinc-50 px-2.5 py-1.5 text-xs font-semibold text-zinc-950">
                {controlMsg}
              </p>
            )}

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => void sendIosControl({ action: 'wake' }, 'Mở khóa (Unlock)')}
                className="flex items-center justify-center gap-1.5 bg-zinc-950 py-2 text-xs font-bold text-white"
              >
                <Sun className="h-3.5 w-3.5" /> Mở khóa
              </button>
              <button
                type="button"
                onClick={() => void sendIosControl({ action: 'key', keycode: 'BACK' }, 'Vuốt Quay lại')}
                className="flex items-center justify-center gap-1.5 border border-zinc-950 bg-white py-2 text-xs font-bold text-zinc-950 hover:bg-zinc-950 hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Quay lại
              </button>
              <button
                type="button"
                onClick={() => void sendIosControl({ action: 'key', keycode: 'HOME' }, 'Trang chủ (Home)')}
                className="flex items-center justify-center gap-1.5 border border-zinc-950 bg-white py-2 text-xs font-bold text-zinc-950 hover:bg-zinc-950 hover:text-white"
              >
                <Home className="h-3.5 w-3.5" /> Home
              </button>
              <button
                type="button"
                onClick={() => void sendIosControl({ action: 'key', keycode: 'VOLUME_UP' }, 'Tăng âm lượng')}
                className="flex items-center justify-center gap-1.5 border border-zinc-400 bg-white py-1.5 text-xs font-semibold text-zinc-900"
              >
                <Volume2 className="h-3.5 w-3.5" /> Vol +
              </button>
              <button
                type="button"
                onClick={() => void sendIosControl({ action: 'key', keycode: 'VOLUME_DOWN' }, 'Giảm âm lượng')}
                className="flex items-center justify-center gap-1.5 border border-zinc-400 bg-white py-1.5 text-xs font-semibold text-zinc-900"
              >
                <VolumeX className="h-3.5 w-3.5" /> Vol −
              </button>
              <button
                type="button"
                onClick={() => void sendIosControl({ action: 'key', keycode: 'POWER' }, 'Khóa màn hình')}
                className="flex items-center justify-center gap-1.5 border border-zinc-400 bg-white py-1.5 text-xs font-semibold text-zinc-900"
              >
                <Power className="h-3.5 w-3.5" /> Khóa
              </button>
            </div>

            <form onSubmit={handleSendText} className="flex gap-2">
              <input
                type="text"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Gõ văn bản gửi thẳng vào iPhone..."
                className="flex-1 border border-zinc-950 bg-white px-3 py-1.5 text-xs text-zinc-950"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 bg-zinc-950 px-3 py-1.5 text-xs font-bold uppercase text-white"
              >
                <Send className="h-3.5 w-3.5" /> Gửi
              </button>
            </form>
          </div>
        </div>
      )}

      {ready.length > 0 && (
        <p className="flex items-center gap-2 border border-zinc-950 bg-zinc-50 p-2.5 text-xs font-semibold text-zinc-950">
          <CheckCircle2 className="h-4 w-4" /> {ready.length} iPhone sẵn sàng điều khiển.
        </p>
      )}
      {!!data?.error && (
        <p role="alert" className="flex items-center gap-2 text-xs font-semibold text-zinc-950">
          <TriangleAlert className="h-4 w-4" /> {data.error}
        </p>
      )}
      {!!message && (
        <p role="status" className="text-xs font-medium text-zinc-700">
          {message}
        </p>
      )}
    </section>
  );
}
