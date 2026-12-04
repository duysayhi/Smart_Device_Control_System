export const desktopAgentBackPath = '/_desktop/agent';
export const desktopAccountPath = '/quan-tri-agent';

export function isDesktopWindow() {
  return typeof navigator !== 'undefined' && navigator.userAgent.includes('Electron/');
}

export function isLocalDesktopWindow() {
  return typeof window !== 'undefined' && window.location.hostname === '127.0.0.1' && isDesktopWindow();
}

export const subscribeDesktopWindow = () => () => {};
export const desktopServerSnapshot = () => false;
