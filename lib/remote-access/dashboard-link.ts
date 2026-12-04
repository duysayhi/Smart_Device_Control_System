// The main dashboard drives ADB, Appium and local models, so on the public deployment proxy.ts
// redirects "/" to /remote. There the dashboard link points at the copy running on the operator's
// computer (Start-PhoneCommander.ps1 serves it on port 3002) instead of bouncing back.
export function dashboardLink(): { href: string; local: boolean } {
  const isPublic = process.env.VERCEL === '1' || !!process.env.REMOTE_APP_ORIGIN;
  if (!isPublic) return { href: '/', local: true };
  return { href: process.env.LOCAL_DASHBOARD_URL || 'http://127.0.0.1:3002/', local: false };
}
