'use client';

import React, { useCallback, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { AppHeader } from '@/components/layout/AppHeader';
import { MobileNavBar } from '@/components/layout/MobileNavBar';
import type { ClientUser } from '@/hooks/useAppAuth';
import type { WorkspaceSessionSummary } from '@/hooks/useFleetController';

const STAGE_TITLES: Record<string, string> = {
  '3d': 'Màn hình trực tiếp',
  remote: 'Hỗ trợ từ xa (Tích hợp)',
  devices: 'Thiết bị & Kết nối',
  history: 'Lịch sử & Kinh nghiệm AI',
  settings: 'Cài đặt & Tài khoản',
};

interface DashboardLayoutProps {
  children: React.ReactNode;
  stagePane?: React.ReactNode;
  stageTab?: string;
  onStageTabChange?: (tab: string) => void;
  stageOpen?: boolean;
  onToggleStage?: () => void;
  activeTab?: string;
  onTabChange?: (tab: string) => void;
  onNewSession?: () => void;
  user?: ClientUser | null;
  dbEngine?: 'postgres' | 'pglite';
  customerAppHref?: string;
  onLogout?: () => void;
  sessions?: WorkspaceSessionSummary[];
  activeSessionId?: string | null;
  onSelectSession?: (id: string) => void;
  onDeleteSession?: (id: string) => void;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  children,
  stagePane,
  stageTab = '3d',
  stageOpen = true,
  onToggleStage,
  activeTab = 'fleet',
  onTabChange,
  onNewSession,
  user,
  dbEngine,
  customerAppHref,
  onLogout,
  sessions,
  activeSessionId,
  onSelectSession,
  onDeleteSession,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [splitRatio, setSplitRatio] = useState(48);
  const containerRef = useRef<HTMLDivElement>(null);

  const startResize = useCallback((event: React.MouseEvent) => {
    event.preventDefault();
    const container = containerRef.current;
    if (!container) return;

    const onMove = (moveEvent: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      const pct = ((moveEvent.clientX - rect.left) / Math.max(rect.width, 1)) * 100;
      setSplitRatio(Math.min(70, Math.max(30, pct)));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }, []);

  const showRightStage = stageOpen && Boolean(stagePane);

  return (
    <div className="pc-studio-shell relative h-dvh flex flex-col overflow-hidden">
      <AppHeader
        activeTab={activeTab}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
        splitOpen={showRightStage}
        onToggleSplit={onToggleStage}
        user={user}
        onLogout={onLogout}
        onAccount={() => onTabChange?.('settings')}
      />

      <div className="relative flex-1 flex min-h-0 min-w-0 p-2.5 sm:p-3 gap-2.5 sm:gap-3 overflow-hidden">
        {/* Column 1: Bright Studio Sidebar */}
        {sidebarOpen && (
          <AppSidebar
            activeTab={activeTab}
            onTabChange={onTabChange}
            user={user}
            dbEngine={dbEngine}
            customerAppHref={customerAppHref}
            onLogout={onLogout}
            sessions={sessions}
            activeSessionId={activeSessionId}
            onNewSession={onNewSession}
            onSelectSession={onSelectSession}
            onDeleteSession={onDeleteSession}
          />
        )}

        {/* Columns 2 & 3: Main Workspace + Right Live Stage (Non-scrolling outer shell) */}
        <div ref={containerRef} className="relative flex-1 flex min-h-0 min-w-0 gap-2 overflow-hidden">
          <main
            style={showRightStage ? { width: `${splitRatio}%` } : undefined}
            className={`pc-studio-card rounded-2xl relative min-h-0 min-w-0 ${
              activeTab === 'demo' ? 'overflow-hidden pb-16 md:pb-0' : 'overflow-y-auto p-3.5 sm:p-4 pb-20 md:pb-4'
            } ${
              showRightStage ? 'md:shrink-0 w-full' : 'flex-1 w-full'
            }`}
          >
            {children}
          </main>

          {showRightStage && (
            <>
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Kéo để chỉnh kích thước"
                onMouseDown={startResize}
                className="hidden md:flex w-1.5 shrink-0 cursor-col-resize items-center justify-center rounded-full bg-slate-900/[0.06] hover:bg-slate-900/25 transition"
              >
                <div className="h-10 w-0.5 bg-slate-400 rounded-full" />
              </div>

              <section className="hidden md:flex flex-1 min-w-0 min-h-0 flex-col pc-studio-card rounded-2xl overflow-hidden">
                <div className="flex items-center justify-between gap-2 border-b border-slate-900/[0.07] bg-white/70 px-4 py-2.5 shrink-0">
                  <span className="text-xs font-bold tracking-tight text-slate-900">
                    {STAGE_TITLES[stageTab] ?? 'Màn hình trực tiếp'}
                  </span>
                  {onToggleStage && (
                    <button
                      type="button"
                      onClick={onToggleStage}
                      title="Đóng khung phải"
                      className="p-1 rounded-lg text-slate-500 hover:text-slate-950 hover:bg-slate-900/[0.06] transition"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto p-4">{stagePane}</div>
              </section>
            </>
          )}
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <MobileNavBar activeTab={activeTab} onTabChange={onTabChange} />
    </div>
  );
};
