'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Bot, Cable, LogOut, ShieldCheck, Smartphone } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type FormEvent } from 'react';
import { desktopAgentBackPath, desktopServerSnapshot, isDesktopWindow, subscribeDesktopWindow } from '@/lib/desktop-navigation';
import { remotePlans } from '@/lib/remote-access/plans';
import { currentAccount, postConsole, type ConsoleAccount } from '@/lib/remote-access/console-session';
import { RemoteWorkspace } from '@/components/remote-access/RemoteWorkspace';
import { InstallAppButton } from './InstallAppButton';

const ParticleField = dynamic(() => import('./ParticleField'), { ssr: false, loading: () => <div className="particle-field" aria-hidden="true" /> });

const features = ['Ghép máy bằng mã dùng một lần', 'Khách đồng ý từng phiên', 'Xem màn hình qua WebRTC', 'Điều khiển qua cáp USB', 'Agent AI trên máy tính điều khiển', 'App riêng cho khách hàng'];

/** A figure that counts up once it scrolls into view (shows the final value with reduced motion). */
function Counter({ to, decimals = 0, suffix, label }: { to: number; decimals?: number; suffix: string; label: string }) {
  const ref = useRef<HTMLElement>(null);
  const [value, setValue] = useState(to);
  useEffect(() => {
    const element = ref.current;
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      const start = performance.now();
      const step = (now: number) => {
        const k = Math.min(1, (now - start) / 1400);
        setValue(to * (1 - Math.pow(1 - k, 3)));
        if (k < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }, { threshold: 0.4 });
    io.observe(element);
    return () => { io.disconnect(); cancelAnimationFrame(frame); };
  }, [to]);
  return <figure ref={ref} className="console-figure">
    <b>{value.toLocaleString('vi-VN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}{suffix}</b>
    <figcaption>{label}</figcaption>
  </figure>;
}
const tabs: { key: 'thiet-bi' | 'usb'; label: string; icon: typeof Smartphone; title: string; lead: string }[] = [
  { key: 'thiet-bi', label: 'Thiết bị', icon: Smartphone, title: 'Thiết bị và phiên hỗ trợ', lead: 'Ghép máy khách bằng mã một lần, gửi yêu cầu khi khách cần giúp, rồi xem màn hình khi khách đồng ý.' },
  { key: 'usb', label: 'Điều khiển USB', icon: Cable, title: 'Điều khiển qua cáp USB', lead: 'Chạm, vuốt và gõ chữ trên điện thoại đang cắm vào máy tính chạy bridge.' },
];

// The selected tab lives in the URL hash so it survives reloads and can be linked.
const subscribeHash = (notify: () => void) => { window.addEventListener('hashchange', notify); return () => window.removeEventListener('hashchange', notify); };
const readHash = () => window.location.hash.slice(1);

export function Console() {
  const [me, setMe] = useState<ConsoleAccount | null>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [register, setRegister] = useState(false);
  const hash = useSyncExternalStore(subscribeHash, readHash, () => '');
  const desktop = useSyncExternalStore(subscribeDesktopWindow, isDesktopWindow, desktopServerSnapshot);

  useEffect(() => {
    let alive = true;
    currentAccount().then(account => {
      if (alive) setMe(account);
    }).catch(cause => { if (alive) { setMe(null); setError(cause instanceof Error ? cause.message : 'Không kết nối được máy chủ.'); } });
    return () => { alive = false; };
  }, []);

  async function authenticate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true); setError('');
    try {
      await postConsole({ type: register ? 'register' : 'login', email: form.get('email'), password: form.get('password') });
      const account = await currentAccount();
      if (!account) throw new Error('Không lưu được phiên. Hãy kiểm tra tùy chọn cookie rồi thử lại.');
      setMe(account);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Đăng nhập không thành công.'); }
    finally { setBusy(false); }
  }

  async function logout() {
    setBusy(true);
    setError('');
    try {
      await postConsole({ type: 'logout' });
      setMe(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Chưa đăng xuất được. Hãy thử lại.');
    } finally { setBusy(false); }
  }

  const active = tabs.find(tab => tab.key === hash) ?? tabs[0];

  if (me === undefined) return <main className="console console-loading"><p role="status">Đang tải…</p></main>;

  if (!me) return <main className="console console-public">
    <header className="console-bar">
      <Link href="/remote" className="console-brand"><span className="console-logo" aria-hidden="true">PC</span>Phone Commander</Link>
      <nav className="console-bar-links" aria-label="Liên kết">
        {desktop ? <a className="pill" href={desktopAgentBackPath}><ArrowLeft size={15} aria-hidden="true" /> Về Agent</a>
          : <Link className="pill" href="/gioi-thieu">Giới thiệu</Link>}
        <Link className="pill" href="/bang-gia">Bảng giá</Link>
        <Link className="pill" href="/quan-tri"><ShieldCheck size={15} aria-hidden="true" /> Admin</Link>
        <Link className="pill pill-dark" href="/remote/phone">App khách hàng <ArrowRight aria-hidden="true" size={15} /></Link>
      </nav>
    </header>
    <section className="console-hero">
      <div className="console-orbs" aria-hidden="true"><i /><i /><i /></div>
      <p className="console-kicker"><span className="console-live" aria-hidden="true" /> Hỗ trợ thiết bị từ xa</p>
      <h1 aria-label="Mọi chiếc điện thoại cần giúp, trong một màn hình.">
        {'Mọi chiếc điện thoại cần giúp, trong một màn hình.'.split(' ').map((word, i) => <span key={i} className="reveal-word" style={{ '--i': i } as CSSProperties} aria-hidden="true">{word} </span>)}
      </h1>
      <p className="console-lead">Ghép máy khách, xem màn hình và điều khiển qua cáp USB. Khách hàng xác nhận từng phiên hỗ trợ.</p>
    </section>
    <section className="console-stage">
      <ParticleField label="Hiệu ứng hạt: chiếc điện thoại biến thành trung tâm điều khiển rồi thành sóng tín hiệu" />
      <p className="console-stage-hint" aria-hidden="true">Rê chuột để đẩy hạt · bấm để làm chúng bung ra</p>
      <div className="console-signin">
        <h2>{register ? 'Tạo tài khoản' : 'Đăng nhập'}</h2>
        <p>{register ? 'Tạo tài khoản kỹ thuật viên để hỗ trợ khách hàng.' : 'Đăng nhập để vào khu hỗ trợ kỹ thuật.'}</p>
        <form onSubmit={authenticate}>
          <label htmlFor="console-email">Email</label>
          <input id="console-email" name="email" type="email" autoComplete="email" required maxLength={254} />
          <label htmlFor="console-password">Mật khẩu</label>
          <input id="console-password" key={String(register)} name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} required minLength={12} maxLength={128} />
          {register && <small>Ít nhất 12 ký tự. Hiện chưa có tính năng khôi phục mật khẩu.</small>}
          {error && <p role="alert" className="console-error">{error}</p>}
          <button type="submit" className="pill pill-dark pill-wide" disabled={busy}>{busy ? 'Đang xử lý…' : register ? 'Tạo tài khoản' : 'Đăng nhập'} <ArrowRight aria-hidden="true" size={16} /></button>
        </form>
        <button type="button" className="console-switch" disabled={busy} onClick={() => { setRegister(!register); setError(''); }}>{register ? 'Đã có tài khoản? Đăng nhập' : 'Chưa có tài khoản? Tạo mới'}</button>
      </div>
    </section>
    <div className="console-marquee" aria-hidden="true"><div>
      {[0, 1].map(copy => <span key={copy}>{features.map(f => <b key={f}>{f}</b>)}</span>)}
    </div></div>
    <section className="console-figures" aria-label="Số liệu đo trên bản thử nghiệm">
      <Counter to={100} suffix=" máy" label="online cùng lúc trong bài thử tải" />
      <Counter to={0.57} decimals={2} suffix=" s" label="phản hồi trung vị khi 100 máy báo trạng thái" />
      <Counter to={14} suffix="/14" label="thao tác vật lý đạt trên Galaxy A50s" />
      <Counter to={95} suffix="%" label="phiên được khách đồng ý trong 24 giờ thử" />
    </section>
    <footer className="console-foot"><span>Phone Commander · Đồ án Seminar 2026</span><Link href="/gioi-thieu">Giới thiệu dự án</Link></footer>
  </main>;

  return <main className="console console-app">
    <header className="console-bar">
      <Link href="/remote" className="console-brand"><span className="console-logo" aria-hidden="true">PC</span>Phone Commander</Link>
      <nav className="console-tabs" aria-label="Khu hỗ trợ kỹ thuật">
        {tabs.map(({ key, label, icon: Icon }) => <a key={key} href={'#' + key} className="pill" aria-current={active.key === key ? 'page' : undefined}><Icon aria-hidden="true" size={15} /> {label}</a>)}
        {me.admin && <Link href="/quan-tri" className="pill"><ShieldCheck size={15} aria-hidden="true" /> Admin</Link>}
        {/* The Agent dashboard runs on the operator's computer and is reached through the gateway. */}
        {desktop ? <a href={desktopAgentBackPath} className="pill"><Bot aria-hidden="true" size={15} /> Về Agent</a>
          : <Link href="/" prefetch={false} className="pill"><Bot aria-hidden="true" size={15} /> Agent điều khiển</Link>}
        <Link href="/bang-gia" className="pill">Bảng giá</Link>
        <InstallAppButton />
      </nav>
      <div className="console-account">
        <span className="pill pill-quiet" title={me.email}>{me.admin ? 'Quản trị · ' : ''}{me.email} · {remotePlans[me.plan].name}</span>
        <button type="button" className="pill" disabled={busy} onClick={() => void logout()}><LogOut aria-hidden="true" size={15} /> Đăng xuất</button>
      </div>
    </header>
    <div className="console-head">
      <h1>{active.title}</h1>
      <p>{active.lead}</p>
      {error && <p role="alert" className="console-error">{error}</p>}
    </div>
    {active.key === 'thiet-bi' && <RemoteWorkspace embedded section="devices" />}
    {active.key === 'usb' && <RemoteWorkspace embedded section="usb" />}
    <footer className="console-foot"><span>Phone Commander · Đồ án Seminar 2026</span><span><Link href="/remote/phone">App khách hàng</Link> · <Link href="/gioi-thieu">Giới thiệu</Link></span></footer>
  </main>;
}
