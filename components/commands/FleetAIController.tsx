'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUp,
  CheckCircle2,
  Play,
  RefreshCw,
  Smartphone,
  Square,
  Zap,
} from 'lucide-react';
import type { FleetControllerState } from '@/hooks/useFleetController';
import { VoiceCommand } from './VoiceCommand';

const QUICK_PROMPTS = [
  'Mở Máy ảnh',
  'Mở Cài đặt rồi vào Wi-Fi',
  'Mở Facebook rồi vuốt lên 3 lần',
  'Về màn hình chính',
];

/** Center Pane — Clean Monochrome White & Black AI Command Thread */
export function FleetChatPane({ fleet }: { fleet: FleetControllerState }) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [fleet.turns.length, fleet.phase]);

  return (
    <div className="mx-auto flex h-full w-full max-w-3xl flex-col justify-between gap-3">
      {/* Scrollable Conversation Thread */}
      <div className="flex-1 overflow-y-auto space-y-4 pr-1">
        {fleet.turns.length === 0 ? (
          <div className="flex h-full min-h-[240px] flex-col items-center justify-center text-center px-2 py-8 space-y-5">
            <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wide text-zinc-950">
              PHONE COMMANDER
            </h1>

            <div className="flex flex-wrap justify-center gap-2">
              {QUICK_PROMPTS.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => fleet.setPrompt(sample)}
                  className="border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4 py-2">
            {fleet.turns.map((turn) => {
              const planValid =
                turn.plan &&
                fleet.activePlan?.reference === turn.plan.reference &&
                turn.plan.expiresAt > fleet.clock;

              return (
                <div key={turn.id} className="space-y-3">
                  {/* User Message Bubble — Crisp Solid Black */}
                  <div className="ml-auto max-w-[85%] border border-zinc-950 bg-zinc-950 px-4 py-2.5 text-sm text-white">
                    {turn.prompt}
                  </div>

                  {/* AI Conversational Plan & Execution Card */}
                  {turn.plan && (
                    <section className="tac-panel space-y-3 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <span className="block font-mono text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                            TRỢ LÝ AI · {turn.plan.devices.length} THIẾT BỊ
                          </span>
                          <p className="text-sm text-zinc-950 leading-relaxed">
                            {turn.plan.intent.assistant_reply || `Dạ để mình thực hiện: ${turn.plan.intent.intent_summary}`}
                          </p>
                        </div>
                        {planValid && (
                          <span className="font-mono text-[10px] font-bold text-zinc-500">
                            {Math.max(0, Math.ceil((turn.plan.expiresAt - fleet.clock) / 1000))}s
                          </span>
                        )}
                      </div>

                      <details className="border-t border-zinc-200 pt-2">
                        <summary className="cursor-pointer font-mono text-[11px] text-zinc-500 hover:text-zinc-900 select-none">
                          Chi tiết kế hoạch
                        </summary>
                        <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs text-zinc-700">
                          {turn.plan.intent.actions.map((action) => (
                            <li key={action.step}>
                              <span className="font-semibold text-zinc-950">{action.action_type}</span>{' '}
                              <code className="break-all text-[11px] bg-zinc-100 px-1 py-0.5 text-zinc-800">
                                {JSON.stringify(action.params)}
                              </code>
                            </li>
                          ))}
                        </ol>
                        {turn.plan.intent.device_overrides.map((override, index) => (
                          <div key={index} className="mt-3 text-xs text-zinc-700">
                            <p className="font-semibold">
                              {override.target_ids.map(id => turn.plan?.devices.find(device => device.id === id)?.name ?? id).join(', ')}
                            </p>
                            <ol start={(turn.plan?.intent.actions.length ?? 0) + 1} className="mt-1 list-decimal space-y-1 pl-5">
                              {override.actions.map(action => (
                                <li key={action.step}>
                                  <span className="font-semibold">{action.action_type}</span>{' '}
                                  <code className="break-all text-[11px]">{JSON.stringify(action.params)}</code>
                                </li>
                              ))}
                            </ol>
                          </div>
                        ))}
                      </details>

                      {turn.plan.intent.need_confirmation && planValid && (
                        <p className="flex items-center gap-2 border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-900">
                          <AlertTriangle className="h-4 w-4 shrink-0" />
                          Thao tác nhạy cảm — xác nhận để thực thi.
                        </p>
                      )}

                      {planValid && (
                        <div className="flex justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => fleet.setActivePlan(undefined)}
                            className="tac-btn border border-zinc-300 bg-white px-3 py-1.5 text-[11px] text-zinc-700 hover:border-zinc-950"
                          >
                            HUỶ
                          </button>
                          <button
                            type="button"
                            disabled={fleet.working}
                            onClick={() => void fleet.executePlan(turn.plan!, turn.id)}
                            className="tac-btn inline-flex items-center gap-1.5 border border-zinc-950 bg-zinc-950 px-4 py-1.5 text-[11px] text-white hover:bg-zinc-800 disabled:opacity-50"
                          >
                            <Play className="h-3.5 w-3.5" />
                            {turn.plan.intent.need_confirmation ? 'XÁC NHẬN & CHẠY' : 'THỰC THI NGAY'}
                          </button>
                        </div>
                      )}
                    </section>
                  )}

                  {/* Conversational Execution Summary */}
                  {turn.result && (() => {
                    const allOk = turn.result.report.results.length > 0 && turn.result.report.results.every((r) => r.status === 'SUCCESS');
                    const deviceNames = turn.result.devices.map((d) => d.name).join(', ');
                    return (
                      <section className="tac-panel space-y-2.5 p-4">
                        <div className="flex items-start gap-2">
                          <CheckCircle2 className={`h-4 w-4 shrink-0 mt-0.5 ${allOk ? 'text-emerald-600' : 'text-rose-600'}`} />
                          <div className="space-y-0.5">
                            <p className="text-sm text-zinc-950 leading-relaxed">
                              {allOk
                                ? `Xong rồi ạ! Mình đã hoàn tất trên ${deviceNames || 'thiết bị'} (${(turn.result.report.total_ms / 1000).toFixed(1)}s). Bạn cần mình giúp gì tiếp không?`
                                : `Mình đã thử thực hiện trên ${deviceNames || 'thiết bị'} nhưng gặp trục trặc ở bên dưới. Bạn kiểm tra lại hoặc nhắn mình thử cách khác nhé!`}
                            </p>
                          </div>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {turn.result.report.results.map((item) => {
                            const dev = turn.result!.devices.find((d) => d.id === item.device_id);
                            const steps = item.step_verifications ?? [];
                            return (
                              <article key={item.device_id} className="border border-zinc-200 bg-zinc-50 p-2.5 sm:col-span-2">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="font-display text-xs font-bold text-zinc-950 truncate">
                                    {dev?.name ?? item.device_id}
                                  </p>
                                  <span
                                    className={`font-mono text-[10px] font-bold ${
                                      item.status === 'SUCCESS' ? 'text-emerald-700' : 'text-rose-700'
                                    }`}
                                  >
                                    {item.status === 'SUCCESS' ? 'Đã xác minh' : 'Chưa hoàn tất'} · {item.latency_ms}ms
                                  </span>
                                </div>
                                {steps.length > 0 && (
                                  <ol className="mt-2 space-y-1 border-t border-zinc-200 pt-2 text-xs">
                                    {steps.map((step) => (
                                      <li key={step.step} className={step.status === 'VERIFIED' ? 'text-emerald-800' : 'text-rose-700'}>
                                        Bước {step.step} · {step.status === 'VERIFIED' ? 'Đã xác minh' : 'Chưa xác minh'} · {step.detail}
                                      </li>
                                    ))}
                                  </ol>
                                )}
                                {item.error && <p className="mt-1 text-xs text-rose-700">{item.error}</p>}
                              </article>
                            );
                          })}
                        </div>
                      </section>
                    );
                  })()}

                  {turn.clarification && (
                    <div className="tac-panel px-4 py-3 text-sm text-zinc-900 bg-white">
                      <span className="block font-mono text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">
                        TRỢ LÝ AI · TRẢ LỜI BÊN DƯỚI ĐỂ TIẾP TỤC
                      </span>
                      <p className="leading-relaxed">{turn.clarification}</p>
                    </div>
                  )}

                  {turn.error && (
                    <div role="alert" className="border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                      {turn.error}
                    </div>
                  )}
                </div>
              );
            })}

            {fleet.working && (
              <div className="tac-panel px-4 py-3 space-y-2">
                <div className="flex items-center gap-2.5 font-mono text-xs text-zinc-900">
                  <Zap className="h-4 w-4 animate-pulse text-zinc-950 shrink-0" />
                  <span>
                    {fleet.phase === 'planning'
                      ? 'ĐANG QUAN SÁT MÀN HÌNH & PHÂN TÍCH...'
                      : fleet.liveStatus || 'ĐANG THỰC THI TRÊN MÁY THẬT...'}
                  </span>
                </div>
                {fleet.liveSteps.length > 0 && (
                  <ul className="space-y-1 border-t border-zinc-200 pt-2 font-mono text-[11px] text-zinc-700">
                    {fleet.liveSteps.map((line, i) => (
                      <li key={i} className="leading-snug">
                        {line}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Pinned Bottom Prompt Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void fleet.submitPlan(fleet.prompt);
        }}
        className="tac-panel shrink-0 p-3 space-y-2.5"
      >
        <textarea
          id="fleet-prompt"
          value={fleet.prompt}
          onChange={(e) => fleet.setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void fleet.submitPlan(fleet.prompt);
            }
          }}
          rows={2}
          maxLength={1600}
          disabled={fleet.working}
          className="w-full resize-none border-0 bg-transparent px-1 py-0.5 text-sm text-zinc-950 outline-none placeholder:text-zinc-400"
          placeholder="Nhập bất kỳ lệnh nào... (VD: Mở Máy ảnh, Mở Cài đặt rồi vào Wi-Fi...)"
        />

        <VoiceCommand onText={fleet.setPrompt} disabled={fleet.working} />
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-2">
          <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 bg-emerald-600" />
              <strong className="text-zinc-950">{fleet.selectedDevices.length}</strong>/{fleet.allDevices.length} MÁY
            </span>
            <button
              type="button"
              onClick={() => fleet.setAutoRun((v) => !v)}
              className={`border px-2 py-0.5 text-[10px] font-bold uppercase transition ${
                fleet.autoRun
                  ? 'border-zinc-950 bg-zinc-950 text-white'
                  : 'border-zinc-300 bg-zinc-100 text-zinc-600'
              }`}
              title="Tự động thực thi ngay sau khi AI lập kế hoạch"
            >
              TỰ CHẠY: {fleet.autoRun ? 'BẬT' : 'TẮT'}
            </button>
          </div>

          <div className="flex items-center gap-2">
            {fleet.phase === 'executing' && (
              <button
                type="button"
                onClick={() => void fleet.stopAll()}
                className="tac-btn inline-flex items-center gap-1 border border-rose-600 bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-700 hover:bg-rose-600 hover:text-white"
              >
                <Square className="h-3 w-3" />
                DỪNG
              </button>
            )}
            {(() => {
              // Say why the button is locked instead of leaving a silently greyed-out control.
              const blocked = fleet.working ? 'Đang xử lý lệnh trước…'
                : !fleet.inventory ? 'Đang tải danh sách máy…'
                : !fleet.inventory.aiReady ? 'Chưa cấu hình AI: thêm khoá Gemini trong Cài đặt.'
                : fleet.allDevices.length === 0 ? 'Chưa có điện thoại: cắm USB (bật Gỡ lỗi USB) hoặc ghép Wi-Fi ở tab Thiết bị.'
                : fleet.selectedDevices.length === 0 ? 'Chọn ít nhất một máy để gửi lệnh.'
                : '';
              return <>
                {blocked && <span role="status" className="max-w-[22rem] text-right text-[11px] leading-snug text-zinc-500">{blocked}</span>}
                <button
                  type="submit"
                  disabled={Boolean(blocked) || !fleet.prompt.trim()}
                  title={blocked || (!fleet.prompt.trim() ? 'Nhập lệnh để gửi.' : undefined)}
                  className="fleet-primary inline-flex items-center gap-1.5 px-4 py-1.5 text-xs transition disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                  GỬI LỆNH
                </button>
              </>;
            })()}
          </div>
        </div>
      </form>
    </div>
  );
}

/** Live Android Screen Card polling /api/devices/[serial]/screenshot */
function LivePhoneScreen({
  serial,
  name,
  busy,
  refreshTick,
}: {
  serial: string;
  name: string;
  busy: boolean;
  refreshTick: number;
}) {
  const [frame, setFrame] = useState('');
  const [scrcpyStatus, setScrcpyStatus] = useState('');

  useEffect(() => {
    const abort = new AbortController();
    let frameUrl = '';
    let timer: ReturnType<typeof setTimeout>;
    const refresh = async () => {
      if (!document.hidden) {
        try {
          const response = await fetch(`/api/devices/${encodeURIComponent(serial)}/screenshot?width=360`, {
            cache: 'no-store',
            signal: AbortSignal.any([abort.signal, AbortSignal.timeout(7000)]),
          });
          if (response.ok) {
            const blob = await response.blob();
            if (!abort.signal.aborted) {
              if (frameUrl) URL.revokeObjectURL(frameUrl);
              frameUrl = URL.createObjectURL(blob);
              setFrame(frameUrl);
            }
          }
        } catch {
          // Keep the last available frame until capture recovers.
        }
      }
      if (!abort.signal.aborted) timer = setTimeout(refresh, busy ? 2500 : 1200);
    };
    void refresh();
    return () => {
      abort.abort();
      clearTimeout(timer);
      if (frameUrl) URL.revokeObjectURL(frameUrl);
    };
  }, [serial, busy, refreshTick]);

  async function openScrcpy() {
    setScrcpyStatus('Đang mở...');
    try {
      const res = await fetch(`/api/devices/${encodeURIComponent(serial)}/remote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await res.json().catch(() => ({}));
      setScrcpyStatus(res.ok ? 'Đã mở cửa sổ điều khiển' : data.error ?? 'Lỗi mở scrcpy');
    } catch {
      setScrcpyStatus('Không mở được scrcpy');
    }
  }

  return (
    <div className="flex flex-col items-center gap-2 border border-zinc-200 bg-white p-2.5">
      <div className="flex w-full items-center justify-between gap-2">
        <span className="font-display text-xs font-bold text-zinc-950 truncate">{name}</span>
        <button
          type="button"
          onClick={() => void openScrcpy()}
          className="tac-btn border border-zinc-300 bg-white px-2 py-0.5 text-[10px] text-zinc-900 hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
        >
          Xem mượt · scrcpy
        </button>
      </div>

      <div className="relative flex w-full max-w-[230px] aspect-[9/19] items-center justify-center overflow-hidden border-2 border-zinc-900 bg-zinc-950">
        {frame ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={frame} alt={`Màn hình ${name}`} className="h-full w-full object-contain" />
        ) : (
          <span className="px-3 text-center text-xs text-zinc-300">Đang chờ ảnh từ thiết bị</span>
        )}
      </div>

      {scrcpyStatus && <span className="font-mono text-[10px] text-zinc-600">{scrcpyStatus}</span>}
    </div>
  );
}

/** Right Pane — Clean Live Phone Screen Mirror + Device Selector */
export function Fleet3DStagePane({ fleet }: { fleet: FleetControllerState }) {
  const androidLive = fleet.allDevices.filter((d) => d.platform === 'ANDROID' && d.usable);
  const [previewDeviceId, setPreviewDeviceId] = useState('');
  const focused = androidLive.find(device => device.id === previewDeviceId)
    ?? fleet.selectedDevices.find(device => device.platform === 'ANDROID')
    ?? androidLive[0];

  return (
    <div className="flex h-full flex-col gap-3">
      {/* Live Phone Screen Stage */}
      <div className="tac-panel relative flex-1 min-h-[280px] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between gap-2 border-b border-zinc-200 bg-white px-3 py-2 shrink-0">
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-600">
            TRỰC TIẾP ({androidLive.length} MÁY)
          </span>
          <button
            type="button"
            onClick={() => {
              fleet.bumpScreenTick();
              void fleet.scan(true);
            }}
            disabled={fleet.scanning || fleet.working}
            className="tac-btn inline-flex items-center gap-1 border border-zinc-300 bg-white px-2.5 py-1 text-[10px] text-zinc-900 hover:border-zinc-950 hover:bg-zinc-950 hover:text-white disabled:opacity-45"
          >
            <RefreshCw className={`h-3 w-3 ${fleet.scanning ? 'animate-spin' : ''}`} />
            QUÉT
          </button>
        </div>

        <div className="flex-1 overflow-y-auto bg-zinc-50 p-3">
          {focused ? (
            <div className="grid gap-3">
              {androidLive.length > 1 && (
                <label className="grid gap-1 text-xs font-medium text-zinc-700">
                  Màn hình ưu tiên
                  <select className="rounded-md border border-zinc-300 bg-white px-2 py-1.5" value={focused.id}
                    onChange={(event) => setPreviewDeviceId(event.target.value)}>
                    {androidLive.map(device => <option key={device.id} value={device.id}>{device.name} · {device.id}</option>)}
                  </select>
                </label>
              )}
              <LivePhoneScreen key={focused.id} serial={focused.serial} name={focused.name}
                busy={fleet.working} refreshTick={fleet.screenTick} />
            </div>
          ) : (
            <div className="flex h-full min-h-[220px] items-center justify-center text-center font-mono text-xs text-zinc-500 px-4">
              Cắm điện thoại Android qua USB hoặc Wi-Fi rồi bấm QUÉT để hiện màn hình trực tiếp.
            </div>
          )}
        </div>
      </div>

      {/* Connected Devices Selector List */}
      <div className="tac-panel shrink-0 p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-display text-xs font-bold uppercase tracking-wider text-zinc-950">
            THIẾT BỊ ({fleet.allDevices.length})
          </span>
          {fleet.usableDevices.length > 1 && (
            <button
              type="button"
              onClick={fleet.toggleSelectAll}
              className="font-mono text-[10px] font-bold uppercase text-zinc-700 hover:text-zinc-950 hover:underline"
            >
              {fleet.selectedDevices.length === fleet.usableDevices.length ? 'Bỏ chọn' : 'Chọn tất cả'}
            </button>
          )}
        </div>

        {!fleet.allDevices.length ? (
          <p className="font-mono text-[11px] text-zinc-500">0 thiết bị · Cắm USB / Wi-Fi rồi bấm QUÉT</p>
        ) : (
          <div className="grid gap-1.5 sm:grid-cols-2 max-h-[130px] overflow-y-auto pr-1">
            {fleet.allDevices.map((device) => {
              const active = fleet.selected.includes(device.id);
              return (
                <button
                  key={device.id}
                  type="button"
                  disabled={!device.usable || fleet.working}
                  onClick={() => fleet.toggleDevice(device)}
                  className={`flex items-center justify-between gap-2 border px-2.5 py-1.5 text-left transition disabled:opacity-45 ${
                    active
                      ? 'border-zinc-950 bg-zinc-950 text-white'
                      : 'border-zinc-200 bg-white text-zinc-800 hover:border-zinc-950'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Smartphone className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-white' : 'text-zinc-600'}`} />
                    <div className="min-w-0">
                      <p className="font-display text-xs font-bold truncate">{device.name}</p>
                      <p className={`font-mono text-[10px] truncate ${active ? 'text-zinc-300' : 'text-zinc-500'}`}>
                        {device.platform} · {device.state}
                      </p>
                    </div>
                  </div>
                  {device.usable && (
                    <span className={`h-2 w-2 shrink-0 ${active ? 'bg-emerald-400' : 'bg-zinc-300'}`} />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
