'use client';

import {
  ArrowLeft,
  Home,
  LayoutGrid,
  Power,
  RefreshCw,
  Send,
  Smartphone,
  Sun,
  Terminal,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent, type PointerEvent, type WheelEvent } from 'react';

type BridgeDevice = {
  serial: string;
  status: string;
  model: string;
  transport: 'usb' | 'wireless';
};

type TapMarker = { xPct: number; yPct: number; id: number };

// Matches scripts/local-device-bridge.mjs (`npm run bridge:local`); the Rust core uses 47821.
const DEFAULT_BRIDGE_URL = 'http://127.0.0.1:43123';

// fetch() rejects with a bare TypeError when Chrome's Local Network Access permission
// is denied, the bridge is not running, or CORS fails; the browser does not say which.
function bridgeConnectError(err: unknown, baseUrl: string) {
  if (err instanceof DOMException && err.name === 'TimeoutError') {
    return `Bridge tại ${baseUrl} không phản hồi. Kiểm tra cửa sổ terminal của bridge.`;
  }
  if (err instanceof TypeError) {
    return `Không gọi được Bridge tại ${baseUrl}. Kiểm tra: (1) đã chạy "npm run bridge:local" trên máy cắm điện thoại và đúng cổng; ` +
      '(2) khi Chrome hỏi quyền truy cập thiết bị trong mạng cục bộ, hãy chọn "Cho phép". ' +
      'Nếu lỡ chặn: bấm biểu tượng bên trái thanh địa chỉ → Mạng cục bộ (Local network access) → Cho phép, rồi tải lại trang.';
  }
  return err instanceof Error ? err.message : 'Không kết nối được Local Bridge.';
}

export function LocalBridgeControlPanel() {
  const [bridgeUrl, setBridgeUrl] = useState(DEFAULT_BRIDGE_URL);
  const [token, setToken] = useState('');
  const [connected, setConnected] = useState(false);
  const [devices, setDevices] = useState<BridgeDevice[]>([]);
  const [selectedSerial, setSelectedSerial] = useState('');
  const [screenUrl, setScreenUrl] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [textInput, setTextInput] = useState('');
  const [wirelessAddr, setWirelessAddr] = useState('');
  const [wirelessCode, setWirelessCode] = useState('');
  const [marker, setMarker] = useState<TapMarker | null>(null);
  const [dragLine, setDragLine] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const screenBlobRef = useRef<string>('');
  const screenshotInFlightRef = useRef(false);
  const wheelCooldownRef = useRef(0);
  const dragStartRef = useRef<{ xPct: number; yPct: number; clientX: number; clientY: number } | null>(null);

  useEffect(() => {
    try {
      const savedUrl = window.sessionStorage.getItem('pc_bridge_url');
      const savedToken = window.sessionStorage.getItem('pc_bridge_token');
      if (savedUrl) setBridgeUrl(savedUrl);
      if (savedToken) setToken(savedToken);
    } catch {
      // ignore storage errors
    }
  }, []);

  const cleanBaseUrl = bridgeUrl.trim().replace(/\/+$/, '');

  const bridgeFetch = useCallback(
    async (path: string, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      if (token.trim()) headers.set('X-Bridge-Token', token.trim());
      return fetch(`${cleanBaseUrl}${path}`, {
        ...init,
        headers,
        cache: 'no-store',
        signal: init?.signal ?? AbortSignal.timeout(12000),
      });
    },
    [cleanBaseUrl, token],
  );

  const loadScreenshot = useCallback(
    async (serial: string) => {
      if (!serial || !token.trim() || screenshotInFlightRef.current) return;
      screenshotInFlightRef.current = true;
      try {
        const res = await bridgeFetch(`/devices/${encodeURIComponent(serial)}/screenshot`);
        if (!res.ok) return;
        const blob = await res.blob();
        const nextUrl = URL.createObjectURL(blob);
        if (screenBlobRef.current) URL.revokeObjectURL(screenBlobRef.current);
        screenBlobRef.current = nextUrl;
        setScreenUrl(nextUrl);
      } catch {
        // silent on background refresh
      } finally {
        screenshotInFlightRef.current = false;
      }
    },
    [bridgeFetch, token],
  );

  useEffect(() => {
    return () => {
      if (screenBlobRef.current) URL.revokeObjectURL(screenBlobRef.current);
    };
  }, []);

  const connectBridge = useCallback(
    async (event?: FormEvent) => {
      event?.preventDefault();
      setBusy(true);
      setErrorMsg('');
      setStatusMsg('');
      try {
        try {
          window.sessionStorage.setItem('pc_bridge_url', cleanBaseUrl);
          window.sessionStorage.setItem('pc_bridge_token', token.trim());
        } catch {
          // ignore
        }

        const healthRes = await bridgeFetch('/health');
        const health = await healthRes.json();
        if (!health.adbAvailable || !health.controlAvailable) {
          throw new Error('Bridge đang chạy nhưng máy tính chưa sẵn sàng ADB (kiểm tra adb trong PATH).');
        }

        const devRes = await bridgeFetch('/devices');
        const devJson = await devRes.json();
        if (!devRes.ok) {
          throw new Error(devJson.error ?? 'Sai Bridge Token hoặc bị từ chối kết nối.');
        }

        const list: BridgeDevice[] = devJson.devices ?? [];
        setDevices(list);
        setConnected(true);

        const ready = list.find(d => d.status === 'device') ?? list[0];
        const nextSerial = ready?.serial ?? '';
        setSelectedSerial(prev => (list.some(d => d.serial === prev) ? prev : nextSerial));
        setStatusMsg(
          list.length
            ? `Đã kết nối Bridge v${health.version ?? 2} · ${list.length} thiết bị.`
            : 'Đã kết nối Bridge nhưng chưa thấy điện thoại nào (hãy cắm cáp USB hoặc kết nối Wi-Fi ADB).',
        );
        if (nextSerial) void loadScreenshot(nextSerial);
      } catch (err) {
        setConnected(false);
        setErrorMsg(bridgeConnectError(err, cleanBaseUrl));
      } finally {
        setBusy(false);
      }
    },
    [bridgeFetch, cleanBaseUrl, loadScreenshot, token],
  );

  useEffect(() => {
    if (!connected || !selectedSerial || !autoRefresh) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const loop = async () => {
      if (!active) return;
      if (!document.hidden) {
        await loadScreenshot(selectedSerial);
      }
      if (active) {
        timer = setTimeout(() => void loop(), 350);
      }
    };
    void loop();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [connected, selectedSerial, autoRefresh, loadScreenshot]);

  async function sendControl(payload: Record<string, unknown>, label: string) {
    if (!selectedSerial) return;
    setErrorMsg('');
    try {
      const res = await bridgeFetch(`/devices/${encodeURIComponent(selectedSerial)}/control`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Lệnh điều khiển thất bại.');
      setStatusMsg(`Đã gửi: ${label}`);
      setTimeout(() => void loadScreenshot(selectedSerial), 420);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lỗi gửi lệnh điều khiển.');
    }
  }

  function getRelativeCoords(event: PointerEvent<HTMLImageElement>) {
    const rect = imgRef.current?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return null;
    return {
      xPct: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
      yPct: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
      clientX: event.clientX,
      clientY: event.clientY,
    };
  }

  function handlePointerDown(event: PointerEvent<HTMLImageElement>) {
    if (!connected || !selectedSerial) return;
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // ignore if unsupported
    }
    const coords = getRelativeCoords(event);
    if (coords) {
      dragStartRef.current = coords;
      setDragLine({ x1: coords.xPct, y1: coords.yPct, x2: coords.xPct, y2: coords.yPct });
    }
  }

  function handlePointerMove(event: PointerEvent<HTMLImageElement>) {
    const start = dragStartRef.current;
    if (!start) return;
    const cur = getRelativeCoords(event);
    if (cur) {
      setDragLine({ x1: start.xPct, y1: start.yPct, x2: cur.xPct, y2: cur.yPct });
    }
  }

  function handlePointerUp(event: PointerEvent<HTMLImageElement>) {
    const start = dragStartRef.current;
    dragStartRef.current = null;
    setDragLine(null);
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // ignore
    }
    if (!start || !connected || !selectedSerial) return;
    const end = getRelativeCoords(event);
    if (!end) return;

    const dist = Math.hypot(end.clientX - start.clientX, end.clientY - start.clientY);
    if (dist < 14) {
      setMarker({ xPct: end.xPct, yPct: end.yPct, id: Date.now() });
      void sendControl(
        { action: 'tap', xPct: end.xPct, yPct: end.yPct },
        `Chạm (${Math.round(end.xPct * 100)}%, ${Math.round(end.yPct * 100)}%)`,
      );
    } else {
      const durationMs = Math.max(120, Math.min(420, Math.round(dist * 1.4)));
      void sendControl(
        {
          action: 'swipe',
          x1Pct: start.xPct,
          y1Pct: start.yPct,
          x2Pct: end.xPct,
          y2Pct: end.yPct,
          durationMs,
        },
        `Vuốt (${Math.round(start.xPct * 100)}%,${Math.round(start.yPct * 100)}% → ${Math.round(end.xPct * 100)}%,${Math.round(end.yPct * 100)}%)`,
      );
    }
  }

  function handleWheel(event: WheelEvent<HTMLImageElement>) {
    if (!connected || !selectedSerial) return;
    const now = Date.now();
    if (now - wheelCooldownRef.current < 450) return;
    wheelCooldownRef.current = now;
    // The bridge only accepts explicit coordinates; wheel down scrolls content down (finger moves up).
    const down = event.deltaY > 0;
    void sendControl(
      { action: 'swipe', x1Pct: 0.5, y1Pct: down ? 0.7 : 0.35, x2Pct: 0.5, y2Pct: down ? 0.35 : 0.7, durationMs: 220 },
      down ? 'Cuộn xuống' : 'Cuộn lên',
    );
  }

  async function handleSendText(event: FormEvent) {
    event.preventDefault();
    const value = textInput.trim();
    if (!value) return;
    await sendControl({ action: 'text', text: value, submit: true }, `Nhập chữ "${value}"`);
    setTextInput('');
  }

  async function handleWireless(mode: 'connect' | 'pair') {
    const addr = wirelessAddr.trim();
    if (!addr) {
      setErrorMsg('Nhập địa chỉ IP:Port của điện thoại (ví dụ 192.168.1.50:5555).');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await bridgeFetch('/wireless', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, address: addr, code: wirelessCode.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Kết nối không dây thất bại.');
      setStatusMsg(json.output || 'Đã gửi lệnh kết nối không dây.');
      await connectBridge();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lỗi kết nối ADB không dây.');
    } finally {
      setBusy(false);
    }
  }

  const selected = devices.find(d => d.serial === selectedSerial);
  const keys: { label: string; icon: typeof Home; payload: Record<string, unknown>; primary?: boolean; title?: string }[] = [
    { label: 'Đánh thức', icon: Sun, payload: { action: 'wake' }, primary: true, title: 'Bật màn hình và gỡ khoá màn hình không có mật khẩu' },
    { label: 'Back', icon: ArrowLeft, payload: { action: 'key', keycode: 'BACK' } },
    { label: 'Home', icon: Home, payload: { action: 'key', keycode: 'HOME' } },
    { label: 'Đa nhiệm', icon: LayoutGrid, payload: { action: 'key', keycode: 'APP_SWITCH' } },
    { label: 'Vol +', icon: Volume2, payload: { action: 'key', keycode: 'VOLUME_UP' } },
    { label: 'Vol −', icon: VolumeX, payload: { action: 'key', keycode: 'VOLUME_DOWN' } },
    { label: 'Nguồn', icon: Power, payload: { action: 'key', keycode: 'POWER' }, title: 'Tắt màn hình. Máy có PIN sẽ phải mở khoá trên điện thoại' },
  ];

  return (
    <section className="remote-panel bridge-panel">
      <header className="bridge-head">
        <div>
          <p className="remote-eyebrow"><Terminal aria-hidden="true" size={15} /> Điều khiển trực tiếp</p>
          <h2>Điều khiển điện thoại qua cáp USB</h2>
          <p className="remote-hint">Xem màn hình và chạm, vuốt, gõ chữ trên điện thoại đang cắm vào máy tính chạy bridge.</p>
        </div>
        <span className="remote-chip" data-online={connected}>
          {connected ? `Bridge online · ${devices.length} máy` : 'Chưa kết nối'}
        </span>
      </header>

      <details className="bridge-details" open={!connected}>
        <summary>{connected ? `Kết nối: ${cleanBaseUrl}` : 'Kết nối bridge'}</summary>
        <form onSubmit={connectBridge} className="bridge-connect">
          <label className="block">
            Địa chỉ bridge
            <input id="bridge-url" className="remote-field" type="url" value={bridgeUrl} onChange={e => setBridgeUrl(e.target.value)}
              placeholder="http://127.0.0.1:43123" required />
          </label>
          <label className="block">
            Bridge token
            <input id="bridge-token" className="remote-field" type="password" value={token} onChange={e => setToken(e.target.value)}
              placeholder="Dán mã từ cửa sổ terminal bridge" required />
          </label>
          <button type="submit" className="remote-btn remote-btn-primary" disabled={busy}>
            <RefreshCw aria-hidden="true" size={15} /> {busy ? 'Đang kết nối…' : connected ? 'Làm mới thiết bị' : 'Kết nối bridge'}
          </button>
        </form>
        <details className="bridge-help">
          <summary>Cách bật bridge</summary>
          <ol>
            <li>Trên máy tính cắm điện thoại, chạy <code>npm run bridge:local</code> (cổng <code>43123</code>). Bản Rust: <code>npm run rust:start</code> (cổng <code>47821</code>).</li>
            <li>Sao chép dòng <strong>Bridge Token</strong> trong cửa sổ terminal và dán vào ô trên.</li>
            <li>Khi Chrome hỏi quyền truy cập thiết bị trong mạng cục bộ, chọn <strong>Cho phép</strong>.</li>
            <li>Muốn điều khiển qua Internet: mở tunnel HTTPS (cloudflared, ngrok) tới cổng đó và dùng địa chỉ tunnel.</li>
          </ol>
        </details>
      </details>

      {errorMsg && <p role="alert" className="remote-alert">{errorMsg}</p>}
      {statusMsg && <p role="status" className="remote-hint">{statusMsg}</p>}

      {connected && (
        <div className="bridge-grid">
          <div className="bridge-screen">
            <div className="bridge-screen-bar">
              <strong>{selected ? selected.model : 'Màn hình'}</strong>
              <div className="remote-row">
                <button type="button" className="remote-btn bridge-mini" aria-pressed={autoRefresh} onClick={() => setAutoRefresh(v => !v)}>
                  {autoRefresh ? 'Tự làm mới: bật' : 'Tự làm mới: tắt'}
                </button>
                <button type="button" className="remote-btn bridge-mini" aria-label="Làm mới màn hình" onClick={() => void loadScreenshot(selectedSerial)}>
                  <RefreshCw size={13} />
                </button>
              </div>
            </div>
            <div className="bridge-screen-frame">
              {screenUrl ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    ref={imgRef}
                    src={screenUrl}
                    alt="Màn hình thiết bị Android"
                    draggable={false}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onWheel={handleWheel}
                  />
                  {dragLine && (
                    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="bridge-overlay">
                      <line x1={dragLine.x1 * 100} y1={dragLine.y1 * 100} x2={dragLine.x2 * 100} y2={dragLine.y2 * 100}
                        stroke="#ffffff" strokeWidth="1.5" strokeDasharray="3 2" />
                    </svg>
                  )}
                  {marker && (
                    <span key={marker.id} className="bridge-marker" style={{ left: `${marker.xPct * 100}%`, top: `${marker.yPct * 100}%` }} />
                  )}
                </>
              ) : (
                <p className="bridge-screen-empty">
                  {selectedSerial ? 'Đang tải màn hình thiết bị…' : 'Chọn thiết bị để hiển thị và chạm trực tiếp.'}
                </p>
              )}
            </div>
            <p className="remote-hint">Bấm lên ảnh để <strong>chạm</strong>, kéo để <strong>vuốt</strong>, lăn chuột để <strong>cuộn</strong>.</p>
          </div>

          <div className="bridge-controls">
            {devices.length > 1 && (
              <label className="block">
                Thiết bị
                <select id="bridge-device" className="remote-field" value={selectedSerial} onChange={e => {
                  setSelectedSerial(e.target.value);
                  void loadScreenshot(e.target.value);
                }}>
                  {devices.map(d => (
                    <option key={d.serial} value={d.serial}>{d.model} · {d.transport === 'wireless' ? 'Wi-Fi' : 'USB'} · {d.serial}</option>
                  ))}
                </select>
              </label>
            )}
            {devices.length === 1 && selected && (
              <p className="bridge-device-line">
                <Smartphone aria-hidden="true" size={16} /> <strong>{selected.model}</strong>
                <span>{selected.transport === 'wireless' ? 'Wi-Fi' : 'USB'} · {selected.serial}</span>
              </p>
            )}
            {!devices.length && <p className="remote-hint">Chưa thấy điện thoại nào. Cắm cáp USB (bật Gỡ lỗi USB) rồi bấm Làm mới thiết bị.</p>}

            <div className="bridge-group">
              <p className="remote-eyebrow">Phím</p>
              <div className="bridge-keys">
                {keys.map(({ label, icon: Icon, payload, primary, title }) => (
                  <button key={label} type="button" title={title} className={primary ? 'remote-btn remote-btn-primary' : 'remote-btn'}
                    disabled={!selectedSerial} onClick={() => void sendControl(payload, label)}>
                    <Icon aria-hidden="true" size={15} /> {label}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleSendText} className="bridge-group">
              <label className="block" htmlFor="bridge-text">Gõ chữ vào ô đang chọn trên điện thoại</label>
              <div className="bridge-text">
                <input id="bridge-text" className="remote-field" type="text" value={textInput} onChange={e => setTextInput(e.target.value)}
                  placeholder="Nội dung, gửi kèm Enter" disabled={!selectedSerial} />
                <button type="submit" className="remote-btn remote-btn-primary" disabled={!selectedSerial || !textInput.trim()}>
                  <Send aria-hidden="true" size={15} /> Gửi
                </button>
              </div>
              <p className="remote-hint">Chạm vào ô nhập trên màn hình trước. Bàn phím tiếng Việt (Telex) có thể đổi chữ khi gõ.</p>
            </form>

            <details className="bridge-details">
              <summary><Wifi aria-hidden="true" size={14} /> Thêm điện thoại qua Wi-Fi (không cần cáp)</summary>
              <div className="bridge-wireless">
                <label className="block">
                  IP:cổng trên điện thoại
                  <input id="bridge-wifi-addr" className="remote-field" type="text" value={wirelessAddr} onChange={e => setWirelessAddr(e.target.value)} placeholder="192.168.1.50:5555" />
                </label>
                <label className="block">
                  Mã 6 số (khi ghép)
                  <input id="bridge-wifi-code" className="remote-field" type="text" inputMode="numeric" maxLength={6} value={wirelessCode} onChange={e => setWirelessCode(e.target.value)} placeholder="123456" />
                </label>
                <div className="remote-row">
                  <button type="button" className="remote-btn" disabled={busy} onClick={() => void handleWireless('pair')}>Ghép</button>
                  <button type="button" className="remote-btn remote-btn-primary" disabled={busy} onClick={() => void handleWireless('connect')}>Kết nối</button>
                </div>
              </div>
            </details>
          </div>
        </div>
      )}
    </section>
  );
}
