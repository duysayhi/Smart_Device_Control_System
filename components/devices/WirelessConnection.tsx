'use client';
import { useEffect, useState } from 'react';
import { Wifi } from 'lucide-react';
import type { WirelessSuggestion } from '@/lib/android/wireless-discovery';

export function WirelessConnection({ onConnected, initiallyOpen = false }: { onConnected: () => void; initiallyOpen?: boolean }) {
  const [open, setOpen] = useState(initiallyOpen);
  const [nearby, setNearby] = useState<WirelessSuggestion[]>([]);
  const [searchState, setSearchState] = useState<'looking' | 'ready' | 'failed'>('looking');
  const [host, setHost] = useState(''), [pairPort, setPairPort] = useState(''), [connectPort, setConnectPort] = useState('');
  const [code, setCode] = useState(''), [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  useEffect(() => {
    if (!open) return;
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const discover = async () => {
      if (!document.hidden) {
        try {
          const response = await fetch('/api/devices/wireless?discover=1', {
            cache: 'no-store',
            signal: AbortSignal.any([abort.signal, AbortSignal.timeout(4500)]),
          });
          if (!response.ok) throw new Error();
          const value: { discovered: WirelessSuggestion[] } = await response.json();
          if (!abort.signal.aborted) {
            setNearby(value.discovered);
            setSearchState('ready');
          }
        } catch {
          if (!abort.signal.aborted) {
            setNearby([]);
            setSearchState('failed');
          }
        }
      }
      if (!abort.signal.aborted) timer = setTimeout(discover, 4000);
    };
    void discover();
    return () => { abort.abort(); clearTimeout(timer); };
  }, [open]);

  function choose(endpoint: WirelessSuggestion) {
    if (endpoint.ip !== host) {
      setPairPort('');
      setConnectPort('');
      setCode('');
    }
    setHost(endpoint.ip);
    if (endpoint.kind === 'pair') {
      setPairPort(String(endpoint.port));
      setCode('');
    } else {
      setConnectPort(String(endpoint.port));
    }
  }
  async function operate(operation: 'pair' | 'connect' | 'disconnect') {
    setBusy(true); setMessage('');
    try {
      const response = await fetch('/api/devices/wireless', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ operation, host: host.trim(), port: Number(operation === 'pair' ? pairPort : connectPort), ...(operation === 'pair' ? { code } : {}) }) });
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.error || 'Không thể kết nối.');
      if (operation === 'pair') {
        setCode('');
        const matchingPorts = new Set(nearby.filter(device => device.ip === host && device.kind === 'connect').map(device => device.port));
        if (matchingPorts.size === 1) setConnectPort(String([...matchingPorts][0]));
        setMessage('Đã ghép đôi. Kiểm tra cổng kết nối trên điện thoại, rồi bấm Kết nối.');
        onConnected();
      }
      else { setMessage(operation === 'connect' ? 'Đã kết nối. Đang cập nhật danh sách thiết bị.' : 'Đã ngắt kết nối.'); onConnected(); }
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Kết nối thất bại.'); }
    finally { setBusy(false); }
  }
  return <details open={open} onToggle={event => {
    if (open === event.currentTarget.open) return;
    setOpen(event.currentTarget.open);
    if (event.currentTarget.open) { setNearby([]); setSearchState('looking'); }
  }} className="rounded-xl border border-slate-200 bg-white p-4 text-xs mb-4">
    <summary className="font-semibold text-slate-700 cursor-pointer"><Wifi size={14} className="inline mr-2" />Kết nối Android qua Wi-Fi</summary>
    <p className="text-slate-500 mt-3">Android 11+: bật Gỡ lỗi không dây, chọn Ghép đôi bằng mã. Máy tính và điện thoại cần cùng mạng. Cổng ghép đôi và cổng kết nối thường khác nhau.</p>
    <div className="mt-3 space-y-2" aria-label="Thiết bị Android cùng mạng">
      <h4 className="font-semibold">Thiết bị cùng mạng</h4>
      {nearby.length === 0 && <p role="status" className="text-slate-500">
        {searchState === 'looking' ? 'Đang tìm Android cùng mạng…' : searchState === 'failed'
          ? 'Chưa đọc được danh sách. Bạn có thể nhập địa chỉ trên điện thoại.'
          : 'Chưa thấy Android đang bật Gỡ lỗi không dây.'}
      </p>}
      <div className="flex flex-wrap gap-2">
        {[...nearby].sort((a, b) => Number(b.kind === 'pair') - Number(a.kind === 'pair')).map(endpoint =>
          <button key={`${endpoint.kind}:${endpoint.ip}:${endpoint.port}`} type="button" disabled={busy}
            className="rounded-lg border border-slate-200 px-2.5 py-2 text-slate-800 hover:bg-slate-100 disabled:opacity-50"
            onClick={() => choose(endpoint)}>
            {endpoint.kind === 'pair' ? 'Ghép bằng mã' : 'Chọn để kết nối'} · {endpoint.ip}:{endpoint.port}
          </button>,
        )}
      </div>
    </div>
    <fieldset disabled={busy} className="mt-3 grid grid-cols-2 gap-2 disabled:opacity-60">
      <label className="col-span-2">IP điện thoại<input value={host} onChange={e => setHost(e.target.value)} placeholder="192.168.1.20" className="block w-full border rounded p-2 mt-1" /></label>
      <label>Cổng ghép đôi<input inputMode="numeric" value={pairPort} onChange={e => setPairPort(e.target.value)} className="block w-full border rounded p-2 mt-1" /></label>
      <label>Mã 6 chữ số<input type="password" autoComplete="off" inputMode="numeric" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} className="block w-full border rounded p-2 mt-1" /></label>
      <button type="button" onClick={() => void operate('pair')} disabled={!host || !pairPort || code.length !== 6} className="border rounded p-2 disabled:opacity-50">1. Ghép đôi</button>
      <label>Cổng kết nối<input inputMode="numeric" value={connectPort} onChange={e => setConnectPort(e.target.value)} className="block w-full border rounded p-2 mt-1" /></label>
      <button type="button" onClick={() => void operate('connect')} disabled={!host || !connectPort} className="bg-indigo-600 text-white rounded p-2 disabled:opacity-50">2. Kết nối</button>
      <button type="button" onClick={() => void operate('disconnect')} disabled={!host || !connectPort} className="border rounded p-2 disabled:opacity-50">Ngắt kết nối</button>
    </fieldset>
    {message && <p role="status" className="mt-2 text-slate-600">{message}</p>}
  </details>;
}
