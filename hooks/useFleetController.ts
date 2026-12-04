'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Device, ExecutionReport, VoiceIntent } from '@/lib/voice-controller/types';

export type FleetDevice = Device & { usable: boolean };
export type FleetInventory = { devices: FleetDevice[]; warnings: string[]; aiReady: boolean; aiModel: string };
export type FleetPlan = {
  reference: string;
  expiresAt: number;
  parser: 'llm' | 'rules';
  intent: VoiceIntent;
  devices: { id: string; name: string; platform: 'ANDROID' | 'IOS' }[];
};
export type FleetResult = {
  report: ExecutionReport;
  devices: { id: string; serial: string; platform: 'ANDROID' | 'IOS'; name: string }[];
};

export interface FleetChatTurn {
  id: string;
  prompt: string;
  createdAt: number;
  plan?: FleetPlan;
  result?: FleetResult;
  clarification?: string;
  error?: string;
  status?: string;
  totalMs?: number;
  deviceCount?: number;
}

export interface WorkspaceSessionSummary {
  id: string;
  title: string;
  updatedAt: number;
}

export interface SavedDeviceRecord {
  id: string;
  serial: string;
  name: string;
  platform: 'ANDROID' | 'IOS';
  lastSeenAt: string;
}

export interface AppMemoryItem {
  id: string;
  packageName: string;
  appLabel: string;
  tips: string;
  successCount: number;
  updatedAt: string;
}

async function workspaceRequest(body?: unknown, query = '') {
  const res = await fetch(
    `/api/workspace${query}`,
    body
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : { cache: 'no-store' },
  );
  const value = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(value.error ?? 'Không thể đồng bộ database.');
  return value;
}

async function fleetRequest(body?: unknown) {
  const response = await fetch(
    '/api/fleet',
    body
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : { cache: 'no-store' },
  );
  const value = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(value.error ?? 'Không thể kết nối bộ điều phối.');
  return value;
}

async function streamExecute(
  reference: string,
  confirmed: boolean,
  onStatus: (msg: string) => void,
  onStep: (msg: string) => void,
): Promise<FleetResult> {
  const response = await fetch('/api/fleet/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reference, confirmed }),
  });
  if (!response.ok || !response.body) {
    const errJson = await response.json().catch(() => ({}));
    throw new Error(errJson.error ?? 'Không thể mở luồng thực thi.');
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finalResult: FleetResult | undefined;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split('\n\n');
    buffer = parts.pop() ?? '';
    for (const chunk of parts) {
      let event = 'message';
      let dataStr = '';
      for (const line of chunk.split('\n')) {
        if (line.startsWith('event:')) event = line.slice(6).trim();
        else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
      }
      if (!dataStr) continue;
      const parsed = JSON.parse(dataStr);
      if (event === 'status' && parsed.message) onStatus(String(parsed.message));
      else if (event === 'step' && parsed.message) onStep(String(parsed.message));
      else if (event === 'error') throw new Error(parsed.error ?? 'Lỗi thực thi.');
      else if (event === 'done') finalResult = { report: parsed.report, devices: parsed.devices };
    }
  }
  if (!finalResult) throw new Error('Luồng thực thi kết thúc sớm.');
  return finalResult;
}

export function useFleetController() {
  const [inventory, setInventory] = useState<FleetInventory>();
  const [selected, setSelected] = useState<string[]>([]);
  const [prompt, setPrompt] = useState('');
  const [turns, setTurns] = useState<FleetChatTurn[]>([]);
  const [sessions, setSessions] = useState<WorkspaceSessionSummary[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [recentHistory, setRecentHistory] = useState<FleetChatTurn[]>([]);
  const [savedDevices, setSavedDevices] = useState<SavedDeviceRecord[]>([]);
  const [appMemories, setAppMemories] = useState<AppMemoryItem[]>([]);
  const [dbEngine, setDbEngine] = useState<'postgres' | 'pglite'>('pglite');
  const [activePlan, setActivePlan] = useState<FleetPlan>();
  const [autoRun, setAutoRun] = useState(true);
  const [screenTick, setScreenTick] = useState(0);
  const [error, setError] = useState('');
  const [phase, setPhase] = useState<'planning' | 'executing'>();
  const [liveStatus, setLiveStatus] = useState('');
  const [liveSteps, setLiveSteps] = useState<string[]>([]);
  const [scanning, setScanning] = useState(false);
  const [clock, setClock] = useState(0);
  const [surgeKey, setSurgeKey] = useState(0);
  const [surgeLabel, setSurgeLabel] = useState('');
  const prevConnectedCount = useRef(0);
  const activeSessionRef = useRef<string | null>(null);
  // Keep the latest session for async callbacks without writing a ref during render.
  useEffect(() => { activeSessionRef.current = activeSessionId; }, [activeSessionId]);

  const working = phase !== undefined;

  const loadWorkspace = useCallback(async (sessionId?: string) => {
    try {
      const q = sessionId ? `?sessionId=${encodeURIComponent(sessionId)}` : '';
      const data = await workspaceRequest(undefined, q);
      if (data.dbEngine) setDbEngine(data.dbEngine);
      if (Array.isArray(data.sessions)) setSessions(data.sessions);
      setActiveSessionId(data.activeSessionId ?? null);
      if (Array.isArray(data.turns)) setTurns(data.turns);
      if (Array.isArray(data.recentHistory)) setRecentHistory(data.recentHistory);
      if (Array.isArray(data.savedDevices)) setSavedDevices(data.savedDevices);
      if (Array.isArray(data.appMemories)) setAppMemories(data.appMemories);
    } catch {
      // Non-fatal if DB is warming up
    }
  }, []);

  const persistTurn = useCallback(
    async (payload: {
      turnId: string;
      prompt: string;
      status: 'PLANNED' | 'SUCCESS' | 'FAILED' | 'CLARIFICATION' | 'ERROR';
      plan?: FleetPlan;
      result?: FleetResult;
      clarification?: string;
      error?: string;
      totalMs?: number;
      deviceCount?: number;
    }) => {
      try {
        const res = await workspaceRequest({
          type: 'SAVE_TURN',
          sessionId: activeSessionRef.current ?? undefined,
          ...payload,
        });
        if (res.sessionId && res.sessionId !== activeSessionRef.current) {
          setActiveSessionId(res.sessionId);
          activeSessionRef.current = res.sessionId;
        }
        const refreshed = await workspaceRequest(
          undefined,
          res.sessionId ? `?sessionId=${encodeURIComponent(res.sessionId)}` : '',
        );
        if (Array.isArray(refreshed.sessions)) setSessions(refreshed.sessions);
        if (Array.isArray(refreshed.recentHistory)) setRecentHistory(refreshed.recentHistory);
        if (Array.isArray(refreshed.appMemories)) setAppMemories(refreshed.appMemories);
      } catch {
        // Keep UI responsive even if persistence fails
      }
    },
    [],
  );

  const triggerLightning = useCallback((label: string) => {
    setSurgeLabel(label);
    setSurgeKey((k) => k + 1);
  }, []);

  const scan = useCallback(
    async (manual = false) => {
      setScanning(true);
      setError('');
      try {
        const data = (await fleetRequest()) as FleetInventory & { success: boolean };
        const usableCount = data.devices.filter((d) => d.usable).length;
        setInventory(data);
        setSelected((current) => {
          const ready = data.devices.filter((d) => d.usable).map((d) => d.id);
          if (!current.length) return ready;
          return current.filter((id) => ready.includes(id));
        });
        if (usableCount > prevConnectedCount.current) {
          triggerLightning(`KẾT NỐI ${usableCount} THIẾT BỊ`);
        } else if (manual) {
          triggerLightning(usableCount > 0 ? `ĐỒNG BỘ ${usableCount} MÁY` : 'QUÉT TÍN HIỆU KẾT NỐI');
        }
        prevConnectedCount.current = usableCount;
        if (data.devices.length > 0) {
          void workspaceRequest({
            type: 'SYNC_DEVICES',
            devices: data.devices.map((d) => ({ serial: d.serial, name: d.name, platform: d.platform })),
          }).catch(() => undefined);
        }
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Quét thiết bị thất bại.');
      } finally {
        setScanning(false);
      }
    },
    [triggerLightning],
  );

  useEffect(() => {
    queueMicrotask(() => {
      void scan(false);
      void loadWorkspace();
    });
  }, [scan, loadWorkspace]);

  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const allDevices = inventory?.devices ?? [];
  const usableDevices = allDevices.filter((d) => d.usable);
  const selectedDevices = allDevices.filter((d) => selected.includes(d.id) && d.usable);

  const toggleDevice = useCallback(
    (device: FleetDevice) => {
      setActivePlan(undefined);
      setSelected((cur) => {
        const exists = cur.includes(device.id);
        if (!exists) triggerLightning(`KHOÁ MỤC TIÊU: ${device.name}`);
        return exists ? cur.filter((id) => id !== device.id) : [...cur, device.id];
      });
    },
    [triggerLightning],
  );

  const toggleSelectAll = useCallback(() => {
    setActivePlan(undefined);
    setSelected((cur) => {
      const ready = usableDevices.map((d) => d.id);
      return cur.length === ready.length ? [] : ready;
    });
  }, [usableDevices]);

  const submitPlan = useCallback(
    async (text: string) => {
      const clean = text.trim();
      if (!clean || working || !inventory?.aiReady || selectedDevices.length === 0) return;
      const conversationHistory = turns.slice(-8).map((t) => ({
        user: t.prompt.slice(0, 380),
        assistant: (
          t.clarification ||
          t.plan?.intent.assistant_reply ||
          t.plan?.intent.intent_summary ||
          t.error ||
          ''
        ).slice(0, 380),
      }));
      const turnId = crypto.randomUUID();
      setPrompt('');
      setPhase('planning');
      setError('');
      setActivePlan(undefined);
      setTurns((old) => [...old, { id: turnId, prompt: clean, createdAt: Date.now() }]);
      try {
        const data = (await fleetRequest({
          type: 'PLAN',
          prompt: clean.slice(0, 1550),
          selectedDeviceIds: selected,
          history: conversationHistory,
        })) as FleetPlan & { success: boolean };
        setActivePlan(data);
        setTurns((old) => old.map((t) => (t.id === turnId ? { ...t, plan: data } : t)));
        triggerLightning(`AI LẬP KẾ HOẠCH (${data.devices.length} MÁY)`);
        void persistTurn({
          turnId,
          prompt: clean,
          status: 'PLANNED',
          plan: data,
          deviceCount: data.devices.length,
        });

        if (autoRun && !data.intent.need_confirmation) {
          setPhase('executing');
          setLiveStatus('Đang kết nối thiết bị...');
          setLiveSteps([]);
          triggerLightning(`TỰ ĐỘNG CHẠY (${data.devices.length} MÁY)`);
          const execData = await streamExecute(
            data.reference,
            false,
            (msg) => setLiveStatus(msg),
            (line) => {
              setLiveSteps((old) => [...old, line]);
              setScreenTick((n) => n + 1);
            },
          );
          setActivePlan(undefined);
          setTurns((old) => old.map((t) => (t.id === turnId ? { ...t, result: execData } : t)));
          const allOk =
            execData.report.results.length > 0 && execData.report.results.every((r) => r.status === 'SUCCESS');
          void persistTurn({
            turnId,
            prompt: clean,
            status: allOk ? 'SUCCESS' : 'FAILED',
            plan: data,
            result: execData,
            totalMs: execData.report.total_ms,
            deviceCount: execData.devices.length,
          });
          setScreenTick((n) => n + 1);
          void scan(false);
        }
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : 'AI không lập được kế hoạch.';
        const isSystemError = /HTTP \d{3}|GEMINI_API_KEY|offline|chưa sẵn sàng|kết nối|timeout|quá lớn|JSON/i.test(message);
        const isChatReply = !isSystemError;
        setError(isSystemError ? message : '');
        setTurns((old) =>
          old.map((t) =>
            t.id === turnId ? (isChatReply ? { ...t, clarification: message } : { ...t, error: message }) : t,
          ),
        );
        void persistTurn({
          turnId,
          prompt: clean,
          status: isChatReply ? 'CLARIFICATION' : 'ERROR',
          clarification: isChatReply ? message : undefined,
          error: isChatReply ? undefined : message,
        });
      } finally {
        setPhase(undefined);
        setLiveStatus('');
        setLiveSteps([]);
      }
    },
    [autoRun, inventory?.aiReady, persistTurn, scan, selected, selectedDevices.length, triggerLightning, turns, working],
  );

  const executePlan = useCallback(
    async (planToRun: FleetPlan, turnId?: string) => {
      if (!planToRun || planToRun.expiresAt <= Date.now()) {
        setActivePlan(undefined);
        setError('Kế hoạch đã hết hạn. Gửi lại lệnh để phân tích.');
        return;
      }
      setPhase('executing');
      setLiveStatus('Đang gửi lệnh tới thiết bị...');
      setLiveSteps([]);
      setError('');
      triggerLightning(`PHÓNG LỆNH TỚI ${planToRun.devices.length} MÁY`);
      try {
        const data = await streamExecute(
          planToRun.reference,
          planToRun.intent.need_confirmation,
          (msg) => setLiveStatus(msg),
          (line) => {
            setLiveSteps((old) => [...old, line]);
            setScreenTick((n) => n + 1);
          },
        );
        setActivePlan(undefined);
        if (turnId) {
          setTurns((old) => old.map((t) => (t.id === turnId ? { ...t, result: data } : t)));
          const matchedTurn = turns.find((t) => t.id === turnId);
          const allOk = data.report.results.length > 0 && data.report.results.every((r) => r.status === 'SUCCESS');
          void persistTurn({
            turnId,
            prompt: matchedTurn?.prompt ?? planToRun.intent.intent_summary,
            status: allOk ? 'SUCCESS' : 'FAILED',
            plan: planToRun,
            result: data,
            totalMs: data.report.total_ms,
            deviceCount: data.devices.length,
          });
        }
        setScreenTick((n) => n + 1);
        await scan(false);
      } catch (cause) {
        await scan(false);
        const message = cause instanceof Error ? cause.message : 'Không thể chạy nhóm.';
        setError(message);
        if (turnId) {
          setTurns((old) => old.map((t) => (t.id === turnId ? { ...t, error: message } : t)));
        }
      } finally {
        setPhase(undefined);
        setLiveStatus('');
        setLiveSteps([]);
      }
    },
    [persistTurn, scan, triggerLightning, turns],
  );

  const stopAll = useCallback(async () => {
    try {
      await fleetRequest({ type: 'STOP' });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không gửi được lệnh dừng.');
    }
  }, []);

  const resetChat = useCallback(async () => {
    setTurns([]);
    setActivePlan(undefined);
    setError('');
    try {
      const res = await workspaceRequest({ type: 'CREATE_SESSION', title: 'Phiên điều phối mới' });
      if (res.session) {
        setActiveSessionId(res.session.id);
        setSessions((old) => [res.session, ...old]);
      }
    } catch {
      setActiveSessionId(null);
    }
  }, []);

  const selectSession = useCallback(
    async (sessionId: string) => {
      setActivePlan(undefined);
      setError('');
      await loadWorkspace(sessionId);
    },
    [loadWorkspace],
  );

  const deleteSession = useCallback(
    async (sessionId: string) => {
      try {
        await workspaceRequest({ type: 'DELETE_SESSION', sessionId });
        setSessions((old) => old.filter((s) => s.id !== sessionId));
        if (activeSessionRef.current === sessionId) {
          setTurns([]);
          setActiveSessionId(null);
        }
        await loadWorkspace();
      } catch {
        // ignore
      }
    },
    [loadWorkspace],
  );

  const removeAppMemory = useCallback(async (packageName: string) => {
    try {
      await workspaceRequest({ type: 'DELETE_APP_MEMORY', packageName });
      setAppMemories((old) => old.filter((m) => m.packageName !== packageName));
    } catch {
      // ignore
    }
  }, []);

  const roomNodes = useMemo(
    () =>
      allDevices.map((d) => ({
        id: d.id,
        name: d.name,
        platform: d.platform,
        usable: d.usable,
        selected: selected.includes(d.id),
      })),
    [allDevices, selected],
  );

  return {
    inventory,
    allDevices,
    usableDevices,
    selectedDevices,
    selected,
    prompt,
    setPrompt,
    turns,
    sessions,
    activeSessionId,
    recentHistory,
    savedDevices,
    appMemories,
    dbEngine,
    activePlan,
    setActivePlan,
    autoRun,
    setAutoRun,
    screenTick,
    bumpScreenTick: () => setScreenTick((n) => n + 1),
    error,
    phase,
    liveStatus,
    liveSteps,
    working,
    scanning,
    clock,
    surgeKey,
    surgeLabel,
    roomNodes,
    scan,
    triggerLightning,
    toggleDevice,
    toggleSelectAll,
    submitPlan,
    executePlan,
    stopAll,
    resetChat,
    selectSession,
    deleteSession,
    removeAppMemory,
    reloadWorkspace: loadWorkspace,
  };
}

export type FleetControllerState = ReturnType<typeof useFleetController>;
