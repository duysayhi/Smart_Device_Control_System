import { allowedWirelessCidrs, wirelessEndpoint } from './wireless-endpoint.ts';

export type WirelessSuggestion = {
  name: string;
  ip: string;
  port: number;
  kind: 'pair' | 'connect';
  state: 'DISCOVERED';
};

export function parseWirelessSuggestions(output: string, cidrs = allowedWirelessCidrs()): WirelessSuggestion[] {
  const suggestions = new Map<string, WirelessSuggestion>();
  for (const line of output.split(/\r?\n/)) {
    const match = /^([\w.-]{1,128})\s+_adb-tls-(pairing|connect)\._tcp\.?\s+(\d+\.\d+\.\d+\.\d+):(\d+)$/i.exec(line.trim());
    if (!match) continue;
    const [, name, service, ip, portText] = match;
    const port = Number(portText);
    const kind = service.toLowerCase() === 'pairing' ? 'pair' : 'connect';
    try {
      const endpoint = wirelessEndpoint(ip, port, cidrs);
      suggestions.set(`${kind}:${endpoint}`, { name, ip, port, kind, state: 'DISCOVERED' });
    } catch {
      // Ignore announcements outside the configured private subnets.
    }
    if (suggestions.size === 64) break;
  }
  return [...suggestions.values()];
}
