'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowDownRight, ArrowRight, Cable, Check, Clipboard, Link2, LockKeyhole, LogOut, ShieldCheck, Smartphone } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { SiteFooter, SiteHeader } from '@/components/site/SiteChrome';
import { InstallPanel } from './InstallPanel';
import type { AndroidReleasePlatform } from '@/lib/remote-access/android-release';
import { LocalBridgeControlPanel } from './LocalBridgeControlPanel';
import { ScreenShare } from './ScreenShare';
import { AndroidControl } from './AndroidControl';

// three.js loads only in the browser, in its own chunk, after the page is usable.
const RemoteLinkScene = dynamic(() => import('./RemoteLinkScene'), { ssr: false, loading: () => <div className="remote-scene" aria-hidden="true" /> });

type Device = { id: string; display_name: string; platform: 'ANDROID' | 'IOS'; online?: boolean; requester?: string; android_control?: boolean };
type Session = { id: string; device_id?: string; state: string; expires_at: string; android_agent_allowed?: boolean };
type View = { account?: { id: string; email: string } | null; device?: Device | null; devices?: Device[]; sessions?: Session[]; session?: Session | null };

const statusNames: Record<string, string> = {
  REQUESTED: 'Đang chờ đồng ý', ACCEPTED: 'Đã đồng ý', REJECTED: 'Đã từ chối', ENDED: 'Đã kết thúc', EXPIRED: 'Đã hết hạn',
};
const field = 'remote-field';
const button = 'remote-btn';
const primary = 'remote-btn remote-btn-primary';
const panel = 'remote-panel';
const isOpen = (session?: Session) => session?.state === 'REQUESTED' || session?.state === 'ACCEPTED';

async function api(method: 'GET' | 'POST', phone: boolean, body?: object, signal?: AbortSignal) {
  const response = await fetch('/api/remote-access' + (phone ? '?view=device' : ''), {
    method, cache: 'no-store', signal: signal ?? AbortSignal.timeout(10000),
    ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? 'Không kết nối được máy chủ.');
  return result;
}

// `embedded` renders one section inside the console (/remote) without page chrome; the console
// owns sign-in, navigation and sign-out. `phone` is the customer's standalone app.
export function RemoteWorkspace({ phone = false, dashboard = { href: '/', local: true }, embedded = false, section = 'devices', androidRelease }: {
  phone?: boolean; dashboard?: { href: string; local: boolean }; embedded?: boolean; section?: 'devices' | 'usb';
  androidRelease?: AndroidReleasePlatform;
}) {
  const [view, setView] = useState<View>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [register, setRegister] = useState(false);
  const [pairing, setPairing] = useState<{ code: string; expiresAt: string }>();
  const [inviteCode, setInviteCode] = useState('');
  const [platform, setPlatform] = useState<'ANDROID' | 'IOS'>('ANDROID');
  const [copied, setCopied] = useState('');
  const [connectionError, setConnectionError] = useState('');
  const [inviteExpired, setInviteExpired] = useState(false);
  const [filter, setFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'online' | 'session' | 'offline'>('all');
  const running = useRef(false);
  const revision = useRef(0);
  const shouldPoll = !!(phone ? view?.device : view?.account);
  const expiredAt = pairing?.expiresAt;

  useEffect(() => {
    if (!phone) return;
    const url = new URL(window.location.href);
    const code = new URLSearchParams(url.hash.slice(1)).get('invite');
    if (!code || !/^[a-f0-9]{24}$/i.test(code)) return;
    url.hash = '';
    window.history.replaceState(window.history.state, '', url.href);
    queueMicrotask(() => setInviteCode(code.toLowerCase()));
  }, [phone]);

  useEffect(() => {
    if (!expiredAt) return;
    const timer = setTimeout(() => setInviteExpired(true), Math.max(0, new Date(expiredAt).getTime() - Date.now()));
    return () => clearTimeout(timer);
  }, [expiredAt]);

  useEffect(() => {
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = async () => {
      const version = revision.current;
      if (!running.current && (!document.hidden || !shouldPoll)) {
        try {
          const result: View = await api('GET', phone);
          if (!disposed && version === revision.current) {
            setView(result);
            setConnectionError('');
            if (!(phone ? result.device : result.account)) setPairing(undefined);
          }
        } catch (cause) {
          if (!disposed && version === revision.current) setConnectionError(cause instanceof Error ? cause.message : 'Không tải được trạng thái.');
        }
      }
      if (!disposed && shouldPoll) timer = setTimeout(refresh, 5000);
    };
    void refresh();
    return () => { disposed = true; clearTimeout(timer); };
  }, [phone, shouldPoll]);

  async function submit(body: object) {
    if (running.current) return;
    running.current = true;
    revision.current++;
    setBusy(true);
    setError('');
    try {
      const value = await api('POST', phone, body);
      if (value.code) {
        setPairing({ code: value.code, expiresAt: value.expiresAt });
        setInviteExpired(false);
        setCopied('');
      }
      const result: View = await api('GET', phone);
      setView(result);
      setConnectionError('');
      if (!result.account) setPairing(undefined);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Thao tác thất bại.'); }
    finally { running.current = false; setBusy(false); }
  }

  function authenticate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    void submit({ type: register ? 'register' : 'login', email: String(values.get('email')).trim(), password: values.get('password') });
  }

  async function copyInvite(asLink: boolean) {
    if (!pairing || inviteExpired) return;
    const isLocalHost = /^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname);
    const publicOrigin = isLocalHost ? 'https://phone-commander-uat.vercel.app' : window.location.origin;
    const downloadUrl = `${publicOrigin}/remote/phone`;
    const inviteMessage = `Tải App Phone Commander: ${downloadUrl}\nMã ghép: ${pairing.code}`;
    try {
      await navigator.clipboard.writeText(asLink ? inviteMessage : pairing.code);
      setCopied(asLink ? 'Đã sao chép link tải App & mã ghép.' : 'Đã sao chép mã ghép.');
    } catch {
      setCopied('Không sao chép được. Hãy chọn và sao chép mã bên trên.');
    }
  }

  const devices = view?.devices ?? [];
  const sessions = new Map(view?.sessions?.map(session => [session.device_id, session]));
  const readyCount = devices.filter(device => device.online).length;
  const activeCount = devices.filter(device => isOpen(sessions.get(device.id))).length;
  // Open sessions first, then online devices, then by name — the rows that need action stay on top.
  const rank = (device: Device) => (isOpen(sessions.get(device.id)) ? 0 : device.online ? 1 : 2);
  const query = filter.trim().toLocaleLowerCase('vi');
  const visibleDevices = devices
    .filter(device => !query || device.display_name.toLocaleLowerCase('vi').includes(query))
    .filter(device => statusFilter === 'all'
      || (statusFilter === 'online' && device.online)
      || (statusFilter === 'offline' && !device.online)
      || (statusFilter === 'session' && isOpen(sessions.get(device.id))))
    .sort((a, b) => rank(a) - rank(b) || a.display_name.localeCompare(b.display_name, 'vi', { numeric: true }));
  const filterCounts = { all: devices.length, online: readyCount, session: activeCount, offline: devices.length - readyCount };
  const filterNames = { all: 'Tất cả', online: 'Online', session: 'Có phiên', offline: 'Ngoại tuyến' } as const;
  const sceneNodes = [...devices].sort((a, b) => rank(a) - rank(b))
    .map(device => ({ online: !!device.online, active: isOpen(sessions.get(device.id)) }));
  const receiverState = view?.session?.state;
  const receiverMode = receiverState === 'ACCEPTED' ? 'accepted' : receiverState === 'REQUESTED' ? 'requested' : 'idle';

  const accountAction = !phone && view?.account ? <>
    <span className="site-account" title={view.account.email}>{view.account.email}</span>
    <button type="button" disabled={busy} onClick={() => void submit({ type: 'logout' })}><LogOut aria-hidden="true" size={15} /> Đăng xuất</button>
  </> : undefined;

  if (embedded && section === 'usb') return <LocalBridgeControlPanel />;

  const content = <>
      {(error || connectionError) && <p role="alert" className="remote-alert">{error || connectionError}</p>}
      {!view && !connectionError && <p role="status" className={panel}>Đang tải…</p>}
      {!view && connectionError && <button className={button} type="button" onClick={() => window.location.reload()}>Thử lại</button>}

      {view && !phone && !view.account && <div className="remote-signin">
        <div className="remote-signin-copy">
          <p className="remote-eyebrow"><Cable aria-hidden="true" size={15} /> Dành cho kỹ thuật viên</p>
          <h1>{register ? 'Tạo tài khoản hỗ trợ' : 'Đăng nhập để hỗ trợ khách'}</h1>
          <p>Một tài khoản dùng cho mọi việc trên trang này: ghép máy khách, gửi yêu cầu hỗ trợ, xem màn hình và điều khiển qua cáp USB.</p>
          <ul className="remote-signin-points">
            <li><LockKeyhole aria-hidden="true" size={15} /> Mã ghép dùng một lần, hết hạn sau 5 phút</li>
            <li><ShieldCheck aria-hidden="true" size={15} /> Khách phải bấm đồng ý cho từng phiên</li>
            <li><Smartphone aria-hidden="true" size={15} /> Khách hàng không cần tài khoản: chỉ mở <Link href="/remote/phone">Nhận hỗ trợ</Link></li>
          </ul>
        </div>
        <section className={panel + ' remote-auth'}>
        <h2>{register ? 'Tạo tài khoản' : 'Đăng nhập'}</h2>
        <form onSubmit={authenticate} className="remote-form">
          <label className="block">Email<input className={field} name="email" type="email" autoComplete="email" required maxLength={254} /></label>
          <label className="block">Mật khẩu<input key={String(register)} className={field} name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} required minLength={12} maxLength={128} /></label>
          {register && <p className="remote-hint">Dùng ít nhất 12 ký tự. Hãy lưu mật khẩu vì hiện chưa có tính năng khôi phục.</p>}
          <button type="submit" className={primary} disabled={busy}>{busy ? 'Đang xử lý…' : register ? 'Đăng ký' : 'Đăng nhập'}<ArrowRight aria-hidden="true" size={17} /></button>
        </form>
        <button type="button" className="remote-text-btn" disabled={busy} onClick={() => { setRegister(!register); setError(''); }}>{register ? 'Về đăng nhập' : 'Tạo tài khoản mới'}</button>
        </section>
      </div>}

      {view?.account && !phone && <>
        {!embedded && <div className="remote-page-heading owner-heading">
          <div className="owner-heading-text"><p className="remote-eyebrow">Bàn làm việc của kỹ thuật viên</p><h1>Thiết bị của bạn</h1>
            <p>Ghép máy khách, gửi yêu cầu khi khách cần giúp, rồi xem màn hình hoặc điều khiển qua cáp USB ở phần dưới.</p></div>
          <RemoteLinkScene nodes={sceneNodes} label={`Sơ đồ kết nối: ${devices.length} thiết bị, ${readyCount} online, ${activeCount} đang có phiên`} />
        </div>}
        <dl className="remote-totals">
          <div><dt>Đã ghép</dt><dd>{devices.length}</dd></div>
          <div><dt>Đang online</dt><dd>{readyCount}</dd></div>
          <div><dt>Phiên mở</dt><dd>{activeCount}</dd></div>
        </dl>
        <section className={panel + ' device-panel'}>
          <div className="device-head">
            <div><h2>Thiết bị đã lưu</h2><p className="remote-hint">Gửi liên kết mời hoặc mã ghép cho người nhận. Họ xác nhận ngay trên thiết bị.</p></div>
            <button type="button" className={primary} disabled={busy} onClick={() => void submit({ type: 'pair-code' })}><Link2 aria-hidden="true" size={16} />{pairing ? 'Tạo mã mới' : 'Tạo mã ghép'}<ArrowDownRight aria-hidden="true" size={16} /></button>
          </div>
            {pairing && <div className="remote-invite">
              {inviteExpired ? <p>Mã đã hết hạn. Tạo mã mới để ghép.</p> : <>
                <span className="remote-eyebrow">Mã ghép một lần</span>
                <code>{pairing.code}</code>
                <p className="remote-hint">Hết hạn lúc {new Date(pairing.expiresAt).toLocaleTimeString('vi-VN')}.</p>
                <div className="remote-row">
                  <button type="button" className={button} onClick={() => void copyInvite(true)}><Link2 aria-hidden="true" size={16} /> Sao chép lời mời</button>
                  <button type="button" className={button} onClick={() => void copyInvite(false)}><Clipboard aria-hidden="true" size={16} /> Sao chép mã</button>
                </div>
                <p role="status" className="remote-hint">{copied}</p>
              </>}
            </div>}

          {!devices.length && <div className="remote-empty"><Smartphone aria-hidden="true" size={25} /><p>Chưa ghép thiết bị</p><span>Bấm “Tạo mã ghép” để mời điện thoại đầu tiên.</span></div>}
          {!!devices.length && <>
            <div className="device-toolbar">
              <label className="device-search" htmlFor="device-search">
                <span className="sr-only">Tìm theo tên</span>
                <input id="device-search" type="search" className={field} placeholder="Tìm theo tên thiết bị" value={filter} onChange={event => setFilter(event.target.value)} />
              </label>
              <div className="device-filters" role="group" aria-label="Lọc theo trạng thái">
                {(Object.keys(filterNames) as (keyof typeof filterNames)[]).map(key => (
                  <button key={key} type="button" className="device-filter" aria-pressed={statusFilter === key} onClick={() => setStatusFilter(key)}>
                    {filterNames[key]} <span>{filterCounts[key]}</span>
                  </button>
                ))}
              </div>
            </div>
            <p className="remote-hint device-count">Hiện {visibleDevices.length}/{devices.length} thiết bị{devices.length >= 100 ? ' · tối đa 100 thiết bị mới nhất' : ''}</p>
            {!visibleDevices.length && <p className="remote-hint">Không có thiết bị khớp với bộ lọc này.</p>}
            {!!visibleDevices.length && <ul className="device-list">
              {visibleDevices.map(device => {
                const latest = sessions.get(device.id);
                const open = isOpen(latest);
                return <li key={device.id} className="device-row" data-open={open}>
                  <div className="device-name">
                    <span className="device-dot" data-online={!!device.online} aria-hidden="true" />
                    <div><h3>{device.display_name}</h3><p>{device.platform === 'IOS' ? 'iPhone' : 'Android'} · {device.online ? 'Online' : 'Ngoại tuyến'}{latest ? ' · ' + (statusNames[latest.state] ?? latest.state) : ''}</p></div>
                  </div>
                  <div className="device-actions">
                    {latest?.state === 'REQUESTED' && <button type="button" className="remote-btn remote-btn-danger device-btn" disabled={busy} onClick={() => void submit({ type: 'end', side: 'owner', sessionId: latest.id })}>Hủy yêu cầu</button>}
                    {!open && <button type="button" className={primary + ' device-btn'} disabled={busy} onClick={() => void submit({ type: 'request', deviceId: device.id })}>Gửi yêu cầu</button>}
                    <button type="button" className={button + ' device-btn'} disabled={busy} onClick={() => {
                      if (window.confirm('Bỏ ghép thiết bị và đóng phiên hỗ trợ nếu đang mở?')) void submit({ type: 'forget', deviceId: device.id });
                    }}>Bỏ ghép</button>
                  </div>
                  {latest?.state === 'ACCEPTED' && <div className="device-session">{device.android_control
                    ? <AndroidControl key={latest.id} sessionId={latest.id} busy={busy} allowAgent={latest.android_agent_allowed === true}
                      onEnd={() => void submit({ type: 'end', side: 'owner', sessionId: latest.id })} />
                    : <ScreenShare key={latest.id} sessionId={latest.id} expiresAt={latest.expires_at} phone={false} busy={busy}
                      onEnd={() => void submit({ type: 'end', side: 'owner', sessionId: latest.id })} />}</div>}
                </li>;
              })}
            </ul>}
          </>}
        </section>
        {!embedded && <LocalBridgeControlPanel />}
      </>}

      {view && phone && !view.device && <section className={panel}>
        <h2>Kết nối điện thoại</h2>
        <form className="remote-form" onSubmit={event => {
          event.preventDefault();
          const values = new FormData(event.currentTarget);
          void submit({ type: 'pair', code: values.get('code'), name: values.get('name'), platform });
        }}>
          <label className="block">Tên điện thoại<input name="name" className={field} placeholder="VD: Galaxy S24" required maxLength={120} /></label>
          <div className="platform-field">
            <span className="platform-label">Nền tảng</span>
            <div className="platform-toggle" role="group" aria-label="Nền tảng">
              <button type="button" aria-pressed={platform === 'ANDROID'} onClick={() => setPlatform('ANDROID')}>Android</button>
              <button type="button" aria-pressed={platform === 'IOS'} onClick={() => setPlatform('IOS')}>iPhone</button>
            </div>
          </div>
          <label className="block">Mã ghép<input name="code" className={field} placeholder="Nhập mã 24 ký tự" value={inviteCode} onChange={event => setInviteCode(event.target.value)} required minLength={24} maxLength={24} pattern="[0-9a-fA-F]{24}" autoCapitalize="none" spellCheck={false} /></label>
          <button type="submit" className={primary} disabled={busy}>{busy ? 'Đang kết nối…' : 'Kết nối'}<ArrowRight aria-hidden="true" size={18} /></button>
        </form>
      </section>}

      {phone && view?.device && <section className={panel + ' receiver-panel'}>
        <RemoteLinkScene nodes={[{ online: true, active: receiverMode === 'accepted' }]} mode={receiverMode}
          label={receiverMode === 'accepted' ? 'Đang chia sẻ' : receiverMode === 'requested' ? 'Có yêu cầu mới' : 'Đang chờ'} />
        <div aria-live="polite" className="remote-session receiver-status" data-state={view.session?.state ?? 'IDLE'}>
          {!view.session && <><p className="remote-eyebrow"><span className="receiver-pulse" aria-hidden="true" /> Sẵn sàng</p>
            <h2>Đang chờ yêu cầu</h2></>}
          {view.session?.state === 'REQUESTED' && <><p className="remote-eyebrow">Yêu cầu mới</p>
            <h2><strong className="receiver-requester">{view.device.requester}</strong> muốn kết nối</h2>
            <div className="receiver-decision">{(['ACCEPTED', 'REJECTED'] as const).map(decision => <button key={decision} type="button" className={decision === 'ACCEPTED' ? primary : button} disabled={busy}
              onClick={() => void submit({ type: 'respond', sessionId: view.session?.id, decision })}>{decision === 'ACCEPTED' ? <><Check aria-hidden="true" size={18} /> Đồng ý</> : 'Từ chối'}</button>)}</div></>}
          {view.session?.state === 'ACCEPTED' && <><p className="remote-eyebrow"><Check aria-hidden="true" size={15} /> Đang kết nối</p>
            <ScreenShare key={view.session.id} sessionId={view.session.id} expiresAt={view.session.expires_at} phone busy={busy}
              onEnd={() => void submit({ type: 'end', side: 'device', sessionId: view.session?.id })} /></>}
        </div>
        <dl className="receiver-meta">
          <div><dt><ShieldCheck aria-hidden="true" size={14} /> Thiết bị</dt><dd>{view.device.display_name}</dd></div>
          <div><dt>Ghép với</dt><dd className="remote-account">{view.device.requester}</dd></div>
        </dl>
        <button type="button" className="remote-text-btn receiver-unpair" disabled={busy} onClick={() => {
          if (window.confirm('Hủy ghép nối điện thoại này?')) void submit({ type: 'unpair' });
        }}>Hủy ghép</button>
      </section>}
      {phone && <InstallPanel androidRelease={androidRelease} />}
  </>;

  if (embedded) return <div className="console-section">{content}</div>;

  if (phone) return <main className="customer-app remote-app remote-phone">
    <header className="customer-bar">
      <span className="customer-mark" aria-hidden="true"><Smartphone size={18} /></span>
      <div><strong>Phone Commander</strong><small>Hỗ trợ từ xa</small></div>
    </header>
    <div className="customer-body">{content}</div>
    <p className="customer-foot">Kỹ thuật viên? <Link href="/remote">Khu hỗ trợ</Link></p>
  </main>;

  return <main className="site-page remote-app">
    <div className="site-sheet remote-shell">
      <SiteHeader current="helper" dashboard={dashboard} action={accountAction} />
      {content}
      <SiteFooter>
        {phone
          ? <>Bạn là kỹ thuật viên? <Link href="/remote">Mở trang Hỗ trợ từ xa</Link>. Trên điện thoại, trang này chỉ cho phép đồng ý hoặc từ chối; chia sẻ màn hình cần máy tính.</>
          : <>Xem màn hình cần khách dùng trình duyệt máy tính. Điều khiển điện thoại cần cáp USB và bridge chạy trên máy tính.{!dashboard.local && <> Bảng điều khiển chính chỉ chạy trên máy: <a href={dashboard.href}>{dashboard.href.replace(/\/$/, '')}</a>.</>}</>}
      </SiteFooter>
    </div>
  </main>;
}
