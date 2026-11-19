import type { Action, CommandRunner, Device, DriverContext, HttpClient, PlatformDriver } from './types.ts';

import { resolveAdbPath } from './runtime.ts';

export const ADB_KEYBOARD_IME = 'com.android.adbkeyboard/.AdbIME';
const DEFAULT_SWIPE_MS = 300;
// finger movement as fractions of the screen: [x1, y1, x2, y2]
const SWIPES: Record<string, [number, number, number, number]> = {
  UP: [0.5, 0.7, 0.5, 0.3], DOWN: [0.5, 0.3, 0.5, 0.7], LEFT: [0.8, 0.5, 0.2, 0.5], RIGHT: [0.2, 0.5, 0.8, 0.5],
};
const px = (pct: number, size: number) => Math.round(pct * size);

// ---------------------------------------------------------------- Android (ADB)
export function escapeAdbText(text: string) {
  // adb `input text`: spaces -> %s ; the device shell needs quoting for everything else.
  if (/[^\x20-\x7E]/.test(text)) throw new Error('Non-ASCII text cannot be typed with `adb input text` (install ADBKeyboard)');
  return text.replace(/%/g, '%25').replace(/ /g, '%s').replace(/'/g, `'\\''`);
}

export class AndroidDriver implements PlatformDriver {
  private readonly sizes = new Map<string, { w: number; h: number }>();
  private readonly ime = new Set<string>();
  private readonly runner: CommandRunner; private readonly adb: string;
  constructor(runner: CommandRunner, adbPath: string = resolveAdbPath()) { this.runner = runner; this.adb = adbPath; }

  private async shell(d: Device, cmd: string, ctx: DriverContext) {
    ctx.log(`adb -s ${d.serial} shell ${cmd}`);
    const r = await this.runner.run(this.adb, ['-s', d.serial, 'shell', cmd], { timeoutMs: ctx.timeoutMs, signal: ctx.signal });
    if (r.code !== 0) throw new Error(`adb exited ${r.code}: ${(r.stderr || r.stdout).trim()}`);
    return r.stdout;
  }
  private async size(d: Device, ctx: DriverContext) {
    const cached = this.sizes.get(d.serial);
    if (cached) return cached;
    const out = await this.shell(d, 'wm size', ctx);
    const m = [...out.matchAll(/(\d+)x(\d+)/g)].pop(); // "Override size" (if any) is listed last
    if (!m) throw new Error(`Cannot read screen size from: ${out.trim()}`);
    const s = { w: Number(m[1]), h: Number(m[2]) };
    this.sizes.set(d.serial, s);
    return s;
  }

  async run(d: Device, action: Action, ctx: DriverContext) {
    switch (action.action_type) {
      case 'OPEN_APP': {
        const pkg = action.params.android_package;
        if (!pkg) throw new Error(`No android_package for "${action.params.app_name}"`);
        const out = await this.shell(d, `monkey -p ${pkg} -c android.intent.category.LAUNCHER 1`, ctx);
        if (/No activities found|monkey aborted/i.test(out)) throw new Error(`App not installed: ${pkg}`);
        return;
      }
      case 'TAP': {
        const { label, x_pct, y_pct } = action.params;
        if (label) {
          await this.shell(d, 'uiautomator dump /sdcard/window_dump.xml', ctx);
          const xml = await this.shell(d, 'cat /sdcard/window_dump.xml', ctx);
          const hit = findNodeByLabel(xml, label);
          if (!hit) throw new Error(`Element "${label}" not found on screen`);
          return void await this.shell(d, `input tap ${hit.x} ${hit.y}`, ctx);
        }
        const { w, h } = await this.size(d, ctx);
        return void await this.shell(d, `input tap ${px(x_pct!, w)} ${px(y_pct!, h)}`, ctx);
      }
      case 'SWIPE': {
        const { w, h } = await this.size(d, ctx);
        const [x1, y1, x2, y2] = SWIPES[action.params.direction];
        return void await this.shell(d, `input swipe ${px(x1, w)} ${px(y1, h)} ${px(x2, w)} ${px(y2, h)} ${action.params.duration_ms ?? DEFAULT_SWIPE_MS}`, ctx);
      }
      case 'INPUT_TEXT': {
        const text = action.params.text;
        if (text && /[^\x20-\x7E]/.test(text)) {
          // Unicode (tiếng Việt có dấu): `input text` cannot type it. Use ADBKeyboard's base64 broadcast.
          if (!this.ime.has(d.serial)) { await this.shell(d, `ime set ${ADB_KEYBOARD_IME}`, ctx); this.ime.add(d.serial); }
          const b64 = Buffer.from(text, 'utf8').toString('base64'); // [A-Za-z0-9+/=]: safe for the device shell unquoted
          const out = await this.shell(d, `am broadcast -a ADB_INPUT_B64 --es msg ${b64}`, ctx);
          if (/result=0\b/.test(out) || /No receiver/i.test(out))
            throw new Error('ADBKeyboard is not installed/enabled on this device (adb install ADBKeyboard.apk; ime enable com.android.adbkeyboard/.AdbIME)');
        } else if (text) await this.shell(d, `input text '${escapeAdbText(text)}'`, ctx);
        if (action.params.press_enter) await this.shell(d, 'input keyevent KEYCODE_ENTER', ctx);
        return;
      }
      case 'SYSTEM_NAV': {
        const nav = action.params.nav;
        if (nav === 'UNLOCK') {
          await this.shell(d, 'input keyevent KEYCODE_WAKEUP', ctx);
          const { w, h } = await this.size(d, ctx);
          return void await this.shell(d, `input swipe ${px(0.5, w)} ${px(0.8, h)} ${px(0.5, w)} ${px(0.2, h)} 250`, ctx);
        }
        const key = { HOME: 'KEYCODE_HOME', BACK: 'KEYCODE_BACK', APP_SWITCHER: 'KEYCODE_APP_SWITCH', LOCK: 'KEYCODE_POWER', VOLUME_UP: 'KEYCODE_VOLUME_UP', VOLUME_DOWN: 'KEYCODE_VOLUME_DOWN' }[nav];
        return void await this.shell(d, `input keyevent ${key}`, ctx);
      }
      case 'CUSTOM_CMD': {
        if (!action.params.android_adb_shell) throw new Error('CUSTOM_CMD has no android_adb_shell');
        return void await this.shell(d, action.params.android_adb_shell, ctx);
      }
      case 'STOP_ALL': return;
    }
  }
}

export function findNodeByLabel(xml: string, label: string) {
  const want = label.trim().toLowerCase();
  let best: { x: number; y: number; exact: boolean } | undefined;
  for (const node of xml.matchAll(/<node\b[^>]*>/g)) {
    const attrs = node[0];
    const text = (/\btext="([^"]*)"/.exec(attrs)?.[1] ?? '').toLowerCase();
    const desc = (/\bcontent-desc="([^"]*)"/.exec(attrs)?.[1] ?? '').toLowerCase();
    const b = /\bbounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(attrs);
    if (!b || (!text && !desc)) continue;
    const exact = text === want || desc === want;
    if (!exact && !text.includes(want) && !desc.includes(want)) continue;
    const hit = { x: Math.round((+b[1] + +b[3]) / 2), y: Math.round((+b[2] + +b[4]) / 2), exact };
    if (!best || (hit.exact && !best.exact)) best = hit;
  }
  return best;
}

// ---------------------------------------------------------------- iOS (WebDriverAgent over usbmuxd tunnel)
export class IosDriver implements PlatformDriver {
  private readonly sessions = new Map<string, string>();
  private readonly http: HttpClient;
  constructor(http: HttpClient) { this.http = http; }

  private async call(d: Device, ctx: DriverContext, method: 'GET' | 'POST' | 'DELETE', path: string, body?: unknown) {
    const url = `http://localhost:${d.wdaPort}${path}`;
    ctx.log(`${method} ${url}${body === undefined ? '' : ' ' + JSON.stringify(body)}`);
    const res = await this.http.request(method, url, body, { timeoutMs: ctx.timeoutMs, signal: ctx.signal });
    if (res.status >= 400 || res.json?.value?.error) throw new Error(`WDA ${method} ${path} -> ${res.status} ${res.json?.value?.message ?? res.json?.value?.error ?? ''}`.trim());
    return res.json;
  }
  private async session(d: Device, ctx: DriverContext) {
    let sid = this.sessions.get(d.id);
    if (!sid) {
      const json = await this.call(d, ctx, 'POST', '/session', { capabilities: {} });
      sid = json?.sessionId ?? json?.value?.sessionId;
      if (!sid) throw new Error('WDA did not return a sessionId');
      this.sessions.set(d.id, sid);
    }
    return sid;
  }
  private async size(d: Device, sid: string, ctx: DriverContext) {
    const v = (await this.call(d, ctx, 'GET', `/session/${sid}/window/size`)).value;
    return { w: Number(v.width), h: Number(v.height) };
  }
  private async drag(d: Device, sid: string, ctx: DriverContext, from: [number, number], to: [number, number], ms: number) {
    await this.call(d, ctx, 'POST', `/session/${sid}/wda/dragfromtoforduration`,
      { fromX: from[0], fromY: from[1], toX: to[0], toY: to[1], duration: ms / 1000 });
  }

  async run(d: Device, action: Action, ctx: DriverContext) {
    if (action.action_type === 'STOP_ALL') return;
    if (action.action_type === 'SYSTEM_NAV' && (action.params.nav === 'HOME' || action.params.nav === 'LOCK' || action.params.nav === 'UNLOCK')) {
      const path = { HOME: '/wda/homescreen', LOCK: '/wda/lock', UNLOCK: '/wda/unlock' }[action.params.nav];
      return void await this.call(d, ctx, 'POST', path);
    }
    const sid = await this.session(d, ctx);
    switch (action.action_type) {
      case 'OPEN_APP': {
        if (!action.params.ios_bundle_id) throw new Error(`No ios_bundle_id for "${action.params.app_name}"`);
        return void await this.call(d, ctx, 'POST', `/session/${sid}/wda/apps/launch`, { bundleId: action.params.ios_bundle_id });
      }
      case 'TAP': {
        const { label, x_pct, y_pct } = action.params;
        if (label) {
          const safe = label.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
          const found = await this.call(d, ctx, 'POST', `/session/${sid}/element`, { using: '-ios predicate string', value: `label CONTAINS[c] "${safe}" OR name CONTAINS[c] "${safe}"` });
          const el = found?.value?.ELEMENT ?? found?.value?.['element-6066-11e4-a52e-4f735466cecf'];
          if (!el) throw new Error(`Element "${label}" not found on screen`);
          return void await this.call(d, ctx, 'POST', `/session/${sid}/element/${el}/click`);
        }
        const { w, h } = await this.size(d, sid, ctx);
        return void await this.call(d, ctx, 'POST', `/session/${sid}/wda/tap/0`, { x: px(x_pct!, w), y: px(y_pct!, h) });
      }
      case 'SWIPE': {
        const { w, h } = await this.size(d, sid, ctx);
        const [x1, y1, x2, y2] = SWIPES[action.params.direction];
        return void await this.drag(d, sid, ctx, [px(x1, w), px(y1, h)], [px(x2, w), px(y2, h)], action.params.duration_ms ?? DEFAULT_SWIPE_MS);
      }
      case 'INPUT_TEXT': {
        const chars = [...action.params.text];
        if (action.params.press_enter) chars.push('\n');
        if (chars.length) await this.call(d, ctx, 'POST', `/session/${sid}/wda/keys`, { value: chars });
        return;
      }
      case 'SYSTEM_NAV': {
        const nav = action.params.nav;
        if (nav === 'VOLUME_UP' || nav === 'VOLUME_DOWN')
          return void await this.call(d, ctx, 'POST', `/session/${sid}/wda/pressButton`, { name: nav === 'VOLUME_UP' ? 'volumeUp' : 'volumeDown' });
        const { w, h } = await this.size(d, sid, ctx);
        if (nav === 'BACK') return void await this.drag(d, sid, ctx, [1, px(0.5, h)], [px(0.6, w), px(0.5, h)], 200); // edge swipe
        if (nav === 'APP_SWITCHER') return void await this.drag(d, sid, ctx, [px(0.5, w), h - 1], [px(0.5, w), px(0.5, h)], 800);
        return;
      }
      case 'CUSTOM_CMD': {
        const ep = action.params.ios_wda_endpoint;
        if (!ep) throw new Error('CUSTOM_CMD has no ios_wda_endpoint');
        if (ep.startsWith('UNSUPPORTED')) throw new Error(`Not supported on iOS: ${ep.slice(12)}`);
        const m = /^(GET|POST|DELETE)\s+(\S+)$/.exec(ep.trim());
        if (!m) throw new Error(`Bad ios_wda_endpoint: ${ep}`);
        return void await this.call(d, ctx, m[1] as 'GET' | 'POST' | 'DELETE', m[2].replace(':sid', sid), action.params.ios_wda_body);
      }
    }
  }
}
