'use client';

import { Download, Smartphone } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AndroidReleasePlatform } from '@/lib/remote-access/android-release';

type InstallPrompt = Event & {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

export function InstallPanel({ androidRelease }: { androidRelease?: AndroidReleasePlatform }) {
  const [prompt, setPrompt] = useState<InstallPrompt>();
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    };
    const onInstall = () => { setInstalled(true); setPrompt(undefined); };
    const standalone = window.matchMedia('(display-mode: standalone)').matches ||
      !!(navigator as Navigator & { standalone?: boolean }).standalone;
    if (standalone) queueMicrotask(() => setInstalled(true));
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstall);
    if (window.isSecureContext && 'serviceWorker' in navigator) {
      void navigator.serviceWorker.register('/remote/receiver-sw.js', { scope: '/remote/' }).catch(() => undefined);
    }
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstall);
    };
  }, []);
  if (installed && !androidRelease) return null;

  return <>
    {androidRelease && <section className="remote-install">
      {androidRelease === 'limited'
        ? <p>Dành cho nhóm thử nghiệm Android 11 trở lên. Dùng lời mời từ kỹ thuật viên để đăng ký thiết bị trước khi cài Companion.</p>
        : <p>Dùng Companion trên Android 11 trở lên để cho kỹ thuật viên chạm, vuốt sau khi bạn xác nhận phiên.</p>}
      <a href="/api/android-download" className="remote-btn">
        <Download aria-hidden="true" size={16} />
        {androidRelease === 'play' ? 'Mở Companion trên Google Play'
          : androidRelease === 'limited' ? 'Tải Companion thử nghiệm' : 'Tải Companion cho Android'}
      </a>
    </section>}
    {!installed && <details className="remote-install">
    <summary><Smartphone aria-hidden="true" size={18} /> Cài lên màn hình chính</summary>
    {prompt && <button type="button" className="remote-btn" onClick={async () => {
      try {
        await prompt.prompt();
        if ((await prompt.userChoice).outcome === 'accepted') setInstalled(true);
      } catch { /* The manual installation steps remain available. */ }
      finally { setPrompt(undefined); }
    }}><Download aria-hidden="true" size={16} /> Cài ứng dụng</button>}
    <p>Dùng mã của kỹ thuật viên để ghép thiết bị và xác nhận từng phiên hỗ trợ.</p>
    <p><strong>Android:</strong> Mở trong Chrome, chọn menu ⋮ → Cài đặt ứng dụng hoặc Thêm vào màn hình chính.</p>
    <p><strong>iPhone:</strong> Mở trong Safari, chọn Chia sẻ → Thêm vào màn hình chính.</p>
    </details>}
  </>;
}
