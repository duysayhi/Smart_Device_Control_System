'use client';
import { useEffect, useMemo, useState } from 'react';
import type { Device } from '@/types/device';

// One timer for all previews. Detail/selected screens get priority; hidden pages pause.
export function useDevicePreviews(devices: Device[], selectedIds: string[], detailId?: string): Device[] {
  const [version, setVersion] = useState(0);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const hasLivePreviews = devices.some(device => device.isLive && device.screenshotUrl);
  useEffect(() => {
    if (!hasLivePreviews) return;
    const tick = () => { if (!document.hidden) setVersion(Date.now()); };
    tick();
    const timer = setInterval(tick, 2000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [hasLivePreviews]);
  return devices.map((device, index) => {
    if (!device.isLive || !device.screenshotUrl || device.status === 'OFFLINE' || device.status === 'UNAUTHORIZED') return device;
    const detailed = device.id === detailId, selected = selectedSet.has(device.id);
    const interval = device.connectionType === 'Wi-Fi' ? detailed || selected ? 6000 : 30000 : detailed || selected ? 4000 : 20000;
    const width = detailed ? 720 : selected ? 360 : 180;
    // Spread background refreshes over the interval, while keeping the focused preview prompt.
    const offset = detailed ? 0 : (index * 2000) % interval;
    return { ...device, screenshotUrl: `/api/devices/${encodeURIComponent(device.serial)}/screenshot?width=${width}&frame=${Math.floor((version + offset) / interval)}` };
  });
}
