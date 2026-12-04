'use client';

import React from 'react';
import {
  X,
  Home,
  ArrowLeft,
  ChevronUp,
  ChevronDown,
  LayoutGrid,
  Power,
  RefreshCw,
  Sun,
  Type,
  Smartphone,
  Volume2,
  VolumeX,
  MousePointerClick,
} from 'lucide-react';
import { Device } from '@/types/device';
import { DeviceScreen } from './DeviceScreen';
import { DeviceStatusBadge } from './DeviceStatusBadge';
import type { DeviceTask } from '@/lib/android/agent/runtime-schema';
import { RecoveryProgressView } from '../commands/AgentGoalPanel';

interface DeviceDetailModalProps {
  device: Device | null;
  isOpen: boolean;
  onClose: () => void;
  onSimulateAction?: (deviceId: string, actionName: string) => void;
  task?: DeviceTask;
}

export const DeviceDetailModal: React.FC<DeviceDetailModalProps> = ({
  device,
  isOpen,
  onClose,
  onSimulateAction,
  task,
}) => {
  const [inputText, setInputText] = React.useState('');
  const [feedbackMessage, setFeedbackMessage] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [remoteStarting, setRemoteStarting] = React.useState(false);
  const [busyControl, setBusyControl] = React.useState(false);
  const [screenshotTick, setScreenshotTick] = React.useState(0);

  const serial = device?.serial ?? '';
  const isLiveAndroid = Boolean(device?.isLive && device?.platform === 'android');

  const screenshotOverrideUrl = React.useMemo(() => {
    if (!isLiveAndroid || !serial || !screenshotTick) return undefined;
    return `/api/devices/${encodeURIComponent(serial)}/screenshot?t=${screenshotTick}`;
  }, [isLiveAndroid, serial, screenshotTick]);

  const refreshScreenNow = React.useCallback(() => {
    if (isLiveAndroid) setScreenshotTick(Date.now());
  }, [isLiveAndroid]);

  if (!isOpen || !device) return null;

  const isOffline = device.status === 'OFFLINE' || device.status === 'UNAUTHORIZED';

  const openRemote = async () => {
    setRemoteStarting(true);
    setFeedbackMessage(null);
    setErrorMessage(null);
    try {
      const response = await fetch(`/api/devices/${encodeURIComponent(device.serial)}/remote`, { method: 'POST' });
      const payload = await response.json();
      if (!response.ok || !payload.launched) throw new Error(payload.error || 'Không thể mở điều khiển scrcpy.');
      setFeedbackMessage(payload.message);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Không thể mở điều khiển scrcpy.');
    } finally {
      setRemoteStarting(false);
    }
  };

  const sendLiveControl = async (payload: Record<string, unknown>, label: string) => {
    if (!isLiveAndroid) {
      setFeedbackMessage(`Đã gửi lệnh mô phỏng: ${label}`);
      onSimulateAction?.(device.id, label);
      return;
    }

    setBusyControl(true);
    setErrorMessage(null);
    try {
      const response = await fetch(`/api/devices/${encodeURIComponent(device.serial)}/control`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || 'Không gửi được lệnh tới thiết bị.');
      setFeedbackMessage(`Đã thực thi riêng trên ${device.name}: ${label}`);
      setTimeout(() => refreshScreenNow(), 380);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Lỗi gửi lệnh điều khiển.');
    } finally {
      setBusyControl(false);
    }
  };

  const handleSendText = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed) return;
    void sendLiveControl({ action: 'text', text: trimmed, submit: true }, `Nhập chữ "${trimmed}"`);
    setInputText('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs">
      <div
        className="bg-white border-2 border-zinc-950 shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b-2 border-zinc-950 flex items-center justify-between bg-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-zinc-950 text-white flex items-center justify-center">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-extrabold uppercase tracking-tight text-zinc-950">
                  {device.name}
                </h3>
                <DeviceStatusBadge status={device.status} />
                <span className="border border-zinc-950 px-2 py-0.5 text-[10px] font-bold uppercase text-zinc-950">
                  Điều khiển đơn lẻ
                </span>
              </div>
              <p className="text-xs text-zinc-600 font-medium mt-0.5">
                Serial: <span className="font-mono text-zinc-950">{device.serial}</span> · IP:{' '}
                <span className="font-mono text-zinc-950">{device.ipAddress || 'Không có dữ liệu'}</span> · {device.osVersion}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Đóng chi tiết thiết bị"
            className="p-2 text-zinc-700 hover:text-white hover:bg-zinc-950 border border-zinc-300 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body: Left Interactive Mouse Phone Screen + Right Single-Device Controls */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Left: Phone Screen View Enlarged with Direct Mouse Tap & Swipe */}
          <div className="md:col-span-5 flex flex-col items-center justify-center">
            <div className="w-full max-w-[270px]">
              <DeviceScreen
                device={device}
                interactive={!isOffline}
                screenshotOverrideUrl={screenshotOverrideUrl}
                onDirectTap={(xPct, yPct) =>
                  void sendLiveControl(
                    { action: 'tap', xPct, yPct },
                    `Chạm chuột (${Math.round(xPct * 100)}%, ${Math.round(yPct * 100)}%)`,
                  )
                }
                onDirectSwipe={(x1Pct, y1Pct, x2Pct, y2Pct) =>
                  void sendLiveControl(
                    { action: 'swipe', x1Pct, y1Pct, x2Pct, y2Pct, durationMs: 280 },
                    'Vuốt bằng chuột',
                  )
                }
              />
            </div>

            <div className="mt-3 flex items-center gap-2 text-[11px] font-semibold text-zinc-700">
              <MousePointerClick className="w-3.5 h-3.5 text-zinc-950" />
              <span>Bấm để Chạm · Kéo chuột để Vuốt trực tiếp</span>
            </div>

            {isLiveAndroid && (
              <button
                type="button"
                onClick={refreshScreenNow}
                className="mt-2 inline-flex items-center gap-1.5 border border-zinc-950 bg-white px-3 py-1 text-[11px] font-bold uppercase text-zinc-950 hover:bg-zinc-950 hover:text-white transition"
              >
                <RefreshCw className="w-3 h-3" /> Làm mới màn hình ngay
              </button>
            )}
          </div>

          {/* Right: Single-Device Control Toolbar & Diagnostics */}
          <div className="md:col-span-7 flex flex-col gap-4">
            {task && (
              <div className="border border-zinc-950 bg-zinc-50 p-3 text-xs space-y-1.5 break-words" aria-label="Agent thiết bị">
                <strong>
                  {task.deviceId} · {task.status}
                </strong>
                <p>{task.request}</p>
                <p className="text-zinc-600">{task.latest?.reason}</p>
                <p>
                  {task.latest?.verifiedSubgoals ?? 0}/{task.latest?.totalSubgoals ?? 0} mục tiêu con
                </p>
                {task.latest?.recovery && <RecoveryProgressView recovery={task.latest.recovery} />}
              </div>
            )}

            {errorMessage && (
              <div className="px-3 py-2 bg-zinc-950 text-white text-xs font-semibold">
                Lỗi: {errorMessage}
              </div>
            )}

            {feedbackMessage && (
              <div className="px-3 py-2 bg-zinc-100 border border-zinc-950 text-xs font-semibold text-zinc-950">
                {feedbackMessage}
              </div>
            )}

            {/* Hardware & Gesture Controls — NOW ENABLED FOR REAL LIVE DEVICES */}
            <fieldset disabled={isOffline || busyControl} className="bg-zinc-50 p-4 border border-zinc-950 disabled:opacity-50">
              <h4 className="text-xs font-extrabold text-zinc-950 uppercase tracking-wider mb-3">
                Điều khiển phím cứng & thao tác đơn lẻ
              </h4>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => void sendLiveControl({ action: 'wake' }, 'Đánh thức màn hình (AOD)')}
                  className="flex flex-col items-center justify-center p-2.5 bg-zinc-950 text-white hover:bg-zinc-800 border border-zinc-950 text-xs font-bold transition"
                >
                  <Sun className="w-4 h-4 mb-1" />
                  <span>Đánh thức AOD</span>
                </button>
                <button
                  type="button"
                  onClick={() => void sendLiveControl({ action: 'key', keycode: 'BACK' }, 'Phím Back')}
                  className="flex flex-col items-center justify-center p-2.5 bg-white hover:bg-zinc-950 hover:text-white border border-zinc-950 text-zinc-950 text-xs font-bold transition"
                >
                  <ArrowLeft className="w-4 h-4 mb-1" />
                  <span>Quay lại</span>
                </button>
                <button
                  type="button"
                  onClick={() => void sendLiveControl({ action: 'key', keycode: 'HOME' }, 'Phím Home')}
                  className="flex flex-col items-center justify-center p-2.5 bg-white hover:bg-zinc-950 hover:text-white border border-zinc-950 text-zinc-950 text-xs font-bold transition"
                >
                  <Home className="w-4 h-4 mb-1" />
                  <span>Trang chủ</span>
                </button>
                <button
                  type="button"
                  onClick={() => void sendLiveControl({ action: 'key', keycode: 'APP_SWITCH' }, 'Đa nhiệm')}
                  className="flex flex-col items-center justify-center p-2 bg-white hover:bg-zinc-950 hover:text-white border border-zinc-400 text-zinc-900 text-xs font-semibold transition"
                >
                  <LayoutGrid className="w-4 h-4 mb-1" />
                  <span>Đa nhiệm</span>
                </button>
                <button
                  type="button"
                  onClick={() => void sendLiveControl({ action: 'key', keycode: 'VOLUME_UP' }, 'Tăng âm lượng')}
                  className="flex flex-col items-center justify-center p-2 bg-white hover:bg-zinc-950 hover:text-white border border-zinc-400 text-zinc-900 text-xs font-semibold transition"
                >
                  <Volume2 className="w-4 h-4 mb-1" />
                  <span>Vol +</span>
                </button>
                <button
                  type="button"
                  onClick={() => void sendLiveControl({ action: 'key', keycode: 'VOLUME_DOWN' }, 'Giảm âm lượng')}
                  className="flex flex-col items-center justify-center p-2 bg-white hover:bg-zinc-950 hover:text-white border border-zinc-400 text-zinc-900 text-xs font-semibold transition"
                >
                  <VolumeX className="w-4 h-4 mb-1" />
                  <span>Vol −</span>
                </button>
              </div>

              {/* Quick Swipes + Power */}
              <div className="grid grid-cols-3 gap-2 mt-2.5">
                <button
                  type="button"
                  onClick={() => void sendLiveControl({ action: 'swipe', direction: 'up' }, 'Vuốt lên')}
                  className="flex items-center justify-center gap-1.5 py-2 px-2 bg-white hover:bg-zinc-950 hover:text-white border border-zinc-950 text-zinc-950 text-xs font-bold transition"
                >
                  <ChevronUp className="w-4 h-4" />
                  <span>Vuốt lên</span>
                </button>
                <button
                  type="button"
                  onClick={() => void sendLiveControl({ action: 'swipe', direction: 'down' }, 'Vuốt xuống')}
                  className="flex items-center justify-center gap-1.5 py-2 px-2 bg-white hover:bg-zinc-950 hover:text-white border border-zinc-950 text-zinc-950 text-xs font-bold transition"
                >
                  <ChevronDown className="w-4 h-4" />
                  <span>Vuốt xuống</span>
                </button>
                <button
                  type="button"
                  onClick={() => void sendLiveControl({ action: 'key', keycode: 'POWER' }, 'Phím Nguồn')}
                  className="flex items-center justify-center gap-1.5 py-2 px-2 bg-white hover:bg-zinc-950 hover:text-white border border-zinc-400 text-zinc-900 text-xs font-semibold transition"
                >
                  <Power className="w-4 h-4" />
                  <span>Nguồn</span>
                </button>
              </div>
            </fieldset>

            {/* Remote Text Input — NOW ENABLED FOR REAL LIVE DEVICES */}
            <fieldset disabled={isOffline || busyControl} className="bg-zinc-50 p-4 border border-zinc-950 disabled:opacity-50">
              <h4 className="text-xs font-extrabold text-zinc-950 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Type className="w-4 h-4 text-zinc-950" />
                <span>Nhập văn bản trực tiếp vào máy này</span>
              </h4>
              <form onSubmit={handleSendText} className="flex gap-2">
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Chạm chuột vào ô nhập trên ảnh rồi gõ chữ ở đây..."
                  className="flex-1 px-3 py-2 text-xs bg-white border border-zinc-950 text-zinc-950 placeholder-zinc-400 focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-bold uppercase transition shrink-0"
                >
                  Gửi + Enter
                </button>
              </form>
            </fieldset>

            {/* Optional Scrcpy Window */}
            {isLiveAndroid && (
              <div className="border border-zinc-300 bg-white p-3 text-xs flex flex-wrap items-center justify-between gap-2">
                <span className="text-zinc-600">Cần mượt 60FPS? Có thể mở thêm cửa sổ scrcpy trên PC:</span>
                <button
                  type="button"
                  onClick={() => void openRemote()}
                  disabled={remoteStarting || device.status !== 'READY' || Boolean(task && !task.finishedAt)}
                  className="border border-zinc-950 bg-white px-3 py-1.5 text-xs font-bold uppercase text-zinc-950 hover:bg-zinc-950 hover:text-white disabled:opacity-45 transition"
                >
                  {remoteStarting ? 'Đang mở…' : 'Mở cửa sổ scrcpy'}
                </button>
              </div>
            )}

            {/* Device Diagnostic Details */}
            <div className="border border-zinc-300 p-3.5 bg-white space-y-1.5">
              <h4 className="text-[11px] font-extrabold text-zinc-700 uppercase tracking-wider">
                Thông số thiết bị
              </h4>
              <div className="grid grid-cols-2 gap-y-1.5 text-xs text-zinc-600">
                <div>
                  Pin: <strong className="text-zinc-950">{device.batteryLevel === undefined ? '—' : `${device.batteryLevel}%`}</strong>
                </div>
                <div>
                  Kết nối: <strong className="text-zinc-950">{device.connectionType}</strong>
                </div>
                <div>
                  Độ phân giải: <strong className="text-zinc-950">{device.resolution || '—'}</strong>
                </div>
                <div>
                  Hệ điều hành: <strong className="text-zinc-950">{device.osVersion}</strong>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 border-t-2 border-zinc-950 bg-zinc-50 flex items-center justify-between">
          <div className="text-xs font-mono text-zinc-600">
            {device.serial} · Chỉ tác động lên duy nhất thiết bị này
          </div>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-bold uppercase transition"
          >
            Đóng cửa sổ
          </button>
        </div>
      </div>
    </div>
  );
};
