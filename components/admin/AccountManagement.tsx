'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { planIds, remotePlans, type PlanId } from '@/lib/remote-access/plans';

type AccountRow = {
  id: string; email: string; plan: PlanId | null; admin: boolean; self: boolean;
  created_at: string; disabled_at: string | null;
  devices: number; online: number; sessions_week: number; sessions_total: number; last_active: string | null;
};
const when = (value: string | null) => value ? new Date(value).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
type AccountPage = { users: AccountRow[]; next: string | null; plansAvailable: boolean };

export function AccountManagement() {
  const [filter, setFilter] = useState({ search: '', after: '', revision: 0 });
  const [page, setPage] = useState<AccountPage>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const abort = new AbortController();
    const query = new URLSearchParams({ view: 'admin-users', q: filter.search });
    if (filter.after) query.set('after', filter.after);
    fetch('/api/remote-access?' + query, { cache: 'no-store', signal: AbortSignal.any([abort.signal, AbortSignal.timeout(15000)]) })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? 'Không thể tải tài khoản.');
        if (!abort.signal.aborted) setPage(data);
      }).catch(cause => {
        if (!abort.signal.aborted) setError(cause instanceof Error ? cause.message : 'Không thể tải tài khoản.');
      }).finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => abort.abort();
  }, [filter]);

  function load(search: string, after = '') {
    setLoading(true);
    setError('');
    setFilter(old => ({ search, after, revision: old.revision + 1 }));
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    load(String(new FormData(event.currentTarget).get('email') ?? '').trim());
  }

  async function change(body: { type: 'admin-set-plan'; userId: string; plan: PlanId } |
    { type: 'admin-set-disabled'; userId: string; disabled: boolean }) {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/remote-access', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
        signal: AbortSignal.timeout(15000),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'Không thể lưu thay đổi.');
      load(filter.search, filter.after);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể lưu thay đổi.');
    } finally { setBusy(false); }
  }

  return <section className="admin-block" aria-busy={loading || busy}>
    <form onSubmit={search} className="flex flex-wrap items-end gap-3 mb-4">
      <label className="grid gap-1 text-sm">Tìm theo email
        <input name="email" type="search" maxLength={254} autoComplete="off" className="rounded-xl border border-slate-300 bg-white px-3 py-2" />
      </label>
      <button className="pill pill-dark" disabled={loading || busy}>Tìm</button>
    </form>
    {error && <p role="alert" className="pc-admin-error">{error}</p>}
    {error && !page && <div><button type="button" disabled={loading || busy} onClick={() => load(filter.search, filter.after)}>Thử lại</button></div>}
    {loading ? <p role="status">Đang tải tài khoản…</p> : page && <>
      {!page.plansAvailable && <p className="remote-hint">Đổi gói sẽ khả dụng sau khi cập nhật database.</p>}
      {!page.users.length ? <p>Không tìm thấy tài khoản.</p> : <div className="admin-table-wrap">
        <table className="admin-table">
          <thead><tr><th scope="col">Email</th><th scope="col">Vai trò</th><th scope="col">Gói</th><th scope="col">Thiết bị</th><th scope="col">Phiên 7 ngày</th><th scope="col">Tổng phiên</th><th scope="col">Hoạt động cuối</th><th scope="col">Trạng thái</th><th scope="col">Thao tác</th></tr></thead>
          <tbody>{page.users.map(user => <tr key={user.id}>
            <td>{user.email}</td>
            <td>{user.admin ? 'Quản trị' : 'Kỹ thuật viên'}</td>
            <td>{user.plan === null ? '—' : <select aria-label={'Gói của ' + user.email} value={user.plan} disabled={busy}
              onChange={event => void change({ type: 'admin-set-plan', userId: user.id, plan: event.target.value as PlanId })}>
              {planIds.map(id => <option key={id} value={id}>{remotePlans[id].name}</option>)}
            </select>}</td>
            <td>{user.devices}{user.online ? <small> · {user.online} online</small> : null}</td>
            <td>{user.sessions_week}</td>
            <td>{user.sessions_total}</td>
            <td>{when(user.last_active)}</td>
            <td>{user.disabled_at ? 'Đã khóa' : 'Hoạt động'}</td>
            <td>{user.admin || user.self ? 'Được bảo vệ' : <button type="button" className="pill" disabled={busy}
              onClick={() => {
                if (!user.disabled_at && !window.confirm('Khóa ' + user.email + ' và kết thúc các phiên hỗ trợ đang mở?')) return;
                void change({ type: 'admin-set-disabled', userId: user.id, disabled: !user.disabled_at });
              }}>{user.disabled_at ? 'Mở khóa' : 'Khóa'}</button>}</td>
          </tr>)}</tbody>
        </table>
      </div>}
      <div className="flex gap-2 mt-4">
        {filter.after && <button type="button" className="pill" disabled={busy} onClick={() => load(filter.search)}>Trang đầu</button>}
        {page.next && <button type="button" className="pill" disabled={busy} onClick={() => load(filter.search, page.next!)}>Trang tiếp</button>}
      </div>
    </>}
  </section>;
}
