'use client';

import React, { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Fingerprint, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import { useAppAuth } from '@/hooks/useAppAuth';
import { desktopServerSnapshot, isLocalDesktopWindow, subscribeDesktopWindow } from '@/lib/desktop-navigation';

export default function LoginPage() {
  const router = useRouter();
  const auth = useAppAuth();
  const desktop = useSyncExternalStore(subscribeDesktopWindow, isLocalDesktopWindow, desktopServerSnapshot);
  const backHref = desktop ? '/' : '/gioi-thieu';
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [spot, setSpot] = useState({ px: 50, py: 50, dx: 0, dy: 0 });
  const [cardTilt, setCardTilt] = useState({ rx: 0, ry: 0 });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (mode === 'register') {
        await auth.register(email, password, displayName);
      } else {
        await auth.login(email, password);
      }
      router.replace('/');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng nhập thất bại.');
    } finally {
      setBusy(false);
    }
  };

  const handleLocalQuick = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await auth.loginLocalQuick();
      router.replace('/');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể mở phiên cục bộ.');
    } finally {
      setBusy(false);
    }
  };

  const handlePasskey = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await auth.loginPasskey();
      router.replace('/');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng nhập Passkey thất bại.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main
      onMouseMove={(e) => {
        const px = (e.clientX / window.innerWidth) * 100;
        const py = (e.clientY / window.innerHeight) * 100;
        const dx = (e.clientX / window.innerWidth - 0.5) * -18;
        const dy = (e.clientY / window.innerHeight - 0.5) * -14;
        setSpot({ px, py, dx, dy });
      }}
      className="relative h-dvh overflow-hidden grid md:grid-cols-12 bg-[#080a0f] text-slate-900"
    >
      {/* Full-bleed Studio Photo Background + Parallax + Cursor Spotlight */}
      <div
        className="pc-login-photo-layer pointer-events-none fixed inset-0 z-0"
        style={{ transform: `scale(1.08) translate3d(${spot.dx}px, ${spot.dy}px, 0)` }}
      />
      <div
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background: `radial-gradient(560px circle at ${spot.px}% ${spot.py}%, rgba(255,244,218,0.18), rgba(59,130,246,0.07) 44%, rgba(6,8,13,0.68) 100%)`,
        }}
      />

      {/* Left Visual Showcase Panel (Fixed single screen, zero scroll) */}
      <div
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const nx = (e.clientX - r.left) / r.width - 0.5;
          const ny = (e.clientY - r.top) / r.height - 0.5;
          setCardTilt({ rx: -ny * 10, ry: nx * 14 });
        }}
        onMouseLeave={() => setCardTilt({ rx: 0, ry: 0 })}
        className="hidden md:flex md:col-span-6 lg:col-span-7 relative z-10 text-[#f5f7fa] p-6 lg:p-10 flex-col justify-between h-full overflow-hidden"
      >
        <div className="flex items-center justify-between shrink-0">
          <Link href={backHref} className="flex items-center gap-2.5 text-sm font-semibold text-white hover:opacity-85 transition">
            <span className="w-8 h-8 rounded-full border border-white/25 bg-black/35 backdrop-blur-md flex items-center justify-center">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="1.8">
                <rect x="6" y="3" width="12" height="18" rx="3" />
                <circle cx="12" cy="17" r="1" fill="#ffffff" stroke="none" />
              </svg>
            </span>
            <span>Phone Commander</span>
          </Link>
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-white/20 bg-black/35 backdrop-blur-md text-xs text-white/85 hover:text-white hover:border-white/40 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{desktop ? 'Về Agent' : 'Trang giới thiệu'}</span>
          </Link>
        </div>

        <div className="flex-1 flex items-center justify-center min-h-0" style={{ perspective: '1400px' }}>
          <div
            className="relative w-full max-w-md rounded-[26px] border border-white/25 bg-black/38 backdrop-blur-2xl p-5 space-y-4 transition-transform duration-300 shadow-[0_35px_90px_rgba(0,0,0,0.62)]"
            style={{
              transformStyle: 'preserve-3d',
              transform: `rotateY(${cardTilt.ry}deg) rotateX(${cardTilt.rx}deg)`,
            }}
          >
            <div className="relative h-44 rounded-2xl overflow-hidden bg-gradient-to-br from-black/55 via-slate-900/45 to-black/65 border border-white/15 p-4 flex items-center justify-between shadow-inner">
              <div className="relative z-10 space-y-2 max-w-[190px]">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-white/15 border border-white/20 text-[10px] font-medium text-white">
                  Đồng bộ toàn hệ thống
                </span>
                <div className="text-sm lg:text-base font-bold text-white leading-snug">
                  Không gian làm việc trên máy này
                </div>
                <div className="text-[11px] text-white/75">
                  AI Agent · Thiết bị · Lịch sử điều khiển
                </div>
              </div>

              <div className="relative z-10 w-20 h-32 rounded-[18px] border-2 border-white/35 bg-gradient-to-b from-white to-slate-200 p-1.5 shadow-2xl flex flex-col justify-between text-slate-900 transform rotate-[6deg] shrink-0">
                <div className="w-7 h-1 rounded-full bg-slate-900/25 mx-auto" />
                <div className="space-y-1">
                  <div className="h-6 rounded-md bg-slate-900/10" />
                  <div className="grid grid-cols-2 gap-1">
                    <div className="h-6 rounded-md bg-slate-900" />
                    <div className="h-6 rounded-md bg-slate-300" />
                  </div>
                </div>
                <div className="h-1.5 w-8 rounded-full bg-slate-900/25 mx-auto" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-2xl bg-black/35 border border-white/15 p-3 backdrop-blur-xl">
                <div className="text-[10px] text-white/65">Kết nối linh hoạt</div>
                <div className="text-xs lg:text-sm font-bold text-white mt-0.5">USB &amp; WebRTC trực tiếp</div>
              </div>
              <div className="rounded-2xl bg-black/35 border border-white/15 p-3 backdrop-blur-xl">
                <div className="text-[10px] text-white/65">Bảo mật xác thực</div>
                <div className="text-xs lg:text-sm font-bold text-white mt-0.5">Passkey &amp; Mã 5 phút</div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/70 shrink-0">
          <span>Phone Commander · Phiên bản 2.0</span>
          <span>{auth.dbEngine === 'postgres' ? 'PostgreSQL Cloud' : 'PGLite Local DB'}</span>
        </div>
      </div>

      {/* Right Frosted Daylight Form Panel (Fits 100% height, zero scroll) */}
      <div className="col-span-12 md:col-span-6 lg:col-span-5 relative z-10 flex items-center justify-center p-5 sm:p-8 h-full overflow-hidden">
        <div className="pc-login-form-glass w-full max-w-md rounded-3xl p-6 sm:p-7 space-y-4">
          <div className="space-y-1">
            {desktop && <Link href={backHref} className="md:hidden inline-flex items-center gap-1 text-xs text-slate-700"><ArrowLeft size={14} /> Về Agent</Link>}
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {mode === 'register' ? 'Tạo tài khoản mới' : 'Chào mừng trở lại'}
            </h1>
            <p className="text-xs text-slate-500">
              Đăng nhập để mở thiết bị, lệnh AI và lịch sử trên máy này.
            </p>
          </div>

          <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-100/90 border border-slate-900/[0.06] text-xs font-medium">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`py-2 rounded-xl transition ${
                mode === 'login' ? 'bg-white text-slate-900 font-semibold shadow-sm' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`py-2 rounded-xl transition ${
                mode === 'register' ? 'bg-white text-slate-900 font-semibold shadow-sm' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Tạo tài khoản
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3 text-xs">
            {mode === 'register' && (
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">Tên hiển thị</span>
                <div className="pc-login-input flex items-center gap-2 rounded-xl px-3.5 py-2.5">
                  <User className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Ví dụ: Thành Nguyễn"
                    className="w-full bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
              </label>
            )}

            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">Email</span>
              <div className="pc-login-input flex items-center gap-2 rounded-xl px-3.5 py-2.5">
                <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ban@domain.com"
                  className="w-full bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
            </label>

            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">Mật khẩu</span>
              <div className="pc-login-input flex items-center gap-2 rounded-xl px-3.5 py-2.5">
                <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  type="password"
                  required
                  minLength={mode === 'register' ? 12 : undefined}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'Tối thiểu 12 ký tự' : 'Mật khẩu của bạn'}
                  className="w-full bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
            </label>

            {error && (
              <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="pc-studio-btn-primary w-full py-2.5 rounded-xl text-xs disabled:opacity-50"
            >
              {busy
                ? 'Đang xử lý...'
                : mode === 'register'
                  ? 'Tạo tài khoản & vào Workspace →'
                  : 'Đăng nhập vào Workspace →'}
            </button>
          </form>

          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-slate-200" />
            <span className="text-[11px] text-slate-400">hoặc vào nhanh</span>
            <div className="flex-1 h-px bg-slate-200" />
          </div>

          <div className="grid gap-2 text-xs">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handlePasskey()}
              className="pc-studio-btn-secondary w-full py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Fingerprint className="w-4 h-4 text-slate-900" />
              <span>Đăng nhập bằng Passkey / Windows Hello</span>
            </button>

            {auth.allowLocalQuick && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleLocalQuick()}
                className="pc-studio-btn-secondary w-full py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 text-slate-600 disabled:opacity-50"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Vào nhanh chế độ cục bộ</span>
              </button>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200/70 text-center text-xs text-slate-500">
            Bạn là khách hàng cần được hỗ trợ?{' '}
            <Link href="/remote/phone" className="font-semibold text-slate-900 hover:underline">
              Nhập mã ghép ngay →
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
