'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Database, Fingerprint, LogIn, LogOut, Save, ShieldCheck, User } from 'lucide-react';
import type { useAppAuth } from '@/hooks/useAppAuth';

type AuthState = ReturnType<typeof useAppAuth>;

export function AccountSettingsPanel({
  auth,
  onSettingsChanged,
}: {
  auth: AuthState;
  onSettingsChanged?: (autoRun: boolean) => void;
}) {
  const [nameInput, setNameInput] = useState(auth.user?.displayName ?? '');
  const [statusMsg, setStatusMsg] = useState('');
  const [busy, setBusy] = useState(false);

  React.useEffect(() => {
    if (auth.user?.displayName) setNameInput(auth.user.displayName);
  }, [auth.user?.displayName]);

  const handleSaveName = async () => {
    if (!nameInput.trim() || busy) return;
    setBusy(true);
    setStatusMsg('');
    try {
      await auth.updateProfile(nameInput.trim());
      setStatusMsg('Đã lưu tên hiển thị vào Database.');
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : 'Lưu thất bại.');
    } finally {
      setBusy(false);
    }
  };

  const handleEnrollPasskey = async () => {
    if (busy) return;
    setBusy(true);
    setStatusMsg('');
    try {
      await auth.enrollPasskey('Windows Hello / Trình duyệt này');
      setStatusMsg('Đã đăng ký Passkey thành công! Lần sau có thể đăng nhập bằng vân tay / khuôn mặt.');
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : 'Chưa thể đăng ký Passkey.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async (key: 'autoRun' | 'adaptiveRecovery') => {
    const nextVal = !auth.settings[key];
    await auth.updateSettings({ [key]: nextVal });
    if (key === 'autoRun') onSettingsChanged?.(nextVal);
    setStatusMsg('Đã lưu cấu hình vào Database.');
  };

  return (
    <section className="tac-panel p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-3">
        <div className="flex items-center gap-2">
          <User className="h-4 w-4 text-zinc-950" />
          <h3 className="font-display text-sm font-bold uppercase text-zinc-950">TÀI KHOẢN &amp; DATABASE</h3>
        </div>
        <span className="inline-flex items-center gap-1.5 border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-[10px] uppercase text-zinc-700">
          <Database className="h-3 w-3 text-zinc-900" />
          {auth.dbEngine === 'postgres' ? 'POSTGRESQL' : 'PGLITE LOCAL DB'}
        </span>
      </div>

      {auth.authenticated && auth.user ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 border border-zinc-200 bg-zinc-50 p-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center bg-zinc-950 font-display text-sm font-bold text-white">
                {auth.user.displayName.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-zinc-950 truncate">{auth.user.displayName}</p>
                <p className="font-mono text-[11px] text-zinc-500 truncate">
                  {auth.user.email} · {auth.user.authProvider.toUpperCase()}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="tac-btn border border-zinc-300 bg-white px-2.5 py-1.5 text-[11px] text-zinc-800 hover:border-zinc-950"
              >
                ĐỔI TÀI KHOẢN
              </Link>
              <button
                type="button"
                onClick={() => void auth.logout()}
                className="tac-btn inline-flex items-center gap-1 border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-700 hover:bg-rose-600 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                ĐĂNG XUẤT
              </button>
            </div>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Tên hiển thị"
              className="flex-1 border border-zinc-300 bg-white px-3 py-1.5 text-xs text-zinc-950 focus:border-zinc-950 focus:outline-none"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSaveName()}
              className="tac-btn inline-flex items-center gap-1.5 border border-zinc-950 bg-zinc-950 px-3 py-1.5 text-[11px] text-white hover:bg-zinc-800 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              LƯU TÊN
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border border-zinc-200 bg-zinc-50 p-3">
            <div className="space-y-0.5">
              <p className="font-display text-xs font-bold uppercase text-zinc-950 flex items-center gap-1.5">
                <Fingerprint className="h-3.5 w-3.5 text-zinc-950" />
                PASSKEY / WINDOWS HELLO ({auth.passkeys.length})
              </p>
              <p className="text-[11px] text-zinc-500">Đăng nhập 1 chạm không cần gõ mật khẩu.</p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleEnrollPasskey()}
              className="tac-btn border border-zinc-300 bg-white px-3 py-1.5 text-[11px] text-zinc-900 hover:border-zinc-950 hover:bg-zinc-950 hover:text-white disabled:opacity-50"
            >
              + THÊM PASSKEY
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-zinc-200 bg-zinc-50 p-3">
          <div className="space-y-0.5">
            <p className="font-display text-xs font-bold uppercase text-zinc-950">CHẾ ĐỘ CỤC BỘ (CHƯA ĐĂNG NHẬP)</p>
            <p className="text-[11px] text-zinc-600">
              Dữ liệu vẫn được lưu tự động vào Database cục bộ. Đăng nhập để bảo vệ tài khoản &amp; dùng Passkey.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void auth.loginLocalQuick()}
              className="tac-btn inline-flex items-center gap-1.5 border border-zinc-300 bg-white px-3 py-1.5 text-[11px] text-zinc-900 hover:border-zinc-950"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              MỞ PHIÊN CỤC BỘ
            </button>
            <Link
              href="/login"
              className="tac-btn inline-flex items-center gap-1.5 border border-zinc-950 bg-zinc-950 px-3 py-1.5 text-[11px] text-white hover:bg-zinc-800"
            >
              <LogIn className="h-3.5 w-3.5" />
              ĐĂNG NHẬP
            </Link>
          </div>
        </div>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => void handleToggle('autoRun')}
          className={`flex items-center justify-between border px-3 py-2 text-left transition ${
            auth.settings.autoRun
              ? 'border-zinc-950 bg-zinc-950 text-white'
              : 'border-zinc-200 bg-white text-zinc-600'
          }`}
        >
          <span className="font-mono text-[11px] uppercase">Tự động chạy lệnh</span>
          <span className="font-mono text-[10px] font-bold">{auth.settings.autoRun ? 'BẬT' : 'TẮT'}</span>
        </button>

        <button
          type="button"
          onClick={() => void handleToggle('adaptiveRecovery')}
          className={`flex items-center justify-between border px-3 py-2 text-left transition ${
            auth.settings.adaptiveRecovery
              ? 'border-zinc-950 bg-zinc-950 text-white'
              : 'border-zinc-200 bg-white text-zinc-600'
          }`}
        >
          <span className="font-mono text-[11px] uppercase">AI tự sửa khi lỗi</span>
          <span className="font-mono text-[10px] font-bold">{auth.settings.adaptiveRecovery ? 'BẬT' : 'TẮT'}</span>
        </button>
      </div>

      {statusMsg && <p className="font-mono text-[11px] text-zinc-700">{statusMsg}</p>}
    </section>
  );
}
