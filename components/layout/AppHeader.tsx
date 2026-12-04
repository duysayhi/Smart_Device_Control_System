'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Columns2, LogIn, LogOut, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { desktopServerSnapshot, isLocalDesktopWindow, subscribeDesktopWindow } from '@/lib/desktop-navigation';
import type { ClientUser } from '@/hooks/useAppAuth';

interface AppHeaderProps {
  activeTab?: string;
  sidebarOpen?: boolean;
  onToggleSidebar?: () => void;
  splitOpen?: boolean;
  onToggleSplit?: () => void;
  user?: ClientUser | null;
  onLogout?: () => void;
  onAccount?: () => void;
}

const TAB_LABELS: Record<string, string> = {
  fleet: 'Điều phối AI',
  remote: 'Hỗ trợ từ xa (Tích hợp)',
  devices: 'Thiết bị & Kết nối',
  demo: 'Demo 100 máy',
  history: 'Kịch bản & Lịch sử',
  settings: 'Cài đặt & Passkey',
};

export const AppHeader: React.FC<AppHeaderProps> = ({
  activeTab = 'fleet',
  sidebarOpen = true,
  onToggleSidebar,
  splitOpen = false,
  onToggleSplit,
  user,
  onLogout,
  onAccount,
}) => {
  const desktop = React.useSyncExternalStore(subscribeDesktopWindow, isLocalDesktopWindow, desktopServerSnapshot);
  return (
    <header className="h-[52px] px-3 sm:px-4 gap-2 flex items-center justify-between shrink-0 z-20 bg-white/80 backdrop-blur-xl border-b border-slate-900/[0.07]">
      <div className="min-w-0 flex items-center gap-2.5">
        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            title={sidebarOpen ? 'Thu gọn thanh bên' : 'Mở thanh bên'}
            aria-label={sidebarOpen ? 'Thu gọn thanh bên' : 'Mở thanh bên'}
            className="hidden md:inline-flex pc-studio-btn-secondary items-center justify-center p-1.5 rounded-xl"
          >
            {sidebarOpen ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeftOpen className="h-4 w-4" />}
          </button>
        )}

        {!desktop && <Link
          href="/gioi-thieu"
          className="hidden sm:inline-flex pc-studio-btn-secondary items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Trang giới thiệu</span>
        </Link>}

        <div className="hidden sm:block h-4 w-px bg-slate-900/10" />

        <h2 className="text-xs sm:text-sm font-bold tracking-tight text-slate-900 truncate">
          {TAB_LABELS[activeTab] ?? 'Phone Commander'}
        </h2>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {onToggleSplit && (
          <button
            type="button"
            onClick={onToggleSplit}
            title={splitOpen ? 'Đóng khung màn hình phải' : 'Mở khung màn hình phải'}
            className={`hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs ${
              splitOpen ? 'pc-studio-btn-primary' : 'pc-studio-btn-secondary'
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
            <span>{splitOpen ? '1 khung' : 'Chia đôi'}</span>
          </button>
        )}

        {user ? <>
          <button type="button" onClick={onAccount} title={`Tài khoản: ${user.displayName}`}
            className="pc-studio-btn-secondary inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-slate-900 text-[10px] font-bold text-white">
                {user.displayName.slice(0, 1).toUpperCase()}
              </span>
              <span className="hidden sm:inline max-w-[110px] truncate font-medium text-slate-900">
                {user.displayName}
              </span>
          </button>
          {onLogout && <button type="button" title="Đăng xuất" aria-label="Đăng xuất" onClick={onLogout}
            className="pc-studio-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs">
            <LogOut size={15} aria-hidden="true" /> <span className="hidden sm:inline">Đăng xuất</span>
          </button>}
        </> : <Link href="/login" aria-label="Đăng nhập" className="pc-studio-btn-secondary inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs">
              <LogIn className="h-3.5 w-3.5 text-slate-900" />
              <span className="hidden sm:inline">Đăng nhập</span>
        </Link>}
      </div>
    </header>
  );
};
