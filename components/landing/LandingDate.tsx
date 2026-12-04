'use client';

import { useSyncExternalStore } from 'react';

const noop = () => () => {};
const today = () => new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());

/** Today's dateline, read in the browser so the prerendered page never freezes a build-time date. */
export function LandingDate() {
  const value = useSyncExternalStore(noop, today, () => '');
  return <span className="landing-date">{value || 'Phiên bản UAT'}</span>;
}
