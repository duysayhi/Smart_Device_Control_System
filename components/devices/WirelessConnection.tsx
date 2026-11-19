'use client';
import { useState } from 'react';
import { Wifi } from 'lucide-react';

export function WirelessConnection({ onConnected }: { onConnected: () => void }) {
  const [host, setHost] = useState(''), [pairPort, setPairPort] = useState(''), [connectPort, setConnectPort] = useState('');
  const [code, setCode] = useState(''), [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  async function operate(operation: 'pair' | 'connect' | 'disconnect') {
    setBusy(true); setMessage('');
    try {
      const response = await fetch('/api/devices/wireless', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ operation, host: host.trim(), port: Number(operation === 'pair' ? pairPort : connectPort), ...(operation === 'pair' ? { code } : {}) }) });
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.error || 'Không thể kết nối.');
      if (operation === 'pair') { setCode(''); setMessage('Đã ghép đôi. Nhập cổng kết nối ở màn hình Gỡ lỗi không dây rồi bấm Kết nối.'); }
      else { setMessage(operation === 'connect' ? 'Đã kết nối. Đang cập nhật danh sách thiết bị.' : 'Đã ngắt kết nối.'); onConnected(); }
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Kết nối thất bại.'); }
    finally { setBusy(false); }
  }
  return <details className="rounded-xl border border-slate-200 bg-white p-4 text-xs mb-4">
    <summary className="font-semibold text-slate-700 cursor-pointer"><Wifi size={14} className="inline mr-2" />Kết nối Android qua Wi-Fi</summary>
    <p className="text-slate-500 mt-3">Android 11+: bật Gỡ lỗi không dây, chọn Ghép đôi bằng mã. Máy tính và điện thoại cần cùng mạng. Cổng ghép đôi và cổng kết nối thường khác nhau.</p>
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
