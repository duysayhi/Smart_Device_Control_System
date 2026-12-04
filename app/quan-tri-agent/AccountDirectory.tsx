'use client';

import Link from 'next/link';
import { ArrowLeft, Search, ShieldCheck, Users } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';

type User = { id: string; email: string; display_name: string; auth_provider: string; last_login_at: string; admin: boolean; disabled_at: string | null };
type Directory = { users: User[]; counts: { total: number; disabled: number }; next: string | null };
const endpoint = '/api/agent-admin';
const date = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' });

export default function AgentAdministration() {
  const [filter, setFilter] = useState({ q: '', after: '', refresh: 0 });
  const [directory, setDirectory] = useState<Directory>();
  const [failure, setFailure] = useState<{ status?: number; message: string }>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const abort = new AbortController();
    const query = new URLSearchParams({ q: filter.q, after: filter.after });
    void (async () => {
      try {
        const response = await fetch(endpoint + '?' + query, { cache: 'no-store', signal: abort.signal });
        const result = await response.json();
        if (abort.signal.aborted) return;
        if (response.ok) setDirectory(result);
        else { setDirectory(undefined); setFailure({ status: response.status, message: result.error }); }
      } catch {
        if (!abort.signal.aborted) setFailure({ message: 'Không kết nối được với Agent.' });
      } finally {
        if (!abort.signal.aborted) setLoading(false);
      }
    })();
    return () => abort.abort();
  }, [filter]);

  function load(q: string, after = '') {
    setFailure(undefined);
    setLoading(true);
    setFilter(previous => ({ q, after, refresh: previous.refresh + 1 }));
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    load(String(new FormData(event.currentTarget).get('q') ?? ''));
  }

  async function change(user: User) {
    const disabled = !user.disabled_at;
    if (disabled && !window.confirm('Khóa ' + user.email + ' và đăng xuất các phiên của tài khoản này?')) return;
    setBusy(true);
    setFailure(undefined);
    try {
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, disabled }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      load(filter.q, filter.after);
    } catch (cause) {
      setFailure({ message: cause instanceof Error ? cause.message : 'Không lưu được thay đổi.' });
    } finally {
      setBusy(false);
    }
  }

  return <div className="pc-admin-shell">
    <aside className="pc-admin-sidebar">
      <div className="pc-admin-brand"><span><ShieldCheck aria-hidden="true" size={22} /></span>
        <div><strong>Phone Commander</strong><small>Quản trị Agent</small></div>
      </div>
      <nav aria-label="Điều hướng"><a href="#tai-khoan" aria-current="page"><Users size={18} aria-hidden="true" /> Tài khoản Agent</a></nav>
      <div className="pc-admin-sidebar-foot"><Link href="/"><ArrowLeft size={17} aria-hidden="true" /> Về Agent</Link></div>
    </aside>
    <main id="tai-khoan" className="pc-admin-main">
      <header className="pc-admin-header"><div>
        <h1>Tài khoản Agent</h1><p>Quản lý người đăng nhập vào Agent trên máy này.</p>
      </div></header>
      {directory && <dl className="admin-totals mb-5">
        <div><dt>Tổng tài khoản</dt><dd>{directory.counts.total}</dd></div>
        <div><dt>Hoạt động</dt><dd>{directory.counts.total - directory.counts.disabled}</dd></div>
        <div><dt>Đã khóa</dt><dd>{directory.counts.disabled}</dd></div>
      </dl>}
      <section className="admin-block" aria-label="Danh sách tài khoản" aria-busy={loading || busy}>
        {failure && <p role="alert" className="pc-admin-error">{failure.message}</p>}
        {failure?.status === 401 && <Link href="/login">Đăng nhập Agent</Link>}
        {loading && <p role="status">Đang tải tài khoản…</p>}
        {directory && <>
          <form onSubmit={search} className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1 text-sm">Email hoặc tên hiển thị
              <input name="q" type="search" maxLength={180} className="rounded-xl border border-slate-300 bg-white px-3 py-2" />
            </label>
            <button type="submit" disabled={loading || busy}><Search size={15} aria-hidden="true" /> Tìm</button>
          </form>
          {directory.users.length ? <div className="admin-table-wrap"><table className="admin-table">
            <thead><tr><th scope="col">Tài khoản</th><th scope="col">Vai trò</th><th scope="col">Đăng nhập gần nhất</th>
              <th scope="col">Trạng thái</th><th scope="col">Thao tác</th></tr></thead>
            <tbody>{directory.users.map(user => <tr key={user.id}>
              <td><strong>{user.display_name}</strong><br /><small>{user.email}</small></td>
              <td>{user.admin ? 'Quản trị Agent' : 'Người dùng Agent'}</td>
              <td>{date.format(new Date(user.last_login_at))}</td>
              <td>{user.disabled_at ? 'Đã khóa' : 'Hoạt động'}</td>
              <td>{user.admin ? 'Được bảo vệ' : <button type="button" disabled={busy || loading} onClick={() => void change(user)}>
                {user.disabled_at ? 'Mở khóa' : 'Khóa'}<span className="sr-only"> {user.email}</span>
              </button>}</td>
            </tr>)}</tbody>
          </table></div> : <p>Không tìm thấy tài khoản phù hợp.</p>}
          <div className="flex gap-2">
            {filter.after && <button type="button" disabled={loading || busy} onClick={() => load(filter.q)}>Trang đầu</button>}
            {directory.next && <button type="button" disabled={loading || busy} onClick={() => load(filter.q, directory.next ?? '')}>Trang tiếp</button>}
          </div>
        </>}
      </section>
    </main>
  </div>;
}
