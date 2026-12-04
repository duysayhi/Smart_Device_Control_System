'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';

const when = (value: string | null) => value
  ? new Date(value).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
  : '—';
const stateNames: Record<string, string> = { REQUESTED: 'Chờ đồng ý', ACCEPTED: 'Đang hỗ trợ', REJECTED: 'Bị từ chối', ENDED: 'Đã kết thúc', EXPIRED: 'Hết hạn' };

async function adminPost(body: object) {
  const response = await fetch('/api/remote-access', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? 'Không thể lưu thay đổi.');
}

/** Loads one admin view and re-loads it after an action; shared by the Devices and Sessions tabs. */
function useAdminView<T>(view: string, query: string, field: 'devices' | 'sessions') {
  const [rows, setRows] = useState<T[]>();
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    const params = new URLSearchParams({ view, q: query });
    fetch('/api/remote-access?' + params, { cache: 'no-store', signal: AbortSignal.any([abort.signal, AbortSignal.timeout(15000)]) })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? 'Không tải được dữ liệu.');
        if (!abort.signal.aborted) { setRows(data[field] as T[]); setError(''); }
      })
      .catch(cause => { if (!abort.signal.aborted) setError(cause instanceof Error ? cause.message : 'Không tải được dữ liệu.'); });
    return () => abort.abort();
  }, [view, query, field, revision]);
  const reload = useCallback(() => setRevision(r => r + 1), []);
  return { rows, error, reload, setError };
}

type DeviceRow = { id: string; display_name: string; platform: string; owner: string; created_at: string; last_seen_at: string | null; online: boolean; active: boolean };

export function AdminDevices() {
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const { rows, error, reload, setError } = useAdminView<DeviceRow>('admin-devices', query, 'devices');

  async function revoke(device: DeviceRow) {
    if (!window.confirm(`Thu hồi "${device.display_name}" của ${device.owner}? Máy sẽ phải ghép lại bằng mã mới.`)) return;
    setBusy(true);
    try { await adminPost({ type: 'admin-revoke-device', deviceId: device.id }); reload(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Không thu hồi được thiết bị.'); }
    finally { setBusy(false); }
  }

  return <section className="admin-block" aria-busy={!rows || busy}>
    <form className="admin-filter" onSubmit={(event: FormEvent<HTMLFormElement>) => { event.preventDefault(); setQuery(String(new FormData(event.currentTarget).get('q') ?? '').trim()); }}>
      <label>Tìm theo tên máy hoặc email chủ<input name="q" type="search" maxLength={254} autoComplete="off" /></label>
      <button className="pc-admin-primary" disabled={busy}>Tìm</button>
    </form>
    {error && <p role="alert" className="pc-admin-error">{error}</p>}
    {!rows ? <p role="status">Đang tải thiết bị…</p> : !rows.length ? <p>Chưa có thiết bị nào{query ? ' khớp với tìm kiếm' : ''}.</p> :
      <div className="admin-table-wrap"><table className="admin-table">
        <thead><tr><th scope="col">Thiết bị</th><th scope="col">Chủ sở hữu</th><th scope="col">Trạng thái</th><th scope="col">Thấy lần cuối</th><th scope="col">Ghép lúc</th><th scope="col">Thao tác</th></tr></thead>
        <tbody>{rows.map(device => <tr key={device.id}>
          <td>{device.display_name} <small>{device.platform === 'IOS' ? 'iPhone' : 'Android'}</small></td>
          <td>{device.owner}</td>
          <td><span className="admin-state" data-state={device.active ? 'ACCEPTED' : device.online ? 'REQUESTED' : 'ENDED'}>{device.active ? 'Đang có phiên' : device.online ? 'Online' : 'Ngoại tuyến'}</span></td>
          <td>{when(device.last_seen_at)}</td>
          <td>{when(device.created_at)}</td>
          <td><button type="button" disabled={busy} onClick={() => void revoke(device)}>Thu hồi</button></td>
        </tr>)}</tbody>
      </table></div>}
    {rows && rows.length >= 200 && <p className="admin-note">Đang hiện 200 thiết bị hoạt động gần nhất. Dùng ô tìm kiếm để thu hẹp.</p>}
  </section>;
}

type SessionRow = { id: string; created_at: string; accepted_at: string | null; ended_at: string | null; state: string; open: boolean; device: string; platform: string; technician: string };

export function AdminSessions() {
  const [busy, setBusy] = useState(false);
  const { rows, error, reload, setError } = useAdminView<SessionRow>('admin-sessions', '', 'sessions');

  async function end(session: SessionRow) {
    if (!window.confirm(`Kết thúc phiên trên "${session.device}" của ${session.technician}?`)) return;
    setBusy(true);
    try { await adminPost({ type: 'admin-end-session', sessionId: session.id }); reload(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Không kết thúc được phiên.'); }
    finally { setBusy(false); }
  }

  const open = rows?.filter(row => row.open).length ?? 0;
  return <section className="admin-block" aria-busy={!rows || busy}>
    <div className="admin-filter"><p>{rows ? `${open} phiên đang mở · ${rows.length} phiên gần nhất` : ' '}</p><button type="button" disabled={busy} onClick={reload}>Làm mới</button></div>
    {error && <p role="alert" className="pc-admin-error">{error}</p>}
    {!rows ? <p role="status">Đang tải phiên hỗ trợ…</p> : !rows.length ? <p>Chưa có phiên hỗ trợ nào.</p> :
      <div className="admin-table-wrap"><table className="admin-table">
        <thead><tr><th scope="col">Bắt đầu</th><th scope="col">Thiết bị</th><th scope="col">Kỹ thuật viên</th><th scope="col">Trạng thái</th><th scope="col">Khách đồng ý</th><th scope="col">Kết thúc</th><th scope="col">Thao tác</th></tr></thead>
        <tbody>{rows.map(session => <tr key={session.id}>
          <td>{when(session.created_at)}</td>
          <td>{session.device} <small>{session.platform === 'IOS' ? 'iPhone' : 'Android'}</small></td>
          <td>{session.technician}</td>
          <td><span className="admin-state" data-state={session.state}>{stateNames[session.state] ?? session.state}</span></td>
          <td>{when(session.accepted_at)}</td>
          <td>{when(session.ended_at)}</td>
          <td>{session.open ? <button type="button" disabled={busy} onClick={() => void end(session)}>Kết thúc</button> : '—'}</td>
        </tr>)}</tbody>
      </table></div>}
  </section>;
}

export type ReleaseInfo = {
  windows: { version: string; bytes: number; sha256: string; url: string; signed: boolean } | null;
  android: { url: string; platform: string } | null;
};

/** What customers can download right now, read from the signed update channel and release config. */
export function AdminReleases({ release }: { release: ReleaseInfo }) {
  const { windows, android } = release;
  return <section className="admin-release">
    <article className="admin-block">
      <h2>Ứng dụng Windows (Agent)</h2>
      {windows ? <dl className="admin-facts">
        <div><dt>Phiên bản đang phát</dt><dd>{windows.version}</dd></div>
        <div><dt>Kích thước</dt><dd>{(windows.bytes / 1024 / 1024).toFixed(1)} MB</dd></div>
        <div><dt>SHA-256</dt><dd className="admin-hash">{windows.sha256}</dd></div>
        <div><dt>Kênh cập nhật</dt><dd>{windows.signed ? 'Đã ký, khớp khoá trong Agent' : 'Chữ ký không hợp lệ'}</dd></div>
        <div><dt>Đường tải</dt><dd><a href={windows.url} rel="noopener noreferrer">{windows.url.replace(/^https:\/\//, '')}</a></dd></div>
      </dl> : <p className="pc-admin-error">Không đọc được kênh cập nhật (public/agent-update.json).</p>}
      <p className="admin-note">Phát bản mới: build bộ cài, ký bằng <code>scripts/sign-desktop-update.cjs</code>, đưa lên GitHub Release cùng số phiên bản, rồi deploy. Nút tải tự theo kênh cập nhật.</p>
    </article>
    <article className="admin-block">
      <h2>Ứng dụng Android (Companion)</h2>
      {android ? <dl className="admin-facts">
        <div><dt>Kênh phát</dt><dd>{android.platform === 'play' ? 'Google Play' : android.platform === 'limited' ? 'APK – phân phối giới hạn' : 'APK'}</dd></div>
        <div><dt>Đường tải</dt><dd><a href={android.url} rel="noopener noreferrer">{android.url.replace(/^https:\/\//, '')}</a></dd></div>
      </dl> : <p className="pc-admin-error">Chưa có bản Android công khai. Nút tải đang đưa khách tới app nhận hỗ trợ trên web. Đặt <code>ANDROID_COMPANION_RELEASE_URL</code> khi đã đưa APK lên.</p>}
    </article>
    <article className="admin-block">
      <h2>iPhone</h2>
      <p>Chưa có app iOS. Khách iPhone dùng app nhận hỗ trợ trên web (Safari). iOS không cho app bên thứ ba điều khiển máy; app native chỉ xem màn hình và hướng dẫn.</p>
    </article>
  </section>;
}
