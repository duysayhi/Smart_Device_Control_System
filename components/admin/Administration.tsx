'use client';

import Link from 'next/link';
import { Activity, ArrowLeft, ArrowRight, Download, Headset, LayoutDashboard, LogOut, MonitorSmartphone, ShieldCheck, Smartphone, Users } from 'lucide-react';
import { useEffect, useState, useSyncExternalStore, type FormEvent } from 'react';
import { currentAccount, postConsole, type ConsoleAccount } from '@/lib/remote-access/console-session';
import { desktopAgentBackPath, desktopServerSnapshot, isDesktopWindow, subscribeDesktopWindow } from '@/lib/desktop-navigation';
import { AccountManagement } from './AccountManagement';
import { AdminDevices, AdminReleases, AdminSessions, type ReleaseInfo } from './AdminActivity';
import { AdminOverview } from './AdminDashboard';

const subscribeHash = (callback: () => void) => {
  window.addEventListener('hashchange', callback);
  return () => window.removeEventListener('hashchange', callback);
};
const currentHash = () => window.location.hash;

const sections = {
  '#tong-quan': { label: 'Tổng quan', icon: LayoutDashboard, context: 'Hoạt động hệ thống', lead: 'Theo dõi tài khoản, thiết bị và các phiên hỗ trợ trong toàn hệ thống.' },
  '#nguoi-dung': { label: 'Người dùng', icon: Users, context: 'Tài khoản và mức sử dụng', lead: 'Tra cứu tài khoản, xem mức sử dụng, đổi gói và khoá quyền đăng nhập.' },
  '#thiet-bi-he-thong': { label: 'Thiết bị', icon: Smartphone, context: 'Thiết bị đã ghép', lead: 'Mọi điện thoại đang ghép với các tài khoản. Thu hồi khi máy bị mất hoặc ghép nhầm.' },
  '#phien-ho-tro': { label: 'Phiên hỗ trợ', icon: MonitorSmartphone, context: 'Phiên hỗ trợ từ xa', lead: 'Các phiên gần nhất trên toàn hệ thống. Kết thúc phiên đang mở khi cần.' },
  '#phat-hanh': { label: 'Phát hành', icon: Download, context: 'Bản tải về cho khách', lead: 'Phiên bản Windows và Android khách đang tải, đọc từ kênh cập nhật đã ký.' },
} as const;
type SectionKey = keyof typeof sections;

export function Administration({ release }: { release: ReleaseInfo }) {
  const [account, setAccount] = useState<ConsoleAccount | null>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const hash = useSyncExternalStore(subscribeHash, currentHash, () => '');
  const desktop = useSyncExternalStore(subscribeDesktopWindow, isDesktopWindow, desktopServerSnapshot);
  const section: SectionKey = hash in sections ? hash as SectionKey : '#tong-quan';
  const current = sections[section];
  const legacySupport = desktop && (hash === '#thiet-bi' || hash === '#usb');

  useEffect(() => {
    const controller = new AbortController();
    currentAccount(controller.signal).then(setAccount).catch(cause => {
      if (controller.signal.aborted) return;
      setAccount(null);
      setError(cause instanceof Error ? cause.message : 'Không tải được tài khoản.');
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (legacySupport) window.location.replace('/remote' + hash);
  }, [hash, legacySupport]);

  async function authenticate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await postConsole({ type: 'login', email: form.get('email'), password: form.get('password') });
      const signedIn = await currentAccount();
      if (!signedIn) throw new Error('Không lưu được phiên đăng nhập. Kiểm tra cookie rồi thử lại.');
      setAccount(signedIn);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Đăng nhập không thành công.');
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    setBusy(true);
    setError('');
    try {
      await postConsole({ type: 'logout' });
      setAccount(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Chưa đăng xuất được. Hãy thử lại.');
    } finally {
      setBusy(false);
    }
  }

  const brand = <div className="pc-admin-brand">
    <span aria-hidden="true"><ShieldCheck size={22} /></span>
    <div><strong>Phone Commander</strong><small>Quản trị hệ thống</small></div>
  </div>;
  const back = desktop
    ? <a href={desktopAgentBackPath}><ArrowLeft size={16} aria-hidden="true" /> Về Agent</a>
    : <Link href="/remote"><Headset size={16} aria-hidden="true" /> Khu hỗ trợ kỹ thuật</Link>;
  const logoutButton = <button type="button" disabled={busy} onClick={() => void logout()}>
    <LogOut size={16} aria-hidden="true" /> Đăng xuất
  </button>;

  if (legacySupport || account === undefined) return <main className="pc-admin-gate"><p role="status">Đang tải…</p></main>;

  if (!account?.admin) return <main className="pc-admin-gate">
    <section className="pc-admin-signin" aria-labelledby="pc-admin-signin-title">
      {brand}
      <h1 id="pc-admin-signin-title">{account ? 'Cần quyền quản trị' : 'Đăng nhập Admin'}</h1>
      <p>{account ? <>Tài khoản <strong>{account.email}</strong> thuộc khu hỗ trợ kỹ thuật.</> : 'Dùng tài khoản có quyền quản trị Phone Commander.'}</p>
      {error && <p className="pc-admin-error" role="alert">{error}</p>}
      {account ? <div className="pc-admin-gate-actions">
        <Link className="pc-admin-primary" href="/remote">Mở khu hỗ trợ <ArrowRight size={16} aria-hidden="true" /></Link>
        {logoutButton}
      </div> : <form onSubmit={authenticate}>
        <label htmlFor="pc-admin-email">Email</label>
        <input id="pc-admin-email" name="email" type="email" autoComplete="username" required maxLength={254} />
        <label htmlFor="pc-admin-password">Mật khẩu</label>
        <input id="pc-admin-password" name="password" type="password" autoComplete="current-password" required minLength={12} maxLength={128} />
        <button className="pc-admin-primary" disabled={busy}>{busy ? 'Đang đăng nhập…' : 'Đăng nhập'} <ArrowRight size={16} aria-hidden="true" /></button>
      </form>}
      <div className="pc-admin-gate-links">{back}</div>
    </section>
  </main>;

  return <div className="pc-admin-shell">
    <a className="pc-admin-skip" href="#pc-admin-main" onClick={event => {
      event.preventDefault();
      document.getElementById('pc-admin-main')?.focus();
    }}>Chuyển tới nội dung</a>
    <aside className="pc-admin-sidebar">
      {brand}
      <nav aria-label="Quản trị hệ thống">
        {(Object.keys(sections) as SectionKey[]).map(key => {
          const { label, icon: Icon } = sections[key];
          return <a key={key} href={key} aria-current={section === key ? 'page' : undefined}><Icon size={18} aria-hidden="true" /> {label}</a>;
        })}
      </nav>
      <div className="pc-admin-sidebar-foot">{back}</div>
    </aside>
    <main className="pc-admin-main" id="pc-admin-main" tabIndex={-1}>
      <header className="pc-admin-header">
        <div><p className="pc-admin-context"><Activity size={15} aria-hidden="true" /> {current.context}</p>
          <h1>{section === '#nguoi-dung' ? 'Quản lý người dùng' : current.label}</h1>
          <p>{current.lead}</p>
        </div>
        <div className="pc-admin-profile"><span title={account.email}>{account.email}</span>{logoutButton}</div>
      </header>
      {error && <p className="pc-admin-error" role="alert">{error}</p>}
      {section === '#nguoi-dung' ? <AccountManagement />
        : section === '#thiet-bi-he-thong' ? <AdminDevices />
        : section === '#phien-ho-tro' ? <AdminSessions />
        : section === '#phat-hanh' ? <AdminReleases release={release} />
        : <AdminOverview />}
    </main>
  </div>;
}
