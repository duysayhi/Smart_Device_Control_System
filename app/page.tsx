'use client';

import React from 'react';
import Link from 'next/link';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { DeviceGrid } from '@/components/devices/DeviceGrid';
import { useDashboardDemo } from '@/hooks/useDashboardDemo';
import { useAgentRuntimes } from '@/hooks/useAgentRuntimes';
import { useDevicePreviews } from '@/hooks/useDevicePreviews';
import { latestDeviceTasks } from '@/lib/android/agent/runtime-schema';
import { WirelessConnection } from '@/components/devices/WirelessConnection';
import { ConnectionManager } from '@/components/devices/ConnectionManager';
import { TeachWorkspace } from '@/components/skills/TeachWorkspace';
import { Fleet3DStagePane, FleetChatPane } from '@/components/commands/FleetAIController';
import { useFleetController } from '@/hooks/useFleetController';
import { WorkflowCommandPicker } from '@/components/commands/WorkflowCommandPicker';
import { IphoneConnection } from '@/components/devices/IphoneConnection';
import { useAppAuth } from '@/hooks/useAppAuth';
import { AccountSettingsPanel } from '@/components/account/AccountSettingsPanel';
import { LlmProviderPanel } from '@/components/account/LlmProviderPanel';
import { WorkspaceHistoryPanel } from '@/components/history/WorkspaceHistoryPanel';
import { LocalBridgeControlPanel } from '@/components/remote-access/LocalBridgeControlPanel';
import { desktopAccountPath, desktopServerSnapshot, isLocalDesktopWindow, subscribeDesktopWindow } from '@/lib/desktop-navigation';
import './remote/remote.css';

function openDesktopDemo(tab: string) {
  if (tab !== 'demo' || !isLocalDesktopWindow()) return false;
  window.location.assign('/fleet-demo.html?embedded=1&usb=1');
  return true;
}

function ControlDashboard({ auth, onLogout, onOpenTeach }: { auth: ReturnType<typeof useAppAuth>; onLogout: () => void; onOpenTeach: () => void }) {
  const [activeTab, setActiveTab] = React.useState('fleet');
  const [stageOpen, setStageOpen] = React.useState(true);
  const [stageTab, setStageTab] = React.useState('3d');
  const [remoteSection, setRemoteSection] = React.useState<'devices' | 'usb'>('devices');
  const desktopAgent = React.useSyncExternalStore(subscribeDesktopWindow, isLocalDesktopWindow, desktopServerSnapshot);

  const fleet = useFleetController();

  React.useEffect(() => {
    const tab = new URLSearchParams(window.location.search).get('tab');
    if (tab === 'remote' || tab === 'demo') {
      if (openDesktopDemo(tab)) return;
      setActiveTab(tab);
      setStageOpen(false);
    }
  }, []);

  React.useEffect(() => {
    if (!auth.loading) {
      fleet.setAutoRun(auth.settings.autoRun);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.loading, auth.settings.autoRun]);

  const {
    devices,
    selectedDeviceIds,
    handleSelectToggle,
    handleSelectAll,
    handleClearSelection,
    androidDevices,
    selectedAndroidSerial,
    handleAndroidDeviceChange,
    refreshAndroidDevices,
    planStatus,
    isExecuting,
    searchQuery,
    handleSimulateDeviceAction,
  } = useDashboardDemo();

  const runtime = useAgentRuntimes();
  const [detailSerial, setDetailSerial] = React.useState<string>();

  const handleDeviceConnected = async () => {
    await refreshAndroidDevices();
    await fleet.scan(true);
  };

  const focusDevice = (serial: string) => {
    handleAndroidDeviceChange(serial);
  };

  const deviceTasks = latestDeviceTasks(runtime.tasks);
  const runtimeDevices = devices.map((device) => {
    const task = deviceTasks.get(device.serial);
    return {
      ...device,
      status:
        task?.connectionState && task.connectionState !== 'device'
          ? ('OFFLINE' as const)
          : task && !task.finishedAt
            ? ('EXECUTING' as const)
            : device.status,
    };
  });
  const liveDevices = useDevicePreviews(runtimeDevices, selectedDeviceIds, detailSerial);
  const working = isExecuting || planStatus === 'ANALYZING' || runtime.tasks.some((task) => !task.finishedAt);

  const renderRemoteSupport = () => (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-900/[0.08] bg-white p-4 shadow-sm">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Hỗ trợ khách hàng từ xa (Tích hợp trong App)</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Tạo mã ghép, xem màn hình khách từ xa hoặc kết nối thiết bị USB.
          </p>
        </div>
        <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 p-1 text-xs">
          <button
            type="button"
            onClick={() => setRemoteSection('devices')}
            className={`px-3 py-1.5 rounded-lg font-medium transition ${
              remoteSection === 'devices' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Thiết bị &amp; Mã ghép
          </button>
          <button
            type="button"
            onClick={() => setRemoteSection('usb')}
            className={`px-3 py-1.5 rounded-lg font-medium transition ${
              remoteSection === 'usb' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Điều khiển USB Bridge
          </button>
        </div>
      </div>

      {remoteSection === 'usb' ? <LocalBridgeControlPanel /> : (
        <section className="pc-studio-card rounded-2xl space-y-3 p-5" aria-labelledby="desktop-support-title">
          <h4 id="desktop-support-title" className="text-sm font-semibold text-slate-900">Phiên hỗ trợ khách hàng</h4>
          <p className="text-sm text-slate-600">
            Đăng nhập tài khoản hỗ trợ trong cửa sổ Phone Commander để tạo mã ghép cho app khách.
          </p>
          <a
            href={desktopAgent ? '/_desktop/remote-support' : 'https://phone-commander-uat.vercel.app/remote'}
            target={desktopAgent ? '_blank' : undefined}
            rel="noopener noreferrer"
            className="pc-studio-btn-primary inline-flex rounded-xl px-4 py-2 text-sm"
          >
            Mở Hỗ trợ từ xa
          </a>
        </section>
      )}
    </div>
  );

  const renderDevices = () => (
    <div className="space-y-4">
      <section className="rounded-2xl border border-slate-900/[0.08] bg-white p-4 shadow-sm space-y-3">
        <h3 className="text-sm font-bold text-slate-900">Android &amp; iPhone</h3>
        <ConnectionManager
          devices={androidDevices}
          selectedSerial={selectedAndroidSerial}
          onSelect={focusDevice}
          onRefresh={handleDeviceConnected}
        />
        <IphoneConnection receiverHref={desktopAgent ? '/_desktop/remote-customer' : undefined} />
      </section>

      <DeviceGrid
        devices={liveDevices}
        runtime={runtime}
        onDetailChange={setDetailSerial}
        selectedDeviceIds={selectedDeviceIds}
        onSelectToggle={handleSelectToggle}
        onSelectAll={handleSelectAll}
        onClearSelection={handleClearSelection}
        onSimulateDeviceAction={handleSimulateDeviceAction}
        searchFilter={searchQuery}
      />
    </div>
  );

  const renderHistory = () => (
    <div className="space-y-4">
      <WorkspaceHistoryPanel
        history={fleet.recentHistory}
        appMemories={fleet.appMemories}
        dbEngine={fleet.dbEngine}
        working={fleet.working}
        onRerun={(promptText) => {
          setActiveTab('fleet');
          void fleet.submitPlan(promptText);
        }}
        onDeleteMemory={(pkg) => {
          void fleet.removeAppMemory(pkg);
        }}
      />

      <section className="rounded-2xl border border-slate-900/[0.08] bg-white p-4 shadow-sm">
        <WorkflowCommandPicker
          disabled={fleet.working}
          onApply={(source) => {
            setActiveTab('fleet');
            fleet.setPrompt(source);
          }}
        />
      </section>
    </div>
  );

  const renderSettings = () => (
    <div className="space-y-4">
      <LlmProviderPanel onChanged={() => void fleet.scan(true)} />
      <AccountSettingsPanel
        auth={auth}
        onSettingsChanged={(autoRunVal) => fleet.setAutoRun(autoRunVal)}
      />
      <section className="pc-studio-card rounded-2xl p-4 space-y-3">
        <h3 className="text-sm font-bold">Tài khoản hỗ trợ và gói sử dụng</h3>
        <div className="flex flex-wrap gap-2 text-xs">
          <Link className="pc-studio-btn-secondary rounded-xl px-3 py-2" href={desktopAgent ? desktopAccountPath : '/quan-tri#nguoi-dung'}>
            {desktopAgent ? 'Quản trị tài khoản Agent' : 'Quản lý tài khoản'}</Link>
          <Link className="pc-studio-btn-secondary rounded-xl px-3 py-2" href="/bang-gia">Bảng giá</Link>
        </div>
      </section>
      <div className="rounded-2xl border border-slate-900/[0.08] bg-white flex items-center justify-between gap-3 p-4 shadow-sm">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Chế độ dạy thao tác (Teach Mode)</h3>
          <p className="text-xs text-slate-500 mt-0.5">Ghi lại chuỗi thao tác mẫu để AI học và chạy lại tự động.</p>
        </div>
        <button
          type="button"
          disabled={working}
          onClick={onOpenTeach}
          className="pc-studio-btn-primary px-4 py-2 rounded-xl text-xs disabled:opacity-45"
        >
          Mở Teach Mode →
        </button>
      </div>
      <div className="settings-grid">
        <WirelessConnection onConnected={handleDeviceConnected} />
        <IphoneConnection receiverHref={desktopAgent ? '/_desktop/remote-customer' : undefined} />
      </div>
    </div>
  );

  const renderStage = (tab: string) => {
    if (tab === '3d') return <Fleet3DStagePane fleet={fleet} />;
    if (tab === 'remote') return renderRemoteSupport();
    if (tab === 'devices') return renderDevices();
    if (tab === 'history') return renderHistory();
    return renderSettings();
  };

  const handleSidebarNav = (tab: string) => {
    if (tab === 'fleet') {
      setActiveTab('fleet');
      setStageTab('3d');
      setStageOpen(true);
      return;
    }
    if (tab === 'remote' || tab === 'demo') {
      if (openDesktopDemo(tab)) return;
      setActiveTab(tab);
      setStageOpen(false);
      return;
    }
    if (typeof window !== 'undefined' && window.innerWidth >= 768 && stageOpen && activeTab === 'fleet') {
      setStageTab(tab);
      return;
    }
    setActiveTab(tab);
  };

  return (
    <DashboardLayout
      activeTab={stageOpen && activeTab === 'fleet' && stageTab !== '3d' ? stageTab : activeTab}
      onTabChange={handleSidebarNav}
      stageOpen={stageOpen}
      onToggleStage={activeTab === 'demo' ? undefined : () => setStageOpen((v) => !v)}
      stageTab={stageTab}
      onStageTabChange={setStageTab}
      stagePane={stageOpen ? renderStage(stageTab) : undefined}
      user={auth.user}
      dbEngine={auth.dbEngine}
      customerAppHref={desktopAgent ? '/_desktop/remote-customer' : undefined}
      onLogout={onLogout}
      sessions={fleet.sessions}
      activeSessionId={fleet.activeSessionId}
      onNewSession={() => {
        setActiveTab('fleet');
        void fleet.resetChat();
      }}
      onSelectSession={(id) => {
        void fleet.selectSession(id);
      }}
      onDeleteSession={(id) => {
        void fleet.deleteSession(id);
      }}
    >
      {activeTab === 'fleet' && <FleetChatPane fleet={fleet} />}
      {activeTab === 'remote' && renderRemoteSupport()}
      {activeTab === 'devices' && renderDevices()}
      {activeTab === 'history' && renderHistory()}
      {activeTab === 'settings' && renderSettings()}
      {activeTab === 'demo' && (
        <iframe
          title="Demo 100 máy Android và iPhone mô phỏng"
          src="/fleet-demo.html?embedded=1"
          sandbox="allow-scripts"
          className="block h-full w-full border-0"
        />
      )}
    </DashboardLayout>
  );
}

export default function DashboardPage() {
  const auth = useAppAuth();
  const desktop = React.useSyncExternalStore(subscribeDesktopWindow, isLocalDesktopWindow, desktopServerSnapshot);
  const [teach, setTeach] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);
  const [logoutError, setLogoutError] = React.useState('');

  async function logout() {
    if (signingOut) return;
    setSigningOut(true);
    setLogoutError('');
    try {
      if (!desktop) {
        const response = await fetch('/api/remote-access', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'logout' }),
        });
        if (!response.ok && response.status !== 503) throw new Error('Chưa đăng xuất được khỏi tài khoản hỗ trợ.');
      }
      await auth.logout();
      window.location.replace('/login');
    } catch (cause) {
      setLogoutError(cause instanceof Error ? cause.message : 'Chưa đăng xuất được. Hãy thử lại.');
    } finally {
      setSigningOut(false);
    }
  }

  if ((desktop || auth.requireSignIn) && (auth.loading || !auth.authenticated)) {
    return <main className="pc-studio-shell min-h-dvh grid place-items-center p-6">
      <section className="pc-studio-card rounded-3xl p-8 max-w-lg space-y-4">
        <h1 className="text-2xl font-bold">Phone Commander Agent</h1>
        {auth.loading ? <p role="status">Đang kiểm tra phiên…</p> : auth.error ? <>
          <p role="alert">{auth.error}</p>
          <button className="pc-studio-btn-secondary rounded-xl px-4 py-2" onClick={() => void auth.refresh()}>Thử lại</button>
        </> : <>
          <p>Đăng nhập để mở bộ điều khiển và lịch sử của bạn.</p>
          <Link href="/login" className="pc-studio-btn-primary inline-flex rounded-xl px-4 py-2">Đăng nhập</Link>
        </>}
      </section>
    </main>;
  }

  if (!teach) return <>
    {logoutError && <p role="alert" className="fixed bottom-4 right-4 z-50 rounded-xl bg-rose-50 px-4 py-3 text-rose-900">{logoutError}</p>}
    <ControlDashboard auth={auth} onLogout={() => void logout()} onOpenTeach={() => setTeach(true)} />
  </>;

  return (
    <DashboardLayout
      activeTab="settings"
      stageOpen={false}
      onTabChange={() => {
        if (!busy) setTeach(false);
      }}
    >
      <div className="mx-auto max-w-5xl space-y-4">
        <button
          type="button"
          disabled={busy}
          onClick={() => setTeach(false)}
          className="pc-studio-btn-secondary px-4 py-2 rounded-xl text-xs disabled:opacity-45"
        >
          ← Quay lại Workspace
        </button>
        <TeachWorkspace onBusy={setBusy} />
      </div>
    </DashboardLayout>
  );
}
