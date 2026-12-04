'use client';

import React from 'react';
import Link from 'next/link';
import {
  Cpu,
  Smartphone,
  History,
  LayoutGrid,
  Settings,
  Link2,
  Plus,
  MessageSquare,
  Trash2,
  LogIn,
  LogOut,
  Database,
  ExternalLink,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ClientUser } from '@/hooks/useAppAuth';
import type { WorkspaceSessionSummary } from '@/hooks/useFleetController';

interface NavItem {
  id: string;
  label: string;
  icon: React.ElementType;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'fleet', label: 'Điều phối AI', icon: Cpu },
  { id: 'remote', label: 'Hỗ trợ từ xa', icon: Link2 },
  { id: 'devices', label: 'Thiết bị', icon: Smartphone },
  { id: 'demo', label: 'Demo 100 máy', icon: LayoutGrid },
  { id: 'history', label: 'Kịch bản & Lịch sử', icon: History },
  { id: 'settings', label: 'Cài đặt & Passkey', icon: Settings },
];

interface AppSidebarProps {
  activeTab?: string;
  onTabChange?: (tabId: string) => void;
  className?: string;
  user?: ClientUser | null;
  dbEngine?: 'postgres' | 'pglite';
  customerAppHref?: string;
  onLogout?: () => void;
  sessions?: WorkspaceSessionSummary[];
  activeSessionId?: string | null;
  onNewSession?: () => void;
  onSelectSession?: (id: string) => void;
  onDeleteSession?: (id: string) => void;
}

export const AppSidebar: React.FC<AppSidebarProps> = ({
  activeTab = 'fleet',
  onTabChange,
  className,
  user,
  customerAppHref,
  onLogout,
  sessions = [],
  activeSessionId,
  onNewSession,
  onSelectSession,
  onDeleteSession,
}) => {
  return (
    <aside
      className={cn(
        'hidden md:flex md:w-[248px] shrink-0 text-slate-900 flex-col justify-between h-full overflow-hidden select-none z-30 pc-studio-card rounded-2xl',
        className,
      )}
    >
      <div className="flex flex-col min-h-0 flex-1">
        {/* Brand Header */}
        <div className="h-[54px] px-4 flex items-center justify-between gap-2 border-b border-slate-900/[0.07] shrink-0">
          <Link href="/gioi-thieu" className="flex items-center gap-2.5 min-w-0 group">
            <div className="w-7 h-7 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-sm">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="6" y="3" width="12" height="18" rx="3" />
                <circle cx="12" cy="17" r="1" fill="currentColor" stroke="none" />
              </svg>
            </div>
            <span className="font-bold text-sm tracking-tight text-slate-900 truncate group-hover:opacity-80 transition">
              Phone Commander
            </span>
          </Link>
          {onNewSession && (
            <button
              type="button"
              onClick={onNewSession}
              title="Phiên chat mới"
              className="pc-studio-btn-secondary p-1.5 rounded-xl"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <nav className="p-2.5 space-y-1 shrink-0">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onTabChange?.(item.id)}
                className={cn(
                  'w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs text-left transition',
                  isActive
                    ? 'bg-white text-slate-900 font-semibold border border-slate-900/10 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-900/[0.04] font-medium border border-transparent',
                )}
              >
                <Icon
                  className={cn(
                    'w-4 h-4 shrink-0',
                    isActive ? 'text-slate-900' : 'text-slate-400',
                  )}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Persisted Chat Sessions List */}
        <div className="flex-1 min-h-0 flex flex-col border-t border-slate-900/[0.07] mt-1 pt-2.5 px-2.5">
          <div className="flex items-center justify-between px-1.5 pb-1.5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Phiên đã lưu ({sessions.length})
            </span>
            <Database className="w-3 h-3 text-slate-400" />
          </div>
          <div className="flex-1 overflow-y-auto space-y-1 pr-0.5">
            {sessions.length === 0 ? (
              <p className="px-2 py-2 text-[11px] text-slate-400">Chưa có phiên nào</p>
            ) : (
              sessions.map((s) => {
                const active = s.id === activeSessionId;
                return (
                  <div
                    key={s.id}
                    className={cn(
                      'group flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs transition',
                      active
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'hover:bg-slate-900/[0.04] text-slate-700',
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectSession?.(s.id);
                        onTabChange?.('fleet');
                      }}
                      className="flex-1 min-w-0 flex items-center gap-2 text-left"
                    >
                      <MessageSquare className={cn('w-3.5 h-3.5 shrink-0', active ? 'text-white' : 'text-slate-400')} />
                      <span className="truncate">{s.title}</span>
                    </button>
                    {onDeleteSession && (
                      <button
                        type="button"
                        onClick={() => onDeleteSession(s.id)}
                        title="Xóa phiên"
                        className={cn(
                          'opacity-0 group-hover:opacity-100 p-0.5 transition',
                          active ? 'text-slate-300 hover:text-white' : 'text-slate-400 hover:text-rose-600',
                        )}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Bottom Account + Customer Link */}
      <div className="p-2.5 border-t border-slate-900/[0.07] space-y-2 shrink-0 bg-slate-50/70">
        {user ? (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-900/[0.08] bg-white px-2.5 py-2 shadow-sm">
            <button
              type="button"
              onClick={() => onTabChange?.('settings')}
              className="flex items-center gap-2 min-w-0 text-left"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-xs font-bold text-white">
                {user.displayName.slice(0, 1).toUpperCase()}
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-slate-900 truncate">
                  {user.displayName}
                </span>
                <span className="block font-mono text-[10px] text-slate-500 truncate">
                  {user.authProvider === 'local' ? 'Cục bộ · DB' : user.email}
                </span>
              </span>
            </button>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                title="Đăng xuất"
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ) : (
          <Link
            href="/login"
            className="pc-studio-btn-primary flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Đăng nhập một lần</span>
          </Link>
        )}

        <Link
          href={customerAppHref ?? '/remote/phone'}
          target={customerAppHref ? '_blank' : undefined}
          rel={customerAppHref ? 'noopener noreferrer' : undefined}
          prefetch={customerAppHref ? false : undefined}
          className="pc-studio-btn-secondary flex items-center justify-between px-3 py-2 rounded-xl text-xs text-slate-700"
        >
          <span>App Khách hàng</span>
          <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
        </Link>
      </div>
    </aside>
  );
};
