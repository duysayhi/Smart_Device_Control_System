'use client';

import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';

type InstallPrompt = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

/**
 * "Cài app" for the operator app. Chrome/Edge offer a real install prompt; elsewhere (Safari,
 * Firefox) the button explains how to add it from the browser menu. Hidden once installed.
 */
export function InstallAppButton() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(false);
  const [hint, setHint] = useState('');

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: window-controls-overlay)').matches;
    const onPrompt = (event: Event) => { event.preventDefault(); setPrompt(event as InstallPrompt); };
    const onInstalled = () => { setInstalled(true); setPrompt(null); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    if (standalone) queueMicrotask(() => setInstalled(true));
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled); };
  }, []);

  if (installed) return null;
  return <>
    <button type="button" className="pill" onClick={async () => {
      if (prompt) { await prompt.prompt(); const { outcome } = await prompt.userChoice; if (outcome === 'accepted') setInstalled(true); setPrompt(null); return; }
      setHint('Trên Chrome/Edge: bấm biểu tượng cài đặt ở cuối thanh địa chỉ. Trên iPhone (Safari): Chia sẻ → Thêm vào MH chính.');
    }}><Download aria-hidden="true" size={15} /> Cài app</button>
    {hint && <span role="status" className="install-hint">{hint}</span>}
  </>;
}
