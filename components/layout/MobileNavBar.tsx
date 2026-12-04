'use client';

import React from 'react';
import { Cpu, Link2, Smartphone, History, LayoutGrid, Settings } from 'lucide-react';
import { cn } from '@/lib/utils';

interface MobileNavBarProps {
  activeTab?: string;
  onTabChange?: (tabId: string) => void;
}

const MOBILE_TABS = [
  { id: 'fleet', label: 'Điều phối', icon: Cpu },
  { id: 'remote', label: 'Từ xa', icon: Link2 },
  { id: 'devices', label: 'Thiết bị', icon: Smartphone },
  { id: 'demo', label: 'Demo', icon: LayoutGrid },
  { id: 'history', label: 'Lịch sử', icon: History },
  { id: 'settings', label: 'Cài đặt', icon: Settings },
];

export const MobileNavBar: React.FC<MobileNavBarProps> = ({ activeTab = 'fleet', onTabChange }) => {
  return (
    <nav
      aria-label="Điều hướng di động"
      className="fixed inset-x-0 bottom-0 z-30 md:hidden border-t border-slate-900/[0.08] bg-white/95 backdrop-blur-xl px-1.5 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
    >
      <div className="grid grid-cols-6 gap-1">
        {MOBILE_TABS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => onTabChange?.(item.id)}
              className={cn(
                'flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl text-[10px] font-medium transition',
                active
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-900',
              )}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate max-w-full px-0.5">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
