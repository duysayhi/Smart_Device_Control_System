'use client';

import React from 'react';
import { Brain, CheckCircle2, Clock, Database, Play, Sparkles, Trash2, XCircle } from 'lucide-react';
import type { AppMemoryItem, FleetChatTurn } from '@/hooks/useFleetController';

export function WorkspaceHistoryPanel({
  history,
  appMemories = [],
  dbEngine,
  working,
  onRerun,
  onDeleteMemory,
}: {
  history: FleetChatTurn[];
  appMemories?: AppMemoryItem[];
  dbEngine: 'postgres' | 'pglite';
  working: boolean;
  onRerun: (prompt: string) => void;
  onDeleteMemory?: (packageName: string) => void;
}) {
  return (
    <div className="space-y-4">
      <section className="tac-panel p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 border-b border-zinc-200 pb-2.5">
          <h3 className="font-display text-sm font-bold uppercase text-zinc-950 flex items-center gap-2">
            <Brain className="h-4 w-4 text-zinc-950" />
            SỔ TAY KINH NGHIỆM AI ĐÃ HỌC ({appMemories.length} APP)
          </h3>
          <span className="font-mono text-[10px] uppercase text-zinc-500">TỰ HỌC VÀO DB</span>
        </div>

        {appMemories.length === 0 ? (
          <p className="font-mono text-xs text-zinc-500 py-2">
            Chưa có mẹo nào. Mỗi khi AI tự xử lý thành công trên một ứng dụng, kinh nghiệm sẽ tự động lưu tại đây để lần sau chạy nhanh hơn.
          </p>
        ) : (
          <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
            {appMemories.map((mem) => (
              <article
                key={mem.id}
                className="border border-zinc-200 bg-zinc-50 p-2.5 flex items-start justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-xs font-bold text-zinc-950">{mem.appLabel || mem.packageName}</span>
                    <code className="font-mono text-[10px] bg-zinc-200/70 px-1.5 py-0.5 text-zinc-700">
                      {mem.packageName}
                    </code>
                    <span className="font-mono text-[10px] text-emerald-700 font-bold">
                      {mem.successCount} lần học
                    </span>
                  </div>
                  <p className="text-xs text-zinc-700 leading-relaxed">{mem.tips}</p>
                </div>
                {onDeleteMemory && (
                  <button
                    type="button"
                    onClick={() => onDeleteMemory(mem.packageName)}
                    title="Xóa mẹo này"
                    className="p-1 text-zinc-400 hover:text-rose-600 transition shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="tac-panel p-4 space-y-3">
      <div className="flex items-center justify-between gap-2 border-b border-zinc-200 pb-2.5">
        <h3 className="font-display text-sm font-bold uppercase text-zinc-950 flex items-center gap-2">
          <Database className="h-4 w-4 text-zinc-950" />
          LỊCH SỬ LỆNH ĐÃ LƯU ({history.length})
        </h3>
        <span className="font-mono text-[10px] uppercase text-zinc-500">
          {dbEngine === 'postgres' ? 'POSTGRESQL' : 'PGLITE LOCAL DB'}
        </span>
      </div>

      {history.length === 0 ? (
        <p className="font-mono text-xs text-zinc-500 py-3">
          Chưa có lệnh nào được lưu. Khi cậu gửi lệnh AI, toàn bộ kế hoạch, kết quả và bước AI tự sửa sẽ tự động lưu tại đây.
        </p>
      ) : (
        <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
          {history.map((item) => {
            const isSuccess = item.status === 'SUCCESS';
            const isFail = item.status === 'FAILED' || item.status === 'ERROR';
            const adaptiveCount = (item.result?.report?.results ?? []).reduce(
              (sum, r) => sum + (r.executed_commands ?? []).filter((c) => c.startsWith('[AI TỰ SỬA')).length,
              0,
            );
            return (
              <article
                key={item.id}
                className="border border-zinc-200 bg-zinc-50 p-3 flex items-start justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-medium text-zinc-950 break-words">{item.prompt}</p>
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-zinc-500">
                    <span
                      className={`inline-flex items-center gap-1 font-bold ${
                        isSuccess ? 'text-emerald-700' : isFail ? 'text-rose-700' : 'text-amber-700'
                      }`}
                    >
                      {isSuccess ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : isFail ? (
                        <XCircle className="h-3 w-3" />
                      ) : (
                        <Clock className="h-3 w-3" />
                      )}
                      {item.status ?? 'SAVED'}
                    </span>
                    {item.totalMs ? <span>{item.totalMs}ms</span> : null}
                    {item.deviceCount ? <span>{item.deviceCount} máy</span> : null}
                    {adaptiveCount > 0 && (
                      <span className="inline-flex items-center gap-1 text-zinc-900 font-semibold">
                        <Sparkles className="h-3 w-3" />
                        {adaptiveCount} bước tự sửa
                      </span>
                    )}
                    <span>{new Date(item.createdAt).toLocaleTimeString('vi-VN')}</span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={working}
                  onClick={() => onRerun(item.prompt)}
                  title="Chạy lại lệnh này"
                  className="tac-btn shrink-0 inline-flex items-center gap-1 border border-zinc-300 bg-white px-2.5 py-1 text-[10px] text-zinc-900 hover:border-zinc-950 hover:bg-zinc-950 hover:text-white disabled:opacity-40"
                >
                  <Play className="h-3 w-3" />
                  CHẠY LẠI
                </button>
              </article>
            );
          })}
        </div>
      )}
      </section>
    </div>
  );
}
